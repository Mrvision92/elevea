-- Elevea — fonctions, déclencheurs et opérations transactionnelles.
--
-- Toutes les opérations sur les crédits, les demandes et les cours passent par
-- ces fonctions. Elles sont appelées par le serveur (service_role) après
-- vérification de l'identité de l'appelant, transmise en paramètre p_actor, et
-- revérifient elles-mêmes les droits de cet acteur.

-- ---------------------------------------------------------------------------
-- Outils génériques
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger teacher_profiles_touch before update on public.teacher_profiles for each row execute function public.touch_updated_at();
create trigger courses_touch before update on public.courses for each row execute function public.touch_updated_at();
create trigger course_requests_touch before update on public.course_requests for each row execute function public.touch_updated_at();
create trigger credit_accounts_touch before update on public.credit_accounts for each row execute function public.touch_updated_at();
create trigger payments_touch before update on public.payments for each row execute function public.touch_updated_at();
create trigger refunds_touch before update on public.refunds for each row execute function public.touch_updated_at();
create trigger reports_touch before update on public.course_reports for each row execute function public.touch_updated_at();
create trigger orientation_touch before update on public.orientation_requests for each row execute function public.touch_updated_at();
create trigger attendance_touch before update on public.attendance for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.app_settings for each row execute function public.touch_updated_at();

-- Une modification de la certification annule sa vérification.
create or replace function public.teacher_certification_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.certification_title, new.certification_issuer, new.certification_year)
     is distinct from (old.certification_title, old.certification_issuer, old.certification_year)
     and old.certification_verified and new.certification_verified then
    new.certification_verified := false;
  end if;
  return new;
end;
$$;
create trigger teacher_certification_guard before update on public.teacher_profiles
for each row execute function public.teacher_certification_guard();

create or replace function public._audit(p_actor uuid, p_action text, p_entity text, p_entity_id text, p_data jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (actor_id, action, entity, entity_id, data)
  values (p_actor, p_action, p_entity, p_entity_id, coalesce(p_data, '{}'::jsonb));
$$;

-- Date lisible en français, heure de Bruxelles : « mardi 15 décembre à 16:00 ».
create or replace function public._fr_datetime(p_ts timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select (array['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'])[extract(isodow from l)::int]
    || ' ' || case when extract(day from l)::int = 1 then '1er' else extract(day from l)::int::text end
    || ' ' || (array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'])[extract(month from l)::int]
    || ' à ' || to_char(l, 'HH24:MI')
  from (select p_ts at time zone 'Europe/Brussels' as l) x;
$$;

create or replace function public._course_label(p_course uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(s.name, 'Cours') || ' · ' || coalesce(l.label, '') || ' · ' || public._fr_datetime(c.starts_at)
  from public.courses c
  left join public.subjects s on s.id = c.subject_id
  left join public.levels l on l.id = c.level_id
  where c.id = p_course;
$$;

-- ---------------------------------------------------------------------------
-- Création du profil à l'inscription.
-- Le rôle 'admin' ou 'student' ne peut venir que de app_metadata (service_role).
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.user_role;
  v_first text := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'first_name'), ''), '');
  v_last text := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'last_name'), ''), '');
  v_slug text;
begin
  if new.raw_app_meta_data ->> 'role' in ('admin', 'student') then
    v_role := (new.raw_app_meta_data ->> 'role')::public.user_role;
  elsif new.raw_user_meta_data ->> 'role' = 'teacher' then
    v_role := 'teacher';
  else
    v_role := 'parent';
  end if;

  insert into public.profiles (id, role, first_name, last_name, email)
  values (new.id, v_role, left(v_first, 60), left(v_last, 80), new.email);

  if v_role = 'parent' then
    insert into public.credit_accounts (guardian_id) values (new.id) on conflict do nothing;
  elsif v_role = 'teacher' then
    v_slug := lower(regexp_replace(
      translate(v_first, 'àâäáãçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ', 'aaaaaceeeeiiiinooooouuuuyyAAAAACEEEEIIIINOOOOOUUUUY'),
      '[^a-zA-Z0-9]+', '-', 'g'));
    v_slug := trim(both '-' from v_slug);
    if v_slug = '' then v_slug := 'prof'; end if;
    v_slug := v_slug || '-' || substr(replace(new.id::text, '-', ''), 1, 6);
    insert into public.teacher_profiles (user_id, slug, display_name)
    values (new.id, v_slug, btrim(v_first || ' ' || left(v_last, 1) || case when v_last <> '' then '.' else '' end));
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
after update of email on auth.users
for each row execute function public.handle_user_email_change();

-- Le service d'authentification écrit app_metadata après la création du
-- compte : un rôle 'admin' ou 'student' posé par le serveur est appliqué ici.
create or replace function public.handle_user_app_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := new.raw_app_meta_data ->> 'role';
begin
  if v_role in ('admin', 'student')
     and v_role is distinct from (old.raw_app_meta_data ->> 'role') then
    update public.profiles set role = v_role::public.user_role where id = new.id;
    delete from public.credit_accounts a
    where a.guardian_id = new.id and a.available = 0 and a.reserved = 0
      and not exists (select 1 from public.credit_ledger l where l.guardian_id = new.id);
    delete from public.teacher_profiles where user_id = new.id and status = 'draft';
  end if;
  return new;
end;
$$;

create trigger on_auth_user_app_role
after update of raw_app_meta_data on auth.users
for each row execute function public.handle_user_app_role();

-- ---------------------------------------------------------------------------
-- Aides d'autorisation (utilisées par les règles d'accès par ligne)
-- ---------------------------------------------------------------------------
create or replace function public.current_role_name()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

-- Élèves accessibles : ceux du parent connecté, ou l'élève lui-même.
create or replace function public.my_child_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.children
  where guardian_id = (select auth.uid()) or student_user_id = (select auth.uid());
$$;

-- Comptes de crédits visibles : le sien (parent) ou celui de sa famille (élève).
create or replace function public.my_guardian_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid())
  union
  select guardian_id from public.children where student_user_id = (select auth.uid());
$$;

create or replace function public.is_course_teacher(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.courses where id = p_course and teacher_id = (select auth.uid()));
$$;

create or replace function public.has_course_request(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.course_requests r
    join public.children ch on ch.id = r.child_id
    where r.course_id = p_course
      and (ch.guardian_id = (select auth.uid()) or ch.student_user_id = (select auth.uid()))
  );
$$;

-- Le professeur voit le prénom et l'année des élèves qui lui ont écrit.
create or replace function public.teaches_child(p_child uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.course_requests r
    join public.courses c on c.id = r.course_id
    where r.child_id = p_child and c.teacher_id = (select auth.uid())
  );
$$;

