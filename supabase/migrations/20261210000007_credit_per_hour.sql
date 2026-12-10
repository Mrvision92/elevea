-- Elevea — 1 crédit = 1 heure de cours.
-- Un cours dure 2 h : chaque demande réserve donc 2 crédits, débités à la validation
-- du groupe de 4 et rendus si la demande est refusée, retirée ou le cours annulé.
-- Le nombre de crédits est figé sur la demande au moment où elle est faite, pour que
-- réservation, débit et remboursement portent toujours sur la même quantité.
-- Packs : 2 crédits (1 cours) à 15 € le crédit, 10 crédits (5 cours) à 13,50 €,
-- 20 crédits (10 cours) à 12 €.

-- Les cours durent un nombre entier d'heures.
alter table public.app_settings
  add constraint app_settings_course_whole_hours check (course_minutes % 60 = 0);

-- Demandes existantes : elles avaient réservé 1 crédit.
alter table public.course_requests
  add column credits int not null default 1 check (credits between 1 and 8);
alter table public.course_requests alter column credits set default 2;
comment on column public.course_requests.credits is
  'Crédits réservés par la demande (1 crédit = 1 heure de cours), puis débités ou rendus.';

create or replace function public._course_credits(p_starts timestamptz, p_ends timestamptz)
returns int
language sql
immutable
set search_path = ''
as $$
  select greatest(1, ceil(extract(epoch from (p_ends - p_starts)) / 3600.0))::int;
$$;

create or replace function public._credits_fr(p_n int)
returns text
language sql
immutable
set search_path = ''
as $$
  select p_n || case when p_n > 1 then ' crédits' else ' crédit' end;
$$;

create or replace function public._credits_back_fr(p_n int)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_n > 1
    then 'Les ' || p_n || ' crédits réservés sont de nouveau disponibles.'
    else 'Le crédit réservé est de nouveau disponible.' end;
$$;

create or replace function public._credits_back_student_fr(p_n int)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_n > 1 then 'Tes ' || p_n || ' crédits sont rendus.' else 'Ton crédit est rendu.' end;
$$;

