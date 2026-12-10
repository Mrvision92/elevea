-- Elevea — cartes cadeaux, parrainage et crédit d'anniversaire.
--
-- Cartes cadeaux : un parent achète 6, 12 ou 18 crédits à offrir. Le paiement
-- active la carte (code à 12 caractères, valable 2 ans) ; la famille qui la reçoit
-- l'utilise depuis son espace et les crédits arrivent sur son solde. Une carte non
-- utilisée peut être remboursée en entier par l'équipe, elle est alors annulée.
--
-- Parrainage : chaque parent a un code. Une famille qui s'inscrit avec ce code puis
-- achète au moins un pack de 10 crédits fait gagner 1 crédit à son parrain, une fois.
--
-- Anniversaire : le jour de l'anniversaire d'un enfant, la famille reçoit 1 crédit,
-- une fois par an, si la date est connue depuis au moins 30 jours et que l'enfant a
-- déjà suivi un cours validé (on fête les élèves, pas les comptes créés pour l'occasion).

-- ---------------------------------------------------------------------------
-- Réglages
-- ---------------------------------------------------------------------------
alter table public.app_settings
  add column gift_card_packs jsonb not null
    default '[{"credits":6,"unit_price_cents":1500},{"credits":12,"unit_price_cents":1350},{"credits":18,"unit_price_cents":1350}]'::jsonb,
  add column referral_min_credits int not null default 10 check (referral_min_credits between 1 and 100),
  add column referral_reward_credits int not null default 1 check (referral_reward_credits between 0 and 10),
  add column birthday_gift_credits int not null default 1 check (birthday_gift_credits between 0 and 10);
alter table public.app_settings
  add constraint app_settings_gift_card_packs_shape
    check (jsonb_typeof(gift_card_packs) = 'array' and jsonb_array_length(gift_card_packs) between 1 and 6);
grant select (gift_card_packs, referral_min_credits, referral_reward_credits, birthday_gift_credits)
  on public.app_settings to anon;

-- ---------------------------------------------------------------------------
-- Cartes cadeaux
-- ---------------------------------------------------------------------------
alter table public.payments
  add column kind text not null default 'credits' check (kind in ('credits', 'gift_card'));

create table public.gift_cards (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  credits int not null check (credits between 1 and 100),
  purchaser_id uuid not null references public.profiles (id) on delete restrict,
  payment_id uuid unique references public.payments (id) on delete restrict,
  recipient_name text check (recipient_name is null or char_length(recipient_name) <= 60),
  message text check (message is null or char_length(message) <= 300),
  status text not null default 'pending' check (status in ('pending', 'active', 'redeemed', 'cancelled')),
  activated_at timestamptz,
  expires_at timestamptz,
  redeemed_by uuid references public.profiles (id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gift_cards_purchaser on public.gift_cards (purchaser_id, created_at desc);
create trigger gift_cards_touch before update on public.gift_cards
  for each row execute function public.touch_updated_at();

alter table public.credit_ledger add column gift_card_id uuid references public.gift_cards (id) on delete set null;
create unique index credit_ledger_gift_card_once on public.credit_ledger (gift_card_id) where kind = 'gift_card';
create unique index credit_ledger_referral_once on public.credit_ledger (payment_id) where kind = 'referral';

alter table public.gift_cards enable row level security;
-- L'acheteur voit ses cartes (et leur code) ; la famille qui l'a utilisée la voit aussi.
create policy gift_cards_read on public.gift_cards for select to authenticated
  using (purchaser_id = (select auth.uid()) or redeemed_by = (select auth.uid()) or public.is_admin());

-- Code lisible : 3 groupes de 4 caractères, sans 0/O ni 1/I (≈ 60 bits).
create or replace function public._random_code(p_len int)
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
  from generate_series(1, p_len);
$$;

create or replace function public._new_gift_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v text;
begin
  loop
    v := public._random_code(4) || '-' || public._random_code(4) || '-' || public._random_code(4);
    exit when not exists (select 1 from public.gift_cards where code = v);
  end loop;
  return v;
end;
$$;

-- Normalise ce que la famille tape : minuscules, espaces, tirets oubliés.
create or replace function public._normalize_gift_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when char_length(c) = 12 then substr(c, 1, 4) || '-' || substr(c, 5, 4) || '-' || substr(c, 9, 4) else c end
  from (select regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g') as c) s;
$$;

-- Prépare l'achat d'une carte : paiement « created » + carte « pending » (code tiré d'avance, montré après paiement).
create or replace function public.create_gift_card_purchase(
  p_actor uuid, p_credits int, p_provider text, p_recipient text, p_message text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_unit int;
  v_pay uuid;
  v_card uuid;
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'parent') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if p_provider not in ('stripe', 'demo') then
    return jsonb_build_object('ok', false, 'error', 'provider');
  end if;
  select (x ->> 'unit_price_cents')::int into v_unit
  from public.app_settings s, jsonb_array_elements(s.gift_card_packs) x
  where s.id and (x ->> 'credits')::int = p_credits;
  if v_unit is null then
    return jsonb_build_object('ok', false, 'error', 'pack');
  end if;
  insert into public.payments (guardian_id, credits, unit_price_cents, amount_cents, provider, kind)
  values (p_actor, p_credits, v_unit, v_unit * p_credits, p_provider, 'gift_card')
  returning id into v_pay;
  insert into public.gift_cards (code, credits, purchaser_id, payment_id, recipient_name, message)
  values (public._new_gift_code(), p_credits, p_actor, v_pay,
          nullif(left(btrim(coalesce(p_recipient, '')), 60), ''), nullif(left(btrim(coalesce(p_message, '')), 300), ''))
  returning id into v_card;
  return jsonb_build_object('ok', true, 'payment_id', v_pay, 'gift_card_id', v_card,
    'unit_price_cents', v_unit, 'amount_cents', v_unit * p_credits);
end;
$$;

-- La famille qui reçoit la carte l'utilise : crédits ajoutés à son solde, une seule fois.
create or replace function public.redeem_gift_card(p_code text, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.gift_cards;
  v_who text;
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'parent') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  select * into g from public.gift_cards where code = public._normalize_gift_code(p_code) for update;
  if g.id is null or g.status = 'pending' then
    return jsonb_build_object('ok', false, 'error', 'unknown');
  end if;
  if g.status = 'redeemed' then
    return jsonb_build_object('ok', false, 'error', 'already_used');
  end if;
  if g.status = 'cancelled' then
    return jsonb_build_object('ok', false, 'error', 'cancelled');
  end if;
  if g.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  update public.gift_cards set status = 'redeemed', redeemed_by = p_actor, redeemed_at = now() where id = g.id;
  perform public._lock_accounts(array[p_actor]);
  insert into public.credit_ledger (guardian_id, kind, delta_available, delta_reserved, gift_card_id, note, actor_id)
  values (p_actor, 'gift_card', g.credits, 0, g.id, 'Carte cadeau ' || g.code, p_actor);
  insert into public.credit_accounts (guardian_id) values (p_actor) on conflict do nothing;
  update public.credit_accounts set available = available + g.credits where guardian_id = p_actor;

  select btrim(first_name || ' ' || left(last_name, 1) || case when last_name <> '' then '.' else '' end) into v_who
  from public.profiles where id = p_actor;
  perform public._notify(
    p_actor, 'gift_card_redeemed', g.credits || ' crédits offerts ajoutés',
    'La carte cadeau a été utilisée : ' || g.credits || ' crédits (' || g.credits || ' heures de cours) sont sur votre solde.',
    '/parent/credits', 'gift_card_redeemed:' || g.id::text
  );
  if g.purchaser_id <> p_actor then
    perform public._notify(
      g.purchaser_id, 'gift_card_used', 'Votre carte cadeau a été utilisée',
      coalesce(nullif(v_who, ''), 'La famille') || ' a ajouté les ' || g.credits || ' crédits de votre carte cadeau à son compte.',
      '/parent/cadeaux', 'gift_card_used:' || g.id::text
    );
  end if;
  perform public._audit(p_actor, 'gift_card.redeem', 'gift_card', g.id::text, jsonb_build_object('credits', g.credits));
  return jsonb_build_object('ok', true, 'credits', g.credits);
end;
$$;

-- ---------------------------------------------------------------------------
-- Parrainage
-- ---------------------------------------------------------------------------
alter table public.profiles add column referral_code text unique check (referral_code ~ '^[A-Z2-9]{6}$');

create table public.referrals (
  referred_id uuid primary key references public.profiles (id) on delete cascade,
  referrer_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  reward_payment_id uuid references public.payments (id) on delete set null,
  check (referred_id <> referrer_id)
);
create index referrals_referrer on public.referrals (referrer_id, created_at desc);
alter table public.referrals enable row level security;
create policy referrals_read on public.referrals for select to authenticated
  using (referrer_id = (select auth.uid()) or referred_id = (select auth.uid()) or public.is_admin());

create or replace function public._new_referral_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v text;
begin
  loop
    v := public._random_code(6);
    exit when not exists (select 1 from public.profiles where referral_code = v);
  end loop;
  return v;
end;
$$;

-- Chaque compte parent reçoit son code de parrainage.
create or replace function public.profiles_referral_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role = 'parent' and new.referral_code is null then
    new.referral_code := public._new_referral_code();
  end if;
  return new;
end;
$$;
create trigger profiles_referral_code before insert or update of role on public.profiles
  for each row execute function public.profiles_referral_code();
update public.profiles set referral_code = public._new_referral_code() where role = 'parent' and referral_code is null;

-- Rattache un compte parent à son parrain. Refusé une fois un premier pack acheté.
create or replace function public.apply_referral_code(p_code text, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_referrer uuid;
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'parent') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  select id into v_referrer from public.profiles
  where referral_code = upper(btrim(coalesce(p_code, ''))) and role = 'parent';
  if v_referrer is null then
    return jsonb_build_object('ok', false, 'error', 'unknown');
  end if;
  if v_referrer = p_actor then
    return jsonb_build_object('ok', false, 'error', 'self');
  end if;
  if exists (select 1 from public.referrals where referred_id = p_actor) then
    return jsonb_build_object('ok', false, 'error', 'already');
  end if;
  if exists (
    select 1 from public.payments
    where guardian_id = p_actor and kind = 'credits' and status in ('paid', 'partially_refunded', 'refunded')
  ) then
    return jsonb_build_object('ok', false, 'error', 'too_late');
  end if;
  insert into public.referrals (referred_id, referrer_id) values (p_actor, v_referrer) on conflict do nothing;
  perform public._audit(p_actor, 'referral.apply', 'profile', p_actor::text, jsonb_build_object('referrer', v_referrer));
  return jsonb_build_object('ok', true);
end;
$$;

-- À l'inscription : code transmis dans les métadonnées du compte (lien ou saisie).
create or replace function public.handle_new_user_referral()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if nullif(btrim(new.raw_user_meta_data ->> 'referral_code'), '') is not null then
    perform public.apply_referral_code(new.raw_user_meta_data ->> 'referral_code', new.id);
  end if;
  return new;
end;
$$;
-- Les déclencheurs s'exécutent par ordre alphabétique : le profil existe déjà ici.
create trigger on_auth_user_referral
after insert on auth.users
for each row execute function public.handle_new_user_referral();

-- Premier achat d'au moins un pack de 10 crédits : le parrain reçoit son crédit, une fois.
create or replace function public._reward_referral(p_payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments;
  r public.referrals;
  s public.app_settings;
  v_name text;
begin
  select * into s from public.app_settings where id;
  select * into p from public.payments where id = p_payment;
  if p.kind <> 'credits' or p.credits < s.referral_min_credits or s.referral_reward_credits < 1 then
    return;
  end if;
  select * into r from public.referrals where referred_id = p.guardian_id and rewarded_at is null for update;
  if r.referred_id is null then
    return;
  end if;
  update public.referrals set rewarded_at = now(), reward_payment_id = p.id where referred_id = r.referred_id;
  select btrim(first_name || ' ' || left(last_name, 1) || case when last_name <> '' then '.' else '' end) into v_name
  from public.profiles where id = p.guardian_id;
  perform public._lock_accounts(array[r.referrer_id]);
  perform public._ledger(r.referrer_id, 'referral', s.referral_reward_credits, 0, null, p.id, null,
    'Parrainage : ' || coalesce(nullif(v_name, ''), 'nouvelle famille'), null);
  perform public._notify(
    r.referrer_id, 'referral_rewarded',
    case when s.referral_reward_credits > 1 then s.referral_reward_credits || ' crédits offerts' else '1 crédit offert' end
      || ' grâce au parrainage',
    'Merci ! ' || coalesce(nullif(v_name, ''), 'La famille que vous avez parrainée') || ' a rejoint Elevea et pris son premier pack. '
      || case when s.referral_reward_credits > 1 then s.referral_reward_credits || ' crédits ont été ajoutés' else '1 crédit a été ajouté' end
      || ' à votre solde.',
    '/parent/cadeaux', 'referral_rewarded:' || r.referred_id::text
  );
  perform public._audit(null, 'referral.reward', 'profile', r.referrer_id::text,
    jsonb_build_object('referred', r.referred_id, 'payment', p.id));
end;
$$;

-- ---------------------------------------------------------------------------
-- Anniversaire
-- ---------------------------------------------------------------------------
alter table public.children
  add column birth_day smallint check (birth_day between 1 and 31),
  add column birth_month smallint check (birth_month between 1 and 12),
  add column birthday_set_at timestamptz;
alter table public.children
  add constraint children_birthday_valid check (
    (birth_day is null) = (birth_month is null)
    and (birth_day is null or birth_day <= case when birth_month = 2 then 29
                                                 when birth_month in (4, 6, 9, 11) then 30 else 31 end)
  );

-- Une date d'anniversaire modifiée repart pour 30 jours avant de pouvoir donner un cadeau.
create or replace function public.children_birthday_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.birth_day is not null then new.birthday_set_at := now(); end if;
  elsif new.birth_day is distinct from old.birth_day or new.birth_month is distinct from old.birth_month then
    new.birthday_set_at := case when new.birth_day is null then null else now() end;
  end if;
  return new;
end;
$$;
create trigger children_birthday_touch before insert or update of birth_day, birth_month on public.children
  for each row execute function public.children_birthday_touch();

create table public.birthday_gifts (
  child_id uuid not null references public.children (id) on delete cascade,
  year int not null,
  guardian_id uuid not null references public.profiles (id) on delete cascade,
  credits int not null,
  created_at timestamptz not null default now(),
  primary key (child_id, year)
);
alter table public.birthday_gifts enable row level security;
create policy birthday_gifts_read on public.birthday_gifts for select to authenticated
  using (guardian_id = (select auth.uid()) or child_id in (select public.my_child_ids()) or public.is_admin());

-- Appelée par la maintenance (plusieurs fois par jour) : idempotente grâce à birthday_gifts.
create or replace function public.grant_birthday_credits()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Europe/Brussels')::date;
  v_year int := extract(year from v_today)::int;
  v_leap boolean := (v_year % 4 = 0 and v_year % 100 <> 0) or v_year % 400 = 0;
  v_credits int;
  v_count int := 0;
  ch record;
begin
  select birthday_gift_credits into v_credits from public.app_settings where id;
  if coalesce(v_credits, 0) < 1 then
    return 0;
  end if;
  for ch in
    select c.id, c.first_name, c.guardian_id
    from public.children c
    where c.archived_at is null
      and c.birth_day is not null
      and c.birthday_set_at <= now() - interval '30 days'
      -- 29 février : fêté le 28 les années non bissextiles.
      and (
        (c.birth_month = extract(month from v_today) and c.birth_day = extract(day from v_today))
        or (not v_leap and c.birth_month = 2 and c.birth_day = 29 and v_today = make_date(v_year, 2, 28))
      )
      -- L'enfant a déjà suivi au moins un cours validé.
      and exists (
        select 1 from public.course_requests q
        join public.credit_ledger l on l.request_id = q.id and l.kind = 'debit'
        where q.child_id = c.id
      )
      and not exists (select 1 from public.birthday_gifts b where b.child_id = c.id and b.year = v_year)
  loop
    insert into public.birthday_gifts (child_id, year, guardian_id, credits)
    values (ch.id, v_year, ch.guardian_id, v_credits)
    on conflict do nothing;
    if found then
      perform public._lock_accounts(array[ch.guardian_id]);
      perform public._ledger(ch.guardian_id, 'birthday', v_credits, 0, null, null, null,
        'Anniversaire de ' || ch.first_name, null);
      perform public._notify_family(
        ch.id, 'birthday_gift',
        'Joyeux anniversaire ' || ch.first_name || ' !',
        'Pour fêter l''anniversaire de ' || ch.first_name || ', Elevea offre '
          || case when v_credits > 1 then v_credits || ' crédits' else '1 crédit' end
          || ' sur le solde familial.',
        'Joyeux anniversaire ' || ch.first_name || ' !',
        'Toute l''équipe Elevea te souhaite un joyeux anniversaire. '
          || case when v_credits > 1 then v_credits || ' crédits offerts ont' else '1 crédit offert a' end
          || ' été ajouté' || case when v_credits > 1 then 's' else '' end || ' au solde familial.',
        'birthday:' || ch.id::text || ':' || v_year
      );
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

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
  g public.gift_cards;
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

  -- Carte cadeau : les crédits ne vont pas sur le compte de l'acheteur, la carte est activée.
  if p.kind = 'gift_card' then
    update public.gift_cards
    set status = 'active', activated_at = now(), expires_at = now() + interval '2 years'
    where payment_id = p.id and status = 'pending'
    returning * into g;
    perform public._notify(
      p.guardian_id, 'gift_card_ready', 'Votre carte cadeau est prête',
      'Paiement reçu : ' || replace(to_char(p.amount_cents / 100.0, 'FM999990.00'), '.', ',') || ' €. '
        || 'La carte cadeau de ' || p.credits || ' crédits (' || p.credits || ' heures de cours) est prête à offrir. '
        || 'Retrouvez son code dans votre espace.',
      '/parent/cadeaux', 'gift_card_ready:' || p.id::text
    );
    perform public._audit(p.guardian_id, 'payment.confirm', 'payment', p.id::text,
      jsonb_build_object('kind', 'gift_card', 'credits', p.credits, 'amount', p.amount_cents, 'method', p_method));
    return jsonb_build_object('outcome', 'confirmed', 'credits', p.credits, 'kind', 'gift_card', 'gift_card_id', g.id);
  end if;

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
  perform public._reward_referral(p.id);
  return jsonb_build_object('outcome', 'confirmed', 'credits', p.credits);
end;
$$;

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

  -- Carte cadeau : remboursable en entier tant qu'elle n'a pas été utilisée ; elle est alors annulée.
  if p.kind = 'gift_card' then
    if p_credits <> p.credits then
      return jsonb_build_object('ok', false, 'error', 'gift_card_whole');
    end if;
    update public.gift_cards set status = 'cancelled' where payment_id = p.id and status = 'active';
    if not found then
      return jsonb_build_object('ok', false, 'error', 'gift_card_used');
    end if;
    insert into public.refunds (payment_id, credits, amount_cents, reason, idempotency_key, requested_by)
    values (p.id, p_credits, p.amount_cents, p_reason, p_idempotency_key, p_actor)
    returning * into rf;
    update public.payments set refunded_credits = credits, status = 'refunded' where id = p.id;
    perform public._audit(p_actor, 'refund.request', 'refund', rf.id::text,
      jsonb_build_object('payment_id', p.id, 'credits', p_credits, 'kind', 'gift_card'));
    return jsonb_build_object('ok', true, 'refund_id', rf.id, 'amount_cents', rf.amount_cents,
      'provider', p.provider, 'provider_payment_id', p.provider_payment_id);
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

  if p_status = 'failed' and p.kind = 'gift_card' then
    update public.gift_cards set status = 'active' where payment_id = p.id and status = 'cancelled';
    update public.payments set refunded_credits = 0, status = 'paid' where id = p.id;
  elsif p_status = 'failed' then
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
        || case when p.kind = 'gift_card' then 'la carte cadeau de ' || rf.credits || ' crédits, désormais annulée.'
                else rf.credits || ' crédit(s) non utilisé(s).' end,
      '/parent/credits', 'refund_succeeded:' || rf.id::text
    );
  end if;
  perform public._audit(null, 'refund.settle', 'refund', rf.id::text, jsonb_build_object('status', p_status));
  return jsonb_build_object('ok', true, 'status', p_status);
end;
$$;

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
  return v_result || jsonb_build_object('synced', v_synced, 'birthdays', public.grant_birthday_credits());
end;
$$;

revoke execute on function public._random_code(int) from public, anon, authenticated;
revoke execute on function public._new_gift_code() from public, anon, authenticated;
revoke execute on function public._normalize_gift_code(text) from public, anon, authenticated;
revoke execute on function public.create_gift_card_purchase(uuid, int, text, text, text) from public, anon, authenticated;
revoke execute on function public.redeem_gift_card(text, uuid) from public, anon, authenticated;
revoke execute on function public._new_referral_code() from public, anon, authenticated;
revoke execute on function public.profiles_referral_code() from public, anon, authenticated;
revoke execute on function public.apply_referral_code(text, uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user_referral() from public, anon, authenticated;
revoke execute on function public._reward_referral(uuid) from public, anon, authenticated;
revoke execute on function public.children_birthday_touch() from public, anon, authenticated;
revoke execute on function public.grant_birthday_credits() from public, anon, authenticated;