-- Rôle d'un compte dans un cours validé : teacher, student, guardian ou null.
create or replace function public.course_access_role(p_course uuid, p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (select 1 from public.courses c where c.id = p_course and c.teacher_id = p_user) then 'teacher'
    when exists (
      select 1 from public.course_requests r
      join public.children ch on ch.id = r.child_id
      join public.courses c on c.id = r.course_id
      where r.course_id = p_course and r.status = 'accepted' and c.status in ('confirmed', 'completed')
        and ch.student_user_id = p_user
    ) then 'student'
    when exists (
      select 1 from public.course_requests r
      join public.children ch on ch.id = r.child_id
      join public.courses c on c.id = r.course_id
      where r.course_id = p_course and r.status = 'accepted' and c.status in ('confirmed', 'completed')
        and ch.guardian_id = p_user
    ) then 'guardian'
    else null
  end;
$$;

-- La salle est ouverte de 15 min avant à 15 min après le cours (réglable).
create or replace function public.course_is_open(p_course uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courses c, public.app_settings s
    where c.id = p_course and s.id
      and c.status in ('confirmed', 'completed')
      and now() between c.starts_at - make_interval(mins => s.join_before_minutes)
                    and c.ends_at + make_interval(mins => s.join_after_minutes)
  );
$$;

create or replace function public.can_use_class_topic(p_topic text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_topic is null or p_topic !~ '^classe:[0-9a-f-]{36}$' then
    return false;
  end if;
  v_id := substr(p_topic, 8)::uuid;
  return public.course_access_role(v_id, (select auth.uid())) is not null
    and public.course_is_open(v_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Notifications (compte + courriel) et diffusion temps réel
-- ---------------------------------------------------------------------------
create or replace function public._notify(
  p_user uuid, p_kind text, p_title text, p_body text, p_link text, p_dedupe text, p_email boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if p_user is null then
    return;
  end if;
  insert into public.notifications (user_id, kind, title, body, link_path, dedupe_key)
  values (p_user, p_kind, p_title, coalesce(p_body, ''), p_link, p_dedupe)
  on conflict (dedupe_key) do nothing;
  if p_email then
    select email into v_email from public.profiles where id = p_user;
    if v_email is not null then
      insert into public.email_outbox (to_email, subject, body_text, link_path, link_label, dedupe_key)
      values (v_email, p_title, coalesce(p_body, ''), p_link, 'Ouvrir mon espace', 'mail:' || p_dedupe)
      on conflict (dedupe_key) do nothing;
    end if;
  end if;
end;
$$;

-- Prévient le parent et, s'il a un compte, l'élève (en le tutoyant).
create or replace function public._notify_family(
  p_child uuid, p_kind text,
  p_parent_title text, p_parent_body text,
  p_student_title text, p_student_body text,
  p_dedupe text, p_email boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guardian uuid;
  v_student uuid;
begin
  select guardian_id, student_user_id into v_guardian, v_student from public.children where id = p_child;
  perform public._notify(v_guardian, p_kind, p_parent_title, p_parent_body, '/parent', p_dedupe || ':g', p_email);
  if v_student is not null then
    perform public._notify(v_student, p_kind, p_student_title, p_student_body, '/eleve', p_dedupe || ':s', p_email);
  end if;
end;
$$;

create or replace function public._notify_admins(p_kind text, p_title text, p_body text, p_link text, p_dedupe text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid;
begin
  for v_admin in select id from public.profiles where role = 'admin' loop
    perform public._notify(v_admin, p_kind, p_title, p_body, p_link, p_dedupe || ':' || v_admin::text, false);
  end loop;
end;
$$;

-- Chaque notification est poussée sur le canal privé 'notif:<compte>'.
create or replace function public._broadcast_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object('id', new.id, 'kind', new.kind, 'title', new.title, 'link', new.link_path),
    'notification', 'notif:' || new.user_id::text, true
  );
  return null;
end;
$$;
create trigger notifications_broadcast after insert on public.notifications
for each row execute function public._broadcast_notification();

-- Toute évolution d'un cours ou d'une demande est signalée sur le canal public
-- 'dispo' : seul l'identifiant du professeur circule, les pages concernées se
-- rafraîchissent alors depuis le serveur.
create or replace function public._broadcast_courses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_teacher uuid;
begin
  if tg_op = 'DELETE' then
    for v_teacher in select distinct teacher_id from old_rows loop
      perform realtime.send(jsonb_build_object('teacher_id', v_teacher), 'change', 'dispo', false);
    end loop;
  else
    for v_teacher in select distinct teacher_id from new_rows loop
      perform realtime.send(jsonb_build_object('teacher_id', v_teacher), 'change', 'dispo', false);
    end loop;
  end if;
  return null;
end;
$$;
create trigger courses_broadcast_insert after insert on public.courses
  referencing new table as new_rows for each statement execute function public._broadcast_courses();
create trigger courses_broadcast_update after update on public.courses
  referencing new table as new_rows for each statement execute function public._broadcast_courses();
create trigger courses_broadcast_delete after delete on public.courses
  referencing old table as old_rows for each statement execute function public._broadcast_courses();

create or replace function public._broadcast_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_teacher uuid;
begin
  for v_teacher in
    select distinct c.teacher_id from new_rows r join public.courses c on c.id = r.course_id
  loop
    perform realtime.send(jsonb_build_object('teacher_id', v_teacher), 'change', 'dispo', false);
  end loop;
  return null;
end;
$$;
create trigger requests_broadcast_insert after insert on public.course_requests
  referencing new table as new_rows for each statement execute function public._broadcast_requests();
create trigger requests_broadcast_update after update on public.course_requests
  referencing new table as new_rows for each statement execute function public._broadcast_requests();

-- ---------------------------------------------------------------------------
-- Grand livre des crédits. L'appelant verrouille credit_accounts au préalable.
-- Renvoie false si le mouvement avait déjà été écrit (idempotence).
-- ---------------------------------------------------------------------------
create or replace function public._ledger(
  p_guardian uuid, p_kind public.ledger_kind, p_delta_available int, p_delta_reserved int,
  p_request uuid, p_payment uuid, p_refund uuid, p_note text, p_actor uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  insert into public.credit_ledger
    (guardian_id, kind, delta_available, delta_reserved, request_id, payment_id, refund_id, note, actor_id)
  values (p_guardian, p_kind, p_delta_available, p_delta_reserved, p_request, p_payment, p_refund, p_note, p_actor)
  on conflict do nothing
  returning id into v_id;
  if v_id is null then
    return false;
  end if;
  insert into public.credit_accounts (guardian_id) values (p_guardian) on conflict do nothing;
  update public.credit_accounts
  set available = available + p_delta_available, reserved = reserved + p_delta_reserved
  where guardian_id = p_guardian;
  return true;
end;
$$;

create or replace function public._lock_accounts(p_guardians uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.credit_accounts (guardian_id)
  select distinct g from unnest(p_guardians) g where g is not null
  on conflict do nothing;
  -- Ordre constant pour éviter les interblocages.
  perform 1 from public.credit_accounts where guardian_id = any (p_guardians) order by guardian_id for update;
end;
$$;

-- ---------------------------------------------------------------------------
-- Disponibilités : les plages hebdomadaires deviennent des créneaux de cours
-- ---------------------------------------------------------------------------
create or replace function public.sync_teacher_slots(p_teacher uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.app_settings;
  v_status public.teacher_status;
  v_today date := (now() at time zone 'Europe/Brussels')::date;
  v_count int := 0;
begin
  select * into s from public.app_settings where id;
  select status into v_status from public.teacher_profiles where user_id = p_teacher;

  -- 1. Retirer les créneaux libres qui ne correspondent plus aux plages.
  delete from public.courses c
  where c.teacher_id = p_teacher and c.status = 'open'
    and not exists (select 1 from public.course_requests r where r.course_id = c.id)
    and (
      v_status is distinct from 'approved'
      or exists (
        select 1 from public.teacher_absences a
        where a.teacher_id = p_teacher
          and (c.starts_at at time zone 'Europe/Brussels')::date between a.starts_on and a.ends_on
      )
      or not exists (
        select 1 from public.teacher_availability w
        where w.teacher_id = p_teacher
          and w.weekday = extract(isodow from (c.starts_at at time zone 'Europe/Brussels'))::int
          and (c.starts_at at time zone 'Europe/Brussels')::time >= w.start_time
          and (c.starts_at at time zone 'Europe/Brussels')::time + make_interval(mins => s.course_minutes) <= w.end_time
          and (extract(epoch from ((c.starts_at at time zone 'Europe/Brussels')::time - w.start_time))::int
               % (s.course_minutes * 60)) = 0
      )
    );

  if v_status is distinct from 'approved' then
    return 0;
  end if;

  -- 2. Créer les créneaux manquants sur l'horizon de réservation.
  insert into public.courses (teacher_id, starts_at, ends_at, deadline_at, capacity)
  select p_teacher, x.st, x.st + make_interval(mins => s.course_minutes),
         x.st - make_interval(hours => s.request_deadline_hours), s.group_size
  from (
    select ((d::date + w.start_time + make_interval(mins => k * s.course_minutes)) at time zone 'Europe/Brussels') as st
    from generate_series(v_today::timestamp, (v_today + s.slot_horizon_days)::timestamp, interval '1 day') d
    join public.teacher_availability w
      on w.teacher_id = p_teacher and w.weekday = extract(isodow from d)::int
    cross join lateral generate_series(
      0, floor(extract(epoch from (w.end_time - w.start_time)) / 60 / s.course_minutes)::int - 1
    ) k
    where not exists (
      select 1 from public.teacher_absences a
      where a.teacher_id = p_teacher and d::date between a.starts_on and a.ends_on
    )
  ) x
  where x.st - make_interval(hours => s.request_deadline_hours) > now()
    and not exists (select 1 from public.courses c where c.teacher_id = p_teacher and c.starts_at = x.st)
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Remplace toutes les plages d'un professeur puis régénère ses créneaux.
-- p_windows : [{"weekday":2,"start":"16:00","end":"20:00"}, ...]
create or replace function public.set_teacher_availability(p_teacher uuid, p_windows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.app_settings;
  w jsonb;
  v_start time;
  v_end time;
  v_day int;
  v_created int;
begin
  select * into s from public.app_settings where id;
  if not exists (select 1 from public.teacher_profiles where user_id = p_teacher) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if jsonb_typeof(p_windows) <> 'array' or jsonb_array_length(p_windows) > 21 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;

  delete from public.teacher_availability where teacher_id = p_teacher;
  for w in select * from jsonb_array_elements(p_windows) loop
    begin
      v_day := (w ->> 'weekday')::int;
      v_start := (w ->> 'start')::time;
      v_end := (w ->> 'end')::time;
    exception when others then
      raise exception 'invalid_window';
    end;
    if v_day not between 1 and 7 or v_start < '07:00' or v_end > '22:00'
       or v_end - v_start < make_interval(mins => s.course_minutes) then
      raise exception 'invalid_window';
    end if;
    if exists (
      select 1 from public.teacher_availability a
      where a.teacher_id = p_teacher and a.weekday = v_day and a.start_time < v_end and v_start < a.end_time
    ) then
      raise exception 'overlapping_window';
    end if;
    insert into public.teacher_availability (teacher_id, weekday, start_time, end_time)
    values (p_teacher, v_day, v_start, v_end);
  end loop;

  v_created := public.sync_teacher_slots(p_teacher);
  perform public._audit(p_teacher, 'availability.set', 'teacher', p_teacher::text, jsonb_build_object('windows', p_windows));
  return jsonb_build_object('ok', true, 'created', v_created);
exception
  when raise_exception then
    return jsonb_build_object('ok', false, 'error', sqlerrm);
end;
$$;

-- Le professeur ferme ou rouvre un créneau encore libre.
create or replace function public.set_slot_closed(p_course uuid, p_teacher uuid, p_closed boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses;
begin
  select * into c from public.courses where id = p_course for update;
  if c.id is null or c.teacher_id <> p_teacher then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if p_closed then
    if c.status <> 'open' then
      return jsonb_build_object('ok', false, 'error', 'has_requests');
    end if;
    update public.courses set status = 'cancelled', cancelled_at = now(), cancel_reason = 'closed_by_teacher'
    where id = c.id;
  else
    if c.status <> 'cancelled' or c.cancel_reason <> 'closed_by_teacher' or c.deadline_at <= now() then
      return jsonb_build_object('ok', false, 'error', 'not_reopenable');
    end if;
    begin
      update public.courses set status = 'open', cancelled_at = null, cancel_reason = null,
        subject_id = null, level_id = null
      where id = c.id;
    exception when exclusion_violation then
      return jsonb_build_object('ok', false, 'error', 'overlap');
    end;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Demandes de cours
-- ---------------------------------------------------------------------------
create or replace function public._reset_course_if_empty(p_course uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.courses c
  set status = 'open', subject_id = null, level_id = null
  where c.id = p_course and c.status = 'forming'
    and not exists (
      select 1 from public.course_requests r where r.course_id = c.id and r.status in ('pending', 'accepted')
    );
$$;

-- L'élève (ou son parent) demande un créneau. Un crédit familial est réservé.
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

  perform public._lock_accounts(array[ch.guardian_id]);
  select available into v_available from public.credit_accounts where guardian_id = ch.guardian_id;
  if coalesce(v_available, 0) < 1 then
    return jsonb_build_object('ok', false, 'error', 'no_credit');
  end if;

  insert into public.course_requests (course_id, child_id, guardian_id, requested_by, note, starts_at, ends_at)
  values (c.id, ch.id, ch.guardian_id, p_actor, nullif(btrim(coalesce(p_note, '')), ''), c.starts_at, c.ends_at)
  returning id into v_req;
  perform public._ledger(ch.guardian_id, 'reserve', -1, 1, v_req, null, null, 'Demande envoyée', p_actor);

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
    jsonb_build_object('course_id', c.id, 'child_id', ch.id));
  return jsonb_build_object('ok', true, 'request_id', v_req);
exception
  when exclusion_violation then
    return jsonb_build_object('ok', false, 'error', 'child_conflict');
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'already_requested');
end;
$$;

-- L'élève ou son parent retire sa demande tant que le cours n'est pas validé.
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
  perform public._ledger(r.guardian_id, 'release', 1, -1, r.id, null, null, 'Demande retirée', p_actor);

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

-- Validation : appelée au 4e élève accepté. Débite les crédits et prévient tout le monde.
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
    perform public._ledger(r.guardian_id, 'debit', 0, -1, r.id, null, null, 'Cours validé', p_actor);
    insert into public.attendance (course_id, child_id) values (c.id, r.child_id) on conflict do nothing;
    perform public._notify_family(
      r.child_id, 'course_confirmed',
      'Cours validé pour ' || r.first_name,
      'Le groupe est complet : le cours ' || v_label || ' est validé. 1 crédit a été débité. '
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
    perform public._ledger(r.guardian_id, 'release', 1, -1, r.id, null, null, 'Groupe complet', p_actor);
    perform public._notify_family(
      r.child_id, 'request_declined',
      'Groupe complet pour ' || r.first_name,
      'Le cours ' || v_label || ' a trouvé ses 4 élèves avant que la demande de ' || r.first_name
        || ' soit traitée. Le crédit réservé est de nouveau disponible.',
      'Ce groupe est complet',
      'Le cours ' || v_label || ' est complet. Ton crédit est rendu : choisis un autre créneau.',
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

-- Le professeur accepte ou refuse une demande. Au 4e accord, le cours est validé.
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
    perform public._ledger(r.guardian_id, 'release', 1, -1, r.id, null, null, 'Demande refusée', p_actor);
    perform public._notify_family(
      r.child_id, 'request_declined',
      'Demande non retenue pour ' || ch.first_name,
      'Le professeur n''a pas retenu la demande pour le cours ' || v_label || '.'
        || coalesce(' Motif : ' || v_reason, '') || ' Le crédit réservé est de nouveau disponible.',
      'Ta demande n''a pas été retenue',
      'Le professeur n''a pas retenu ta demande pour le cours ' || v_label || '.'
        || coalesce(' Motif : ' || v_reason, '') || ' Ton crédit est rendu : choisis un autre créneau.',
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
      || 'le crédit reste réservé jusque-là.',
    'Le prof t''a accepté (' || v_accepted || '/' || c.capacity || ')',
    'Tu es accepté pour le cours ' || v_label || '. On attend encore '
      || (c.capacity - v_accepted) || ' élève(s) pour valider le groupe.',
    'request_accepted:' || r.id::text, false
  );
  return jsonb_build_object('ok', true, 'status', 'accepted', 'accepted', v_accepted, 'validated', false);
end;
$$;

-- Annulation d'un cours : crédits réservés libérés, crédits débités rendus.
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
      perform public._ledger(r.guardian_id, 'refund_credit', 1, 0, r.id, null, null, 'Cours annulé', p_actor);
    else
      perform public._ledger(r.guardian_id, 'release', 1, -1, r.id, null, null, 'Cours annulé', p_actor);
    end if;

    if p_request_status = 'expired' then
      v_parent_body := 'Le cours ' || v_label || ' n''a pas réuni 4 élèves à l''échéance : il est annulé. '
        || 'Le crédit réservé pour ' || r.first_name || ' est de nouveau disponible.';
      v_student_body := 'Le cours ' || v_label || ' n''a pas réuni 4 élèves : il est annulé et ton crédit est rendu. '
        || 'Choisis un autre créneau.';
    else
      v_parent_body := 'Le cours ' || v_label || ' est annulé. ' || coalesce('Motif : ' || p_reason || '. ', '')
        || 'Le crédit de ' || r.first_name || ' est de nouveau disponible.';
      v_student_body := 'Le cours ' || v_label || ' est annulé. ' || coalesce('Motif : ' || p_reason || '. ', '')
        || 'Ton crédit est rendu.';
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

-- Annulation volontaire par le professeur du cours ou par l'équipe.
create or replace function public.cancel_course(p_course uuid, p_actor uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses;
  v_admin boolean;
begin
  select * into c from public.courses where id = p_course;
  v_admin := exists (select 1 from public.profiles where id = p_actor and role = 'admin');
  if c.id is null or (c.teacher_id <> p_actor and not v_admin) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if c.status = 'open' then
    return public.set_slot_closed(p_course, c.teacher_id, true);
  end if;
  if c.status not in ('forming', 'confirmed') or c.ends_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_cancellable');
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    return jsonb_build_object('ok', false, 'error', 'reason_required');
  end if;
  perform public._cancel_course(p_course, p_actor, btrim(p_reason), 'cancelled');
  if c.status = 'confirmed' and not v_admin then
    perform public._notify_admins('course_cancelled_by_teacher', 'Un professeur a annulé un cours validé',
      public._course_label(c.id) || ' — motif : ' || btrim(p_reason), '/admin/cours', 'teacher_cancel:' || c.id::text);
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Échéances : cours incomplets annulés, créneaux libres expirés retirés,
-- cours terminés clôturés. Idempotent ; appelé par la tâche planifiée.
create or replace function public.expire_due_courses()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_cancelled int := 0;
  v_removed int := 0;
  v_completed int := 0;
begin
  for v_id in
    select id from public.courses where status = 'forming' and deadline_at <= now()
    order by deadline_at for update skip locked
  loop
    if public._cancel_course(v_id, null, 'Moins de 4 élèves à l''échéance', 'expired') then
      v_cancelled := v_cancelled + 1;
    end if;
  end loop;

  delete from public.courses c
  where c.status = 'open' and c.deadline_at <= now()
    and not exists (select 1 from public.course_requests r where r.course_id = c.id);
  get diagnostics v_removed = row_count;
  update public.courses set status = 'cancelled', cancelled_at = now(), cancel_reason = 'unused'
  where status = 'open' and deadline_at <= now();

  update public.courses set status = 'completed', completed_at = now()
  where status = 'confirmed' and ends_at <= now();
  get diagnostics v_completed = row_count;

  return jsonb_build_object('cancelled', v_cancelled, 'removed', v_removed, 'completed', v_completed);
end;
$$;

-- Maintenance légère, appelée à chaque passage sur les pages clés et par la
-- tâche planifiée : échéances toujours, régénération des créneaux au plus
-- toutes les 30 minutes.
create or replace function public.run_maintenance()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_teacher uuid;
  v_synced boolean := false;
begin
  v_result := public.expire_due_courses();
  if exists (
    select 1 from public.app_settings
    where id and (slots_synced_at is null or slots_synced_at < now() - interval '30 minutes')
  ) then
    update public.app_settings set slots_synced_at = now() where id;
    for v_teacher in select user_id from public.teacher_profiles where status = 'approved' loop
      perform public.sync_teacher_slots(v_teacher);
    end loop;
    v_synced := true;
  end if;
  return v_result || jsonb_build_object('synced', v_synced);
end;
$$;

-- ---------------------------------------------------------------------------
-- Lien Teams et accès au cours
-- ---------------------------------------------------------------------------
create or replace function public.set_course_teams_url(p_course uuid, p_actor uuid, p_url text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses;
  v_url text := btrim(coalesce(p_url, ''));
  v_first boolean;
  r record;
begin
  select * into c from public.courses where id = p_course for update;
  if c.id is null or c.teacher_id <> p_actor then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if c.status <> 'confirmed' or c.ends_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_confirmed');
  end if;
  if v_url !~ '^https://(teams\.microsoft\.com|teams\.live\.com|teams\.cloud\.microsoft)/' or char_length(v_url) > 2000 then
    return jsonb_build_object('ok', false, 'error', 'invalid_url');
  end if;
  v_first := c.teams_url is null;
  update public.courses set teams_url = v_url, teams_set_at = now() where id = c.id;
  if v_first then
    for r in
      select q.child_id from public.course_requests q where q.course_id = c.id and q.status = 'accepted'
    loop
      perform public._notify_family(
        r.child_id, 'teams_ready', 'Le cours est prêt sur Teams',
        'Le professeur a préparé la réunion Teams du cours ' || public._course_label(c.id)
          || '. Le bouton « Rejoindre sur Teams » s''activera dans votre espace 15 minutes avant le début.',
        'Ton cours est prêt sur Teams',
        'Le bouton « Rejoindre sur Teams » s''activera dans ton espace 15 minutes avant le début du cours '
          || public._course_label(c.id) || '.',
        'teams_ready:' || c.id::text || ':' || r.child_id::text
      );
    end loop;
  end if;
  perform public._audit(p_actor, 'course.teams_url', 'course', c.id::text);
  return jsonb_build_object('ok', true);
end;
$$;

-- Lien Teams pour le compte connecté : toujours pour le professeur du cours,
-- seulement pendant la fenêtre d'accès pour les élèves confirmés et leurs parents.
create or replace function public.get_course_join(p_course uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := public.course_access_role(p_course, (select auth.uid()));
  c public.courses;
  s public.app_settings;
  v_opens timestamptz;
  v_closes timestamptz;
  v_open boolean;
begin
  if v_role is null then
    return jsonb_build_object('allowed', false);
  end if;
  select * into c from public.courses where id = p_course;
  select * into s from public.app_settings where id;
  v_opens := c.starts_at - make_interval(mins => s.join_before_minutes);
  v_closes := c.ends_at + make_interval(mins => s.join_after_minutes);
  v_open := c.status in ('confirmed', 'completed') and now() between v_opens and v_closes;
  return jsonb_build_object(
    'allowed', true,
    'role', v_role,
    'opens_at', v_opens,
    'closes_at', v_closes,
    'open', v_open,
    'has_link', c.teams_url is not null,
    'teams_url', case when v_role = 'teacher' or v_open then c.teams_url end
  );
end;
$$;

-- Participants d'un cours : prénoms et années, pour le professeur et le groupe.
create or replace function public.course_roster(p_course uuid)
returns table (child_id uuid, first_name text, level_label text, status public.request_status,
               note text, attendance public.attendance_status, joined_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text := public.course_access_role(p_course, (select auth.uid()));
begin
  if v_role is null and not public.is_admin() then
    return;
  end if;
  return query
  select ch.id, ch.first_name, l.label, r.status,
         case when v_role = 'teacher' or public.is_admin() then r.note end,
         a.status, a.joined_at
  from public.course_requests r
  join public.children ch on ch.id = r.child_id
  join public.levels l on l.id = ch.level_id
  left join public.attendance a on a.course_id = r.course_id and a.child_id = r.child_id
  where r.course_id = p_course and r.status = 'accepted'
  order by r.decided_at;
end;
$$;

create or replace function public.mark_attendance(p_course uuid, p_child uuid, p_actor uuid, p_status public.attendance_status)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.courses c
    where c.id = p_course and c.teacher_id = p_actor and c.status in ('confirmed', 'completed')
      and now() >= c.starts_at - interval '30 minutes'
  ) then
    return jsonb_build_object('ok', false, 'error', 'not_allowed');
  end if;
  update public.attendance set status = p_status, marked_by = p_actor
  where course_id = p_course and child_id = p_child;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Trace l'entrée d'un élève (bouton « Rejoindre sur Teams »).
create or replace function public.record_join(p_course uuid, p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.attendance a set joined_at = coalesce(a.joined_at, now())
  from public.children ch
  where a.course_id = p_course and a.child_id = ch.id
    and (ch.student_user_id = p_user or ch.guardian_id = p_user);
$$;

-- ---------------------------------------------------------------------------
-- Achats de crédits
-- ---------------------------------------------------------------------------
create or replace function public.confirm_credit_purchase(
  p_payment uuid, p_amount int, p_currency text, p_provider_payment_id text, p_method text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments;
begin
  select * into p from public.payments where id = p_payment for update;
  if p.id is null then
    return jsonb_build_object('outcome', 'not_found');
  end if;
  if p.status in ('paid', 'refunded', 'partially_refunded') then
    return jsonb_build_object('outcome', 'already_confirmed', 'credits', p.credits);
  end if;
  if p_amount is distinct from p.amount_cents or lower(coalesce(p_currency, '')) <> p.currency then
    update public.payments set status = 'failed', failure_reason = 'amount_mismatch',
      provider_payment_id = coalesce(p_provider_payment_id, provider_payment_id)
    where id = p.id;
    perform public._audit(null, 'payment.amount_mismatch', 'payment', p.id::text,
      jsonb_build_object('expected', p.amount_cents, 'received', p_amount, 'currency', p_currency));
    perform public._notify_admins('payment_mismatch', 'Paiement à vérifier',
      'Montant reçu différent du montant attendu pour le paiement ' || p.id::text || '.',
      '/admin/paiements', 'payment_mismatch:' || p.id::text);
    return jsonb_build_object('outcome', 'amount_mismatch');
  end if;

  update public.payments
  set status = 'paid', paid_at = now(), provider_payment_id = p_provider_payment_id, method = p_method, failure_reason = null
  where id = p.id;
  perform public._lock_accounts(array[p.guardian_id]);
  perform public._ledger(p.guardian_id, 'purchase', p.credits, 0, null, p.id, null,
    p.credits || ' crédit(s) achetés', p.guardian_id);
  perform public._notify(
    p.guardian_id, 'credits_added',
    p.credits || case when p.credits > 1 then ' crédits ajoutés' else ' crédit ajouté' end,
    'Paiement reçu : ' || replace(to_char(p.amount_cents / 100.0, 'FM999990.00'), '.', ',') || ' €. '
      || p.credits || case when p.credits > 1 then ' crédits sont disponibles' else ' crédit est disponible' end
      || ' pour réserver des cours de 120 minutes.',
    '/parent/credits', 'credits_added:' || p.id::text
  );
  perform public._audit(p.guardian_id, 'payment.confirm', 'payment', p.id::text,
    jsonb_build_object('credits', p.credits, 'amount', p.amount_cents, 'method', p_method));
  return jsonb_build_object('outcome', 'confirmed', 'credits', p.credits);
end;
$$;

create or replace function public.mark_payment_unsuccessful(p_payment uuid, p_status public.payment_status, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status not in ('failed', 'expired') then
    return jsonb_build_object('ok', false, 'error', 'invalid_status');
  end if;
  update public.payments set status = p_status, failure_reason = left(p_reason, 300)
  where id = p_payment and status in ('created', 'pending');
  return jsonb_build_object('ok', found);
end;
$$;

-- Remboursement d'achat : uniquement sur des crédits encore disponibles.
create or replace function public.request_credit_refund(
  p_payment uuid, p_credits int, p_reason text, p_idempotency_key text, p_actor uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments;
  rf public.refunds;
  v_available int;
begin
  select * into rf from public.refunds where idempotency_key = p_idempotency_key;
  if rf.id is not null then
    return jsonb_build_object('ok', true, 'duplicate', true, 'refund_id', rf.id, 'status', rf.status,
      'amount_cents', rf.amount_cents);
  end if;
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  select * into p from public.payments where id = p_payment for update;
  if p.id is null or p.status not in ('paid', 'partially_refunded') then
    return jsonb_build_object('ok', false, 'error', 'not_refundable');
  end if;
  if p_credits < 1 or p_credits > p.credits - p.refunded_credits then
    return jsonb_build_object('ok', false, 'error', 'too_many_credits');
  end if;
  perform public._lock_accounts(array[p.guardian_id]);
  select available into v_available from public.credit_accounts where guardian_id = p.guardian_id;
  if v_available < p_credits then
    return jsonb_build_object('ok', false, 'error', 'credits_in_use');
  end if;

  insert into public.refunds (payment_id, credits, amount_cents, reason, idempotency_key, requested_by)
  values (p.id, p_credits, p_credits * p.unit_price_cents, p_reason, p_idempotency_key, p_actor)
  returning * into rf;
  perform public._ledger(p.guardian_id, 'refund_money', -p_credits, 0, null, p.id, rf.id, 'Remboursement', p_actor);
  update public.payments
  set refunded_credits = refunded_credits + p_credits,
      status = case when refunded_credits + p_credits = credits then 'refunded'::public.payment_status
                    else 'partially_refunded'::public.payment_status end
  where id = p.id;
  perform public._audit(p_actor, 'refund.request', 'refund', rf.id::text,
    jsonb_build_object('payment_id', p.id, 'credits', p_credits));
  return jsonb_build_object('ok', true, 'refund_id', rf.id, 'amount_cents', rf.amount_cents,
    'provider', p.provider, 'provider_payment_id', p.provider_payment_id);
end;
$$;

create or replace function public.settle_refund(
  p_refund uuid, p_status public.refund_status, p_provider_refund_id text, p_failure text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  rf public.refunds;
  p public.payments;
begin
  select * into rf from public.refunds where id = p_refund for update;
  if rf.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if rf.status <> 'pending' then
    return jsonb_build_object('ok', true, 'already', true, 'status', rf.status);
  end if;
  select * into p from public.payments where id = rf.payment_id for update;
  update public.refunds
  set status = p_status, provider_refund_id = coalesce(p_provider_refund_id, provider_refund_id),
      failure_reason = left(p_failure, 300)
  where id = rf.id;

  if p_status = 'failed' then
    perform public._lock_accounts(array[p.guardian_id]);
    perform public._ledger(p.guardian_id, 'refund_reversal', rf.credits, 0, null, p.id, rf.id,
      'Remboursement échoué', null);
    update public.payments
    set refunded_credits = refunded_credits - rf.credits,
        status = case when refunded_credits - rf.credits = 0 then 'paid'::public.payment_status
                      else 'partially_refunded'::public.payment_status end
    where id = p.id;
  elsif p_status = 'succeeded' then
    perform public._notify(
      p.guardian_id, 'refund_succeeded', 'Remboursement effectué',
      replace(to_char(rf.amount_cents / 100.0, 'FM999990.00'), '.', ',') || ' € ont été remboursés pour '
        || rf.credits || ' crédit(s) non utilisé(s).',
      '/parent/credits', 'refund_succeeded:' || rf.id::text
    );
  end if;
  perform public._audit(null, 'refund.settle', 'refund', rf.id::text, jsonb_build_object('status', p_status));
  return jsonb_build_object('ok', true, 'status', p_status);
end;
$$;

-- Crédit rendu par l'équipe sur un cours validé (professeur absent, souci technique…).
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
  v_done := public._ledger(r.guardian_id, 'refund_credit', 1, 0, r.id, null, null, left(p_reason, 300), p_actor);
  if not v_done then
    return jsonb_build_object('ok', false, 'error', 'already_refunded');
  end if;
  perform public._notify_family(
    r.child_id, 'credit_refunded', 'Crédit rendu',
    'L''équipe a rendu 1 crédit pour le cours ' || public._course_label(r.course_id) || '. Motif : ' || p_reason,
    'Un crédit t''a été rendu',
    'L''équipe a rendu 1 crédit pour le cours ' || public._course_label(r.course_id) || '.',
    'credit_refunded:' || r.id::text
  );
  perform public._audit(p_actor, 'credit.refund', 'course_request', r.id::text, jsonb_build_object('reason', p_reason));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_adjust_credits(p_guardian uuid, p_delta int, p_note text, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_available int;
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if p_delta = 0 or abs(p_delta) > 50 or char_length(btrim(coalesce(p_note, ''))) < 3 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  if not exists (select 1 from public.profiles where id = p_guardian and role = 'parent') then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  perform public._lock_accounts(array[p_guardian]);
  select available into v_available from public.credit_accounts where guardian_id = p_guardian;
  if v_available + p_delta < 0 then
    return jsonb_build_object('ok', false, 'error', 'insufficient');
  end if;
  perform public._ledger(p_guardian, 'adjust', p_delta, 0, null, null, null, btrim(p_note), p_actor);
  perform public._audit(p_actor, 'credit.adjust', 'credit_account', p_guardian::text,
    jsonb_build_object('delta', p_delta, 'note', p_note));
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Candidatures des professeurs : certification valable et expérience exigées
-- ---------------------------------------------------------------------------
create or replace function public.teacher_application_missing(p_teacher uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t public.teacher_profiles;
  v_missing text[] := '{}';
begin
  select * into t from public.teacher_profiles where user_id = p_teacher;
  if t.user_id is null then
    return array['profile'];
  end if;
  if char_length(btrim(t.display_name)) < 2 then v_missing := array_append(v_missing, 'display_name'); end if;
  if char_length(btrim(t.headline)) < 10 then v_missing := array_append(v_missing, 'headline'); end if;
  if char_length(btrim(t.bio)) < 80 then v_missing := array_append(v_missing, 'bio'); end if;
  if cardinality(t.subject_ids) = 0 then v_missing := array_append(v_missing, 'subjects'); end if;
  if cardinality(t.level_ids) = 0 then v_missing := array_append(v_missing, 'levels'); end if;
  if t.region_id is null then v_missing := array_append(v_missing, 'region'); end if;
  if t.experience_years is null then v_missing := array_append(v_missing, 'experience_years'); end if;
  if char_length(btrim(t.experience)) < 80 then v_missing := array_append(v_missing, 'experience'); end if;
  if char_length(btrim(t.certification_title)) < 3 then v_missing := array_append(v_missing, 'certification_title'); end if;
  if not exists (
    select 1 from public.teacher_documents d
    where d.teacher_id = p_teacher and d.kind = 'certification' and d.status <> 'rejected'
  ) then
    v_missing := array_append(v_missing, 'certification_document');
  end if;
  return v_missing;
end;
$$;

create or replace function public.submit_teacher_application(p_teacher uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_missing text[] := public.teacher_application_missing(p_teacher);
  v_status public.teacher_status;
begin
  select status into v_status from public.teacher_profiles where user_id = p_teacher for update;
  if v_status not in ('draft', 'changes_requested') then
    return jsonb_build_object('ok', false, 'error', 'not_submittable');
  end if;
  if cardinality(v_missing) > 0 then
    return jsonb_build_object('ok', false, 'error', 'incomplete', 'missing', to_jsonb(v_missing));
  end if;
  update public.teacher_profiles set status = 'in_review', submitted_at = now(), review_note = null
  where user_id = p_teacher;
  perform public._notify_admins('teacher_submitted', 'Nouvelle candidature de professeur',
    'Une candidature attend la vérification de la certification et de l''expérience.',
    '/admin/professeurs/' || p_teacher::text, 'teacher_submitted:' || p_teacher::text || ':' || extract(epoch from now())::bigint);
  perform public._audit(p_teacher, 'teacher.submit', 'teacher', p_teacher::text);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.verify_teacher_document(
  p_document uuid, p_actor uuid, p_status public.document_status, p_valid_until date, p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  update public.teacher_documents
  set status = p_status, valid_until = p_valid_until, review_note = nullif(btrim(coalesce(p_note, '')), ''),
      verified_at = case when p_status = 'pending' then null else now() end,
      verified_by = case when p_status = 'pending' then null else p_actor end
  where id = p_document;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  perform public._audit(p_actor, 'teacher_document.review', 'teacher_document', p_document::text,
    jsonb_build_object('status', p_status, 'valid_until', p_valid_until));
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.review_teacher(p_teacher uuid, p_actor uuid, p_decision text, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.teacher_profiles;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_id uuid;
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  select * into t from public.teacher_profiles where user_id = p_teacher for update;
  if t.user_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if p_decision in ('approve', 'reinstate') then
    if not exists (
      select 1 from public.teacher_documents d
      where d.teacher_id = p_teacher and d.kind = 'certification' and d.status = 'verified'
        and (d.valid_until is null or d.valid_until >= current_date)
    ) then
      return jsonb_build_object('ok', false, 'error', 'certification_not_verified');
    end if;
    if t.experience_years is null or char_length(btrim(t.experience)) < 80 then
      return jsonb_build_object('ok', false, 'error', 'experience_missing');
    end if;
    update public.teacher_profiles
    set status = 'approved', approved_at = coalesce(approved_at, now()), suspended_at = null,
        certification_verified = true, review_note = v_note
    where user_id = p_teacher;
    perform public.sync_teacher_slots(p_teacher);
    perform public._notify(p_teacher, 'teacher_approved', 'Votre profil est en ligne',
      'Votre certification et votre expérience ont été vérifiées. Votre fiche est publiée et vos disponibilités '
        || 'sont visibles par les familles.', '/prof', 'teacher_approved:' || p_teacher::text || ':' || extract(epoch from now())::bigint);
  elsif p_decision = 'changes' then
    if v_note is null then
      return jsonb_build_object('ok', false, 'error', 'note_required');
    end if;
    update public.teacher_profiles set status = 'changes_requested', review_note = v_note where user_id = p_teacher;
    perform public._notify(p_teacher, 'teacher_changes', 'Votre candidature est à compléter', v_note,
      '/prof/profil', 'teacher_changes:' || p_teacher::text || ':' || extract(epoch from now())::bigint);
  elsif p_decision = 'suspend' then
    if v_note is null then
      return jsonb_build_object('ok', false, 'error', 'note_required');
    end if;
    update public.teacher_profiles set status = 'suspended', suspended_at = now(), review_note = v_note
    where user_id = p_teacher;
    perform public.sync_teacher_slots(p_teacher);
    for v_id in select id from public.courses where teacher_id = p_teacher and status = 'forming' loop
      perform public._cancel_course(v_id, p_actor, 'Professeur indisponible', 'cancelled');
    end loop;
    perform public._notify(p_teacher, 'teacher_suspended', 'Votre profil est suspendu', v_note,
      '/prof', 'teacher_suspended:' || p_teacher::text || ':' || extract(epoch from now())::bigint);
  else
    return jsonb_build_object('ok', false, 'error', 'invalid_decision');
  end if;
  perform public._audit(p_actor, 'teacher.' || p_decision, 'teacher', p_teacher::text, jsonb_build_object('note', v_note));
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Comptes élèves : lien d'invitation créé par le parent
-- ---------------------------------------------------------------------------
create or replace function public.link_student_account(p_token_hash text, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.student_invitations;
begin
  select * into inv from public.student_invitations where token_hash = p_token_hash for update;
  if inv.id is null or inv.used_at is not null or inv.revoked_at is not null or inv.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'invalid_invitation');
  end if;
  if exists (select 1 from public.children where id = inv.child_id and student_user_id is not null) then
    return jsonb_build_object('ok', false, 'error', 'already_linked');
  end if;
  update public.children set student_user_id = p_user where id = inv.child_id;
  update public.student_invitations set used_at = now() where id = inv.id;
  update public.profiles set first_name = (select first_name from public.children where id = inv.child_id)
  where id = p_user and first_name = '';
  perform public._audit(inv.created_by, 'student.link', 'child', inv.child_id::text);
  return jsonb_build_object('ok', true, 'child_id', inv.child_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Suivi : comptes rendus et avis
-- ---------------------------------------------------------------------------
create or replace function public.save_course_report(
  p_course uuid, p_child uuid, p_actor uuid,
  p_topic text, p_acquired text, p_to_review text, p_homework text, p_publish boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courses;
  v_prev public.report_status;
  v_first text;
begin
  select * into c from public.courses where id = p_course;
  if c.id is null or c.teacher_id <> p_actor or c.status not in ('confirmed', 'completed') then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if not exists (
    select 1 from public.course_requests where course_id = p_course and child_id = p_child and status = 'accepted'
  ) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if p_publish and now() < c.starts_at then
    return jsonb_build_object('ok', false, 'error', 'too_early');
  end if;
  if p_publish and char_length(btrim(coalesce(p_acquired, ''))) < 10 then
    return jsonb_build_object('ok', false, 'error', 'incomplete');
  end if;
  select status into v_prev from public.course_reports where course_id = p_course and child_id = p_child;

  insert into public.course_reports (course_id, child_id, teacher_id, topic, acquired, to_review, homework, status, published_at)
  values (p_course, p_child, p_actor, left(coalesce(p_topic, ''), 200), left(coalesce(p_acquired, ''), 1200),
          left(coalesce(p_to_review, ''), 1200), left(coalesce(p_homework, ''), 600),
          case when p_publish then 'published'::public.report_status else 'draft'::public.report_status end,
          case when p_publish then now() end)
  on conflict (course_id, child_id) do update
  set topic = excluded.topic, acquired = excluded.acquired, to_review = excluded.to_review,
      homework = excluded.homework,
      status = case when public.course_reports.status = 'published' then 'published'::public.report_status else excluded.status end,
      published_at = coalesce(public.course_reports.published_at, excluded.published_at);

  if p_publish and v_prev is distinct from 'published' then
    select first_name into v_first from public.children where id = p_child;
    perform public._notify_family(
      p_child, 'report_published', 'Compte rendu du cours de ' || v_first,
      'Le professeur a publié le compte rendu du cours ' || public._course_label(p_course)
        || ' : ce qui est acquis, ce qu''il reste à revoir et le travail conseillé.',
      'Ton compte rendu est disponible',
      'Ton prof a écrit le compte rendu du cours ' || public._course_label(p_course) || '.',
      'report_published:' || p_course::text || ':' || p_child::text
    );
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.leave_review(p_request uuid, p_actor uuid, p_rating int, p_comment text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.course_requests;
  c public.courses;
  ch public.children;
  v_label text;
  v_level text;
  p public.profiles;
begin
  select * into r from public.course_requests where id = p_request;
  if r.id is null or r.status <> 'accepted' then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into ch from public.children where id = r.child_id;
  if ch.guardian_id <> p_actor and ch.student_user_id is distinct from p_actor then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  select * into c from public.courses where id = r.course_id;
  if c.status not in ('confirmed', 'completed') or c.ends_at > now() then
    return jsonb_build_object('ok', false, 'error', 'too_early');
  end if;
  if p_rating not between 1 and 5 or char_length(coalesce(p_comment, '')) > 600 then
    return jsonb_build_object('ok', false, 'error', 'invalid');
  end if;
  select label into v_level from public.levels where id = ch.level_id;
  select * into p from public.profiles where id = p_actor;
  if p_actor = ch.student_user_id then
    v_label := ch.first_name || ', élève de ' || v_level;
  else
    v_label := coalesce(nullif(p.first_name, ''), 'Parent')
      || case when p.last_name <> '' then ' ' || left(p.last_name, 1) || '.' else '' end
      || ', parent d''un élève de ' || v_level;
  end if;
  insert into public.reviews (request_id, teacher_id, author_id, rating, comment, author_label)
  values (r.id, c.teacher_id, p_actor, p_rating, btrim(coalesce(p_comment, '')), v_label)
  on conflict (request_id) do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'already_reviewed');
  end if;
  perform public._notify(c.teacher_id, 'review_new', 'Nouvel avis (' || p_rating || '/5)',
    'Un avis a été laissé après le cours ' || public._course_label(c.id) || '.', '/prof/profil',
    'review_new:' || r.id::text, false);
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Tableau partagé : toute écriture passe par cette fonction, qui vérifie le
-- rôle, la fenêtre du cours et la main donnée, puis diffuse l'opération sur
-- le canal privé du cours.
-- ---------------------------------------------------------------------------
create or replace function public.board_apply(p_course uuid, p_op jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_state public.board_state%rowtype;
  v_type text := p_op ->> 'type';
  v_item public.board_items%rowtype;
  v_label text;
  v_child uuid;
  v_payload jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  v_role := public.course_access_role(p_course, v_uid);
  if v_role is null then
    raise exception 'forbidden';
  end if;
  if not public.course_is_open(p_course) then
    raise exception 'course_closed';
  end if;

  insert into public.board_state (course_id) values (p_course) on conflict do nothing;
  select * into v_state from public.board_state where course_id = p_course for update;

  if v_role <> 'teacher' then
    -- Un élève n'écrit que si le professeur lui a donné la main.
    select ch.id into v_child from public.children ch
    join public.course_requests r on r.child_id = ch.id and r.course_id = p_course and r.status = 'accepted'
    where (ch.student_user_id = v_uid or ch.guardian_id = v_uid) and ch.id = v_state.controller_child_id
    limit 1;
    if v_child is null or v_type not in ('add', 'erase') then
      raise exception 'no_control';
    end if;
    select first_name into v_label from public.children where id = v_child;
  else
    select coalesce(nullif(p.first_name, ''), 'Prof') into v_label from public.profiles p where p.id = v_uid;
  end if;

  if v_type = 'add' then
    if (p_op -> 'item' ->> 'kind') not in ('stroke', 'text') then
      raise exception 'invalid_item';
    end if;
    if pg_column_size(p_op -> 'item' -> 'data') > 60000 then
      raise exception 'item_too_large';
    end if;
    insert into public.board_items (id, course_id, kind, data, author_id, author_label)
    values (
      coalesce((p_op -> 'item' ->> 'id')::uuid, gen_random_uuid()),
      p_course, p_op -> 'item' ->> 'kind', p_op -> 'item' -> 'data', v_uid, v_label
    )
    on conflict (id) do nothing
    returning * into v_item;
    if v_item.id is null then
      return jsonb_build_object('ok', true, 'duplicate', true);
    end if;
    v_payload := jsonb_build_object('type', 'add', 'item', jsonb_build_object(
      'id', v_item.id, 'kind', v_item.kind, 'data', v_item.data, 'author_label', v_item.author_label));
  elsif v_type = 'erase' then
    update public.board_items set deleted_at = now()
    where id = (p_op ->> 'id')::uuid and course_id = p_course and deleted_at is null
      and (v_role = 'teacher' or author_id = v_uid);
    -- Rien d'effacé (élément d'un autre élève, déjà effacé) : aucune diffusion.
    if not found then
      raise exception 'not_allowed';
    end if;
    v_payload := jsonb_build_object('type', 'erase', 'id', p_op ->> 'id');
  elsif v_type = 'clear' and v_role = 'teacher' then
    update public.board_items set deleted_at = now() where course_id = p_course and deleted_at is null;
    v_payload := jsonb_build_object('type', 'clear');
  elsif v_type = 'control' and v_role = 'teacher' then
    v_child := nullif(p_op ->> 'child_id', '')::uuid;
    if v_child is not null and not exists (
      select 1 from public.course_requests where course_id = p_course and child_id = v_child and status = 'accepted'
    ) then
      raise exception 'invalid_child';
    end if;
    update public.board_state set controller_child_id = v_child where course_id = p_course;
    v_payload := jsonb_build_object('type', 'control', 'child_id', v_child);
  else
    raise exception 'invalid_op';
  end if;

  update public.board_state set rev = rev + 1, updated_at = now() where course_id = p_course
  returning * into v_state;
  v_payload := v_payload || jsonb_build_object('rev', v_state.rev);

  perform realtime.send(v_payload, 'board', 'classe:' || p_course::text, true);
  return jsonb_build_object('ok', true, 'rev', v_state.rev);
end;
$$;

-- État complet du tableau, pour l'entrée en classe et la reconnexion.
create or replace function public.board_snapshot(p_course uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.course_access_role(p_course, (select auth.uid())) is null then
    raise exception 'forbidden';
  end if;
  return jsonb_build_object(
    'rev', coalesce((select rev from public.board_state where course_id = p_course), 0),
    'controller_child_id', (select controller_child_id from public.board_state where course_id = p_course),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'data', data, 'author_label', author_label) order by created_at)
      from public.board_items where course_id = p_course and deleted_at is null
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Droits d'exécution : fonctions sensibles réservées au serveur.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.current_role_name() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_child_ids() to authenticated;
grant execute on function public.my_guardian_ids() to authenticated;
grant execute on function public.is_course_teacher(uuid) to authenticated;
grant execute on function public.has_course_request(uuid) to authenticated;
grant execute on function public.teaches_child(uuid) to authenticated;
grant execute on function public.course_access_role(uuid, uuid) to authenticated;
grant execute on function public.course_is_open(uuid) to authenticated;
grant execute on function public.can_use_class_topic(text) to authenticated;
grant execute on function public.get_course_join(uuid) to authenticated;
grant execute on function public.course_roster(uuid) to authenticated;
grant execute on function public.board_apply(uuid, jsonb) to authenticated;
grant execute on function public.board_snapshot(uuid) to authenticated;

grant execute on all functions in schema public to service_role;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