revoke execute on function public._course_credits(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public._credits_fr(int) from public, anon, authenticated;
revoke execute on function public._credits_back_fr(int) from public, anon, authenticated;
revoke execute on function public._credits_back_student_fr(int) from public, anon, authenticated;

-- Packs : 1, 5 et 10 cours de 2 h.
alter table public.app_settings alter column credit_packs set default
  '[{"credits":2,"unit_price_cents":1500},{"credits":10,"unit_price_cents":1350},{"credits":20,"unit_price_cents":1200}]'::jsonb;
update public.app_settings set credit_packs =
  '[{"credits":2,"unit_price_cents":1500},{"credits":10,"unit_price_cents":1350},{"credits":20,"unit_price_cents":1200}]'::jsonb
where id;
comment on column public.app_settings.credit_packs is
  'Packs proposés à l''achat : [{credits, unit_price_cents}]. 1 crédit = 1 heure ; un cours de 2 h = 2 crédits. '
  'Le prix d''un crédit à l''unité est credit_price_cents.';

create or replace function public.request_course(
  p_course uuid, p_child uuid, p_subject uuid, p_actor uuid, p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses;
  ch public.children;
  t public.teacher_profiles;
  sj public.subjects;
  lv public.levels;
  v_available int;
  v_accepted int;
  v_active int;
  v_req uuid;
  v_credits int;
begin
  select * into ch from public.children where id = p_child and archived_at is null;
  if ch.id is null or (ch.guardian_id <> p_actor and ch.student_user_id is distinct from p_actor) then
    return jsonb_build_object('ok', false, 'error', 'child_not_found');
  end if;

  select * into c from public.courses where id = p_course for update;
  if c.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into t from public.teacher_profiles where user_id = c.teacher_id;
  if t.status <> 'approved' or c.status not in ('open', 'forming') or now() >= c.deadline_at then
    return jsonb_build_object('ok', false, 'error', 'not_available');
  end if;

  if c.subject_id is not null and p_subject is not null and p_subject <> c.subject_id then
    return jsonb_build_object('ok', false, 'error', 'subject_mismatch');
  end if;
  select * into sj from public.subjects where id = coalesce(c.subject_id, p_subject) and is_open;
  if sj.id is null or not (sj.id = any (t.subject_ids)) then
    return jsonb_build_object('ok', false, 'error', 'subject_unavailable');
  end if;
  select * into lv from public.levels where id = ch.level_id;
  if lv.stage <> sj.stage or sj.community <> ch.community
     or (c.level_id is not null and c.level_id <> ch.level_id) then
    return jsonb_build_object('ok', false, 'error', 'level_mismatch');
  end if;
  if not (ch.level_id = any (t.level_ids)) then
    return jsonb_build_object('ok', false, 'error', 'level_unavailable');
  end if;

  select count(*) filter (where status = 'accepted'), count(*) filter (where status in ('pending', 'accepted'))
  into v_accepted, v_active
  from public.course_requests where course_id = c.id;
  if v_accepted >= c.capacity then
    return jsonb_build_object('ok', false, 'error', 'full');
  end if;
  if v_active >= c.capacity * 2 then
    return jsonb_build_object('ok', false, 'error', 'waitlist_full');
  end if;
  if exists (
    select 1 from public.course_requests
    where course_id = c.id and child_id = ch.id and status in ('pending', 'accepted')
  ) then
    return jsonb_build_object('ok', false, 'error', 'already_requested');
  end if;
  if exists (
    select 1 from public.course_requests r
    where r.child_id = ch.id and r.status in ('pending', 'accepted')
      and tstzrange(r.starts_at, r.ends_at, '[)') && tstzrange(c.starts_at, c.ends_at, '[)')
  ) then
    return jsonb_build_object('ok', false, 'error', 'child_conflict');
  end if;

  -- 1 crédit = 1 heure de cours : un cours de 2 h réserve 2 crédits.
  v_credits := public._course_credits(c.starts_at, c.ends_at);
  perform public._lock_accounts(array[ch.guardian_id]);
  select available into v_available from public.credit_accounts where guardian_id = ch.guardian_id;
  if coalesce(v_available, 0) < v_credits then
    return jsonb_build_object('ok', false, 'error', 'no_credit', 'needed', v_credits);
  end if;

  insert into public.course_requests (course_id, child_id, guardian_id, requested_by, note, starts_at, ends_at, credits)
  values (c.id, ch.id, ch.guardian_id, p_actor, nullif(btrim(coalesce(p_note, '')), ''), c.starts_at, c.ends_at, v_credits)
  returning id into v_req;
  perform public._ledger(ch.guardian_id, 'reserve', -v_credits, v_credits, v_req, null, null, 'Demande envoyée', p_actor);

  if c.status = 'open' then
    update public.courses set status = 'forming', subject_id = sj.id, level_id = lv.id where id = c.id;
  end if;

  perform public._notify(
    c.teacher_id, 'request_new',
    'Nouvelle demande : ' || ch.first_name || ' (' || lv.label || ')',
    ch.first_name || ' demande votre cours ' || public._course_label(c.id)
      || '. Acceptez ou refusez la demande depuis votre tableau de bord.',
    '/prof', 'request_new:' || v_req::text
  );
  perform public._audit(p_actor, 'request.create', 'course_request', v_req::text,
    jsonb_build_object('course_id', c.id, 'child_id', ch.id, 'credits', v_credits));
  return jsonb_build_object('ok', true, 'request_id', v_req, 'credits', v_credits);
exception
  when exclusion_violation then
    return jsonb_build_object('ok', false, 'error', 'child_conflict');
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'already_requested');
end;
$$;

create or replace function public.cancel_request(p_request uuid, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.course_requests;
  c public.courses;
  ch public.children;
begin
  select * into r from public.course_requests where id = p_request;
  if r.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into ch from public.children where id = r.child_id;
  if ch.guardian_id <> p_actor and ch.student_user_id is distinct from p_actor then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select * into c from public.courses where id = r.course_id for update;
  select * into r from public.course_requests where id = p_request for update;
  if r.status not in ('pending', 'accepted') then
    return jsonb_build_object('ok', false, 'error', 'not_cancellable');
  end if;
  if c.status <> 'forming' then
    return jsonb_build_object('ok', false, 'error', 'course_locked');
  end if;

  update public.course_requests
  set status = 'cancelled', decided_at = now(), decided_by = p_actor, reason = 'Retirée par la famille'
  where id = r.id;
  perform public._lock_accounts(array[r.guardian_id]);
  perform public._ledger(r.guardian_id, 'release', r.credits, -r.credits, r.id, null, null, 'Demande retirée', p_actor);

  if r.status = 'accepted' then
    perform public._notify(
      c.teacher_id, 'request_withdrawn', 'Désistement : ' || ch.first_name,
      ch.first_name || ' ne participera pas au cours ' || public._course_label(c.id)
        || '. Une place est de nouveau disponible.',
      '/prof', 'request_withdrawn:' || r.id::text
    );
  end if;
  perform public._reset_course_if_empty(c.id);
  perform public._audit(p_actor, 'request.cancel', 'course_request', r.id::text);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public._validate_course(p_course uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses;
  r record;
  v_label text;
  v_when text;
begin
  update public.courses set status = 'confirmed', confirmed_at = now() where id = p_course returning * into c;
  v_label := public._course_label(c.id);
  v_when := public._fr_datetime(c.starts_at);

  perform public._lock_accounts(array(
    select guardian_id from public.course_requests where course_id = c.id and status in ('pending', 'accepted')
  ));

  for r in
    select q.*, ch.first_name, s.name as subject_name
    from public.course_requests q
    join public.children ch on ch.id = q.child_id
    join public.subjects s on s.id = c.subject_id
    where q.course_id = c.id and q.status = 'accepted'
  loop
    perform public._ledger(r.guardian_id, 'debit', 0, -r.credits, r.id, null, null, 'Cours validé', p_actor);
    insert into public.attendance (course_id, child_id) values (c.id, r.child_id) on conflict do nothing;
    perform public._notify_family(
      r.child_id, 'course_confirmed',
      'Cours validé pour ' || r.first_name,
      'Le groupe est complet : le cours ' || v_label || ' est validé. ' || public._credits_fr(r.credits)
        || case when r.credits > 1 then ' ont été débités. ' else ' a été débité. ' end
        || 'Le lien Teams sera accessible dans votre espace 15 minutes avant le début.',
      'Ton cours de ' || lower(r.subject_name) || ' est validé',
      'Le groupe de 4 est complet ! Rendez-vous ' || v_when || '. '
        || 'Le lien Teams apparaîtra dans ton espace 15 minutes avant le début.',
      'course_confirmed:' || r.id::text
    );
  end loop;

  -- Les demandes restées en attente sont libérées : le groupe est complet.
  for r in
    select q.*, ch.first_name from public.course_requests q
    join public.children ch on ch.id = q.child_id
    where q.course_id = c.id and q.status = 'pending'
  loop
    update public.course_requests
    set status = 'declined', decided_at = now(), decided_by = p_actor, reason = 'Le groupe est complet.'
    where id = r.id;
    perform public._ledger(r.guardian_id, 'release', r.credits, -r.credits, r.id, null, null, 'Groupe complet', p_actor);
    perform public._notify_family(
      r.child_id, 'request_declined',
      'Groupe complet pour ' || r.first_name,
      'Le cours ' || v_label || ' a trouvé ses 4 élèves avant que la demande de ' || r.first_name
        || ' soit traitée. ' || public._credits_back_fr(r.credits),
      'Ce groupe est complet',
      'Le cours ' || v_label || ' est complet. ' || public._credits_back_student_fr(r.credits) || ' Choisis un autre créneau.',
      'request_full:' || r.id::text
    );
  end loop;

  perform public._notify(
    c.teacher_id, 'course_confirmed', 'Cours validé : 4 élèves',
    'Le cours ' || v_label || ' est validé. Collez le lien de réunion Teams depuis votre tableau de bord '
      || 'pour que les élèves puissent rejoindre le cours.',
    '/prof/cours/' || c.id::text, 'course_confirmed_teacher:' || c.id::text
  );
  perform public._audit(p_actor, 'course.confirm', 'course', c.id::text);
end;
$$;

create or replace function public.decide_request(p_request uuid, p_actor uuid, p_accept boolean, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course uuid;
  c public.courses;
  r public.course_requests;
  ch public.children;
  v_accepted int;
  v_label text;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select course_id into v_course from public.course_requests where id = p_request;
  if v_course is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into c from public.courses where id = v_course for update;
  if c.teacher_id <> p_actor then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into r from public.course_requests where id = p_request for update;
  if r.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'already_decided');
  end if;
  if c.status <> 'forming' then
    return jsonb_build_object('ok', false, 'error', 'not_forming');
  end if;
  if now() >= c.deadline_at then
    return jsonb_build_object('ok', false, 'error', 'deadline_passed');
  end if;
  select * into ch from public.children where id = r.child_id;
  v_label := public._course_label(c.id);

  if not p_accept then
    update public.course_requests
    set status = 'declined', decided_at = now(), decided_by = p_actor, reason = v_reason
    where id = r.id;
    perform public._lock_accounts(array[r.guardian_id]);
    perform public._ledger(r.guardian_id, 'release', r.credits, -r.credits, r.id, null, null, 'Demande refusée', p_actor);
    perform public._notify_family(
      r.child_id, 'request_declined',
      'Demande non retenue pour ' || ch.first_name,
      'Le professeur n''a pas retenu la demande pour le cours ' || v_label || '.'
        || coalesce(' Motif : ' || v_reason, '') || ' ' || public._credits_back_fr(r.credits),
      'Ta demande n''a pas été retenue',
      'Le professeur n''a pas retenu ta demande pour le cours ' || v_label || '.'
        || coalesce(' Motif : ' || v_reason, '') || ' ' || public._credits_back_student_fr(r.credits) || ' Choisis un autre créneau.',
      'request_declined:' || r.id::text
    );
    perform public._reset_course_if_empty(c.id);
    perform public._audit(p_actor, 'request.decline', 'course_request', r.id::text);
    return jsonb_build_object('ok', true, 'status', 'declined');
  end if;

  select count(*) into v_accepted from public.course_requests where course_id = c.id and status = 'accepted';
  if v_accepted >= c.capacity then
    return jsonb_build_object('ok', false, 'error', 'full');
  end if;
  update public.course_requests set status = 'accepted', decided_at = now(), decided_by = p_actor where id = r.id;
  v_accepted := v_accepted + 1;
  perform public._audit(p_actor, 'request.accept', 'course_request', r.id::text,
    jsonb_build_object('accepted', v_accepted));

  if v_accepted >= c.capacity then
    perform public._validate_course(c.id, p_actor);
    return jsonb_build_object('ok', true, 'status', 'accepted', 'accepted', v_accepted, 'validated', true);
  end if;

  perform public._notify_family(
    r.child_id, 'request_accepted',
    'Demande acceptée pour ' || ch.first_name || ' (' || v_accepted || '/' || c.capacity || ')',
    'Le professeur a accepté ' || ch.first_name || ' pour le cours ' || v_label || '. '
      || 'Le cours sera validé dès que ' || c.capacity || ' élèves seront acceptés ; '
      || case when r.credits > 1 then 'les ' || r.credits || ' crédits restent réservés jusque-là.' else 'le crédit reste réservé jusque-là.' end,
    'Le prof t''a accepté (' || v_accepted || '/' || c.capacity || ')',
    'Tu es accepté pour le cours ' || v_label || '. On attend encore '
      || (c.capacity - v_accepted) || ' élève(s) pour valider le groupe.',
    'request_accepted:' || r.id::text, false
  );
  return jsonb_build_object('ok', true, 'status', 'accepted', 'accepted', v_accepted, 'validated', false);
end;
$$;

create or replace function public._cancel_course(p_course uuid, p_actor uuid, p_reason text, p_request_status public.request_status)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses;
  r record;
  v_label text;
  v_parent_body text;
  v_student_body text;
begin
  select * into c from public.courses where id = p_course for update;
  if c.id is null or c.status in ('cancelled', 'completed') then
    return false;
  end if;
  v_label := public._course_label(c.id);

  perform public._lock_accounts(array(
    select guardian_id from public.course_requests where course_id = c.id and status in ('pending', 'accepted')
  ));

  for r in
    select q.*, ch.first_name from public.course_requests q
    join public.children ch on ch.id = q.child_id
    where q.course_id = c.id and q.status in ('pending', 'accepted')
  loop
    update public.course_requests
    set status = p_request_status, decided_at = now(), decided_by = p_actor, reason = p_reason
    where id = r.id;
    if c.status = 'confirmed' and r.status = 'accepted' then
      perform public._ledger(r.guardian_id, 'refund_credit', r.credits, 0, r.id, null, null, 'Cours annulé', p_actor);
    else
      perform public._ledger(r.guardian_id, 'release', r.credits, -r.credits, r.id, null, null, 'Cours annulé', p_actor);
    end if;

    if p_request_status = 'expired' then
      v_parent_body := 'Le cours ' || v_label || ' n''a pas réuni 4 élèves à l''échéance : il est annulé. '
        || case when r.credits > 1
          then 'Les ' || r.credits || ' crédits réservés pour ' || r.first_name || ' sont de nouveau disponibles.'
          else 'Le crédit réservé pour ' || r.first_name || ' est de nouveau disponible.' end;
      v_student_body := 'Le cours ' || v_label || ' n''a pas réuni 4 élèves : il est annulé. '
        || public._credits_back_student_fr(r.credits) || ' Choisis un autre créneau.';
    else
      v_parent_body := 'Le cours ' || v_label || ' est annulé. ' || coalesce('Motif : ' || p_reason || '. ', '')
        || case when r.credits > 1
          then 'Les crédits de ' || r.first_name || ' sont de nouveau disponibles.'
          else 'Le crédit de ' || r.first_name || ' est de nouveau disponible.' end;
      v_student_body := 'Le cours ' || v_label || ' est annulé. ' || coalesce('Motif : ' || p_reason || '. ', '')
        || public._credits_back_student_fr(r.credits);
    end if;
    perform public._notify_family(
      r.child_id, 'course_cancelled',
      'Cours annulé pour ' || r.first_name, v_parent_body,
      'Ton cours est annulé', v_student_body,
      'course_cancelled:' || r.id::text
    );
  end loop;

  update public.courses
  set status = 'cancelled', cancelled_at = now(),
      cancel_reason = case when p_request_status = 'expired' then 'not_enough_students' else left(p_reason, 300) end
  where id = c.id;

  if c.status in ('forming', 'confirmed') and (p_actor is null or p_actor <> c.teacher_id) then
    perform public._notify(
      c.teacher_id, 'course_cancelled', 'Cours annulé',
      'Le cours ' || v_label || ' est annulé'
        || case when p_request_status = 'expired' then ' : moins de 4 élèves acceptés à l''échéance.' else '.' end,
      '/prof', 'course_cancelled_teacher:' || c.id::text
    );
  end if;
  perform public._audit(p_actor, 'course.cancel', 'course', c.id::text,
    jsonb_build_object('reason', p_reason, 'previous_status', c.status));
  return true;
end;
$$;

create or replace function public.refund_request_credit(p_request uuid, p_actor uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.course_requests;
  v_done boolean;
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  select * into r from public.course_requests where id = p_request;
  if r.id is null or not exists (
    select 1 from public.credit_ledger where request_id = r.id and kind = 'debit'
  ) then
    return jsonb_build_object('ok', false, 'error', 'not_debited');
  end if;
  perform public._lock_accounts(array[r.guardian_id]);
  v_done := public._ledger(r.guardian_id, 'refund_credit', r.credits, 0, r.id, null, null, left(p_reason, 300), p_actor);
  if not v_done then
    return jsonb_build_object('ok', false, 'error', 'already_refunded');
  end if;
  perform public._notify_family(
    r.child_id, 'credit_refunded', case when r.credits > 1 then 'Crédits rendus' else 'Crédit rendu' end,
    'L''équipe a rendu ' || public._credits_fr(r.credits) || ' pour le cours ' || public._course_label(r.course_id) || '. Motif : ' || p_reason,
    case when r.credits > 1 then 'Tes crédits t''ont été rendus' else 'Un crédit t''a été rendu' end,
    'L''équipe a rendu ' || public._credits_fr(r.credits) || ' pour le cours ' || public._course_label(r.course_id) || '.',
    'credit_refunded:' || r.id::text
  );
  perform public._audit(p_actor, 'credit.refund', 'course_request', r.id::text, jsonb_build_object('reason', p_reason, 'credits', r.credits));
  return jsonb_build_object('ok', true, 'credits', r.credits);
end;
$$;
