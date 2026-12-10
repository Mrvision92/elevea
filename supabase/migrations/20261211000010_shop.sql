-- Elevea — boutique : guides PDF et vidéos.
--
-- Un parent achète un produit (paiement Stripe ou simulé, sans crédit) ; l'accès
-- est ouvert à toute la famille : le parent et les élèves rattachés à ses enfants.
-- Les fichiers sont dans un compartiment privé ; le serveur ne délivre une URL
-- signée de courte durée qu'après avoir vérifié l'accès (can_access_product).
-- Un remboursement retire l'accès.

-- ---------------------------------------------------------------------------
-- Produits
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  kind text not null check (kind in ('pdf', 'video')),
  title text not null check (char_length(title) between 3 and 120),
  summary text not null check (char_length(summary) between 10 and 240),
  description text not null default '' check (char_length(description) <= 4000),
  contents text[] not null default '{}' check (cardinality(contents) <= 20),
  audience text check (audience is null or char_length(audience) <= 80),
  price_cents int not null check (price_cents between 50 and 100000),
  pages int check (pages is null or pages between 1 and 2000),
  duration_seconds int check (duration_seconds is null or duration_seconds between 1 and 36000),
  tone text not null default 'violet' check (tone in ('violet', 'lilas', 'nuit')),
  file_path text,
  file_size bigint check (file_size is null or file_size > 0),
  -- Image de couverture (bucket public « couvertures ») : aperçu réel du produit.
  cover_path text check (cover_path is null or cover_path ~ '^[a-z0-9/_.-]+\.(jpg|png|webp)$'),
  published boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not published or file_path is not null)
);
create index products_published on public.products (published, published_at desc);
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

alter table public.payments add column product_id uuid references public.products (id) on delete restrict;
alter table public.payments drop constraint payments_kind_check;
alter table public.payments
  add constraint payments_kind_check check (kind in ('credits', 'gift_card', 'product')),
  add constraint payments_product_kind check ((kind = 'product') = (product_id is not null));

create table public.product_access (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  payment_id uuid unique references public.payments (id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index product_access_once on public.product_access (guardian_id, product_id) where revoked_at is null;
create index product_access_product on public.product_access (product_id);

-- ---------------------------------------------------------------------------
-- Accès
-- ---------------------------------------------------------------------------
alter table public.products enable row level security;
alter table public.product_access enable row level security;
revoke all on public.products, public.product_access from anon, authenticated;
-- Catalogue public : produits publiés, sans le chemin du fichier.
grant select (id, slug, kind, title, summary, description, contents, audience, price_cents, pages,
  duration_seconds, tone, cover_path, published, published_at, created_at) on public.products to anon, authenticated;
-- Visiteurs : produits publiés seulement (is_admin() n'est pas exécutable par anon).
create policy products_read_public on public.products for select to anon
  using (published);
create policy products_read on public.products for select to authenticated
  using (published or (select public.is_admin()));
grant select on public.product_access to authenticated;
-- La famille : le parent, et les élèves rattachés à l'un de ses enfants.
create policy product_access_read on public.product_access for select to authenticated
  using (guardian_id in (select public.my_guardian_ids()) or public.is_admin());

-- Mise à niveau des tables de la migration précédente : RLS seule suffisait, on retire aussi les droits.
revoke all on public.gift_cards, public.referrals, public.birthday_gifts from anon;
revoke insert, update, delete, truncate on public.gift_cards, public.referrals, public.birthday_gifts from authenticated;

-- Fichiers : compartiment privé, lectures par URL signée délivrée par le serveur.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produits', 'produits', false, null, array['application/pdf', 'video/mp4', 'video/webm'])
on conflict (id) do nothing;
-- Couvertures : publiques (vitrine), 5 Mo, images seulement ; écriture par le serveur.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('couvertures', 'couvertures', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Un compte a-t-il accès à ce produit ? (parent acheteur, élève de la famille, équipe)
create or replace function public.can_access_product(p_user uuid, p_product uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = p_user and role = 'admin'
  ) or exists (
    select 1 from public.product_access a
    where a.product_id = p_product and a.revoked_at is null
      and (
        a.guardian_id = p_user
        or a.guardian_id in (select c.guardian_id from public.children c where c.student_user_id = p_user and c.archived_at is null)
      )
  );
$$;

-- Prépare l'achat : paiement « product » au prix du catalogue (quantité 1).
create or replace function public.create_product_purchase(p_actor uuid, p_product uuid, p_provider text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  pr public.products;
  v_pay uuid;
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'parent') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if p_provider not in ('stripe', 'demo') then
    return jsonb_build_object('ok', false, 'error', 'provider');
  end if;
  select * into pr from public.products where id = p_product and published;
  if pr.id is null then
    return jsonb_build_object('ok', false, 'error', 'unavailable');
  end if;
  if exists (select 1 from public.product_access where guardian_id = p_actor and product_id = pr.id and revoked_at is null) then
    return jsonb_build_object('ok', false, 'error', 'owned');
  end if;
  insert into public.payments (guardian_id, credits, unit_price_cents, amount_cents, provider, kind, product_id)
  values (p_actor, 1, pr.price_cents, pr.price_cents, p_provider, 'product', pr.id)
  returning id into v_pay;
  return jsonb_build_object('ok', true, 'payment_id', v_pay, 'amount_cents', pr.price_cents,
    'title', pr.title, 'kind', pr.kind, 'slug', pr.slug);
end;
$$;

-- Paiement confirmé : accès ouvert, la famille est prévenue.
create or replace function public._grant_product(p_payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments;
  pr public.products;
  v_what text;
  s record;
begin
  select * into p from public.payments where id = p_payment;
  select * into pr from public.products where id = p.product_id;
  insert into public.product_access (guardian_id, product_id, payment_id)
  values (p.guardian_id, pr.id, p.id)
  on conflict do nothing;
  v_what := case when pr.kind = 'video' then 'La vidéo' else 'Le guide' end;
  perform public._notify(
    p.guardian_id, 'product_ready', '« ' || pr.title || ' » est disponible',
    'Paiement reçu : ' || replace(to_char(p.amount_cents / 100.0, 'FM999990.00'), '.', ',') || ' €. '
      || v_what || ' est dans vos guides, et dans l''espace de vos enfants qui ont un accès élève.',
    '/parent/guides/' || pr.slug, 'product_ready:' || p.id::text
  );
  for s in
    select distinct c.student_user_id from public.children c
    where c.guardian_id = p.guardian_id and c.student_user_id is not null and c.archived_at is null
  loop
    perform public._notify(
      s.student_user_id, 'product_ready', 'Nouveau : « ' || pr.title || ' »',
      v_what || ' t''attend dans ton espace, rubrique Guides.',
      '/eleve/guides/' || pr.slug, 'product_ready:' || p.id::text || ':' || s.student_user_id::text, false
    );
  end loop;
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

  -- Guide ou vidéo de la boutique : accès ouvert à la famille (parent et élèves), aucun crédit.
  if p.kind = 'product' then
    perform public._grant_product(p.id);
    perform public._audit(p.guardian_id, 'payment.confirm', 'payment', p.id::text,
      jsonb_build_object('kind', 'product', 'product', p.product_id, 'amount', p.amount_cents, 'method', p_method));
    return jsonb_build_object('outcome', 'confirmed', 'kind', 'product', 'product_id', p.product_id);
  end if;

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

  -- Produit de la boutique : remboursé en entier, l'accès de la famille est retiré.
  if p.kind = 'product' then
    insert into public.refunds (payment_id, credits, amount_cents, reason, idempotency_key, requested_by)
    values (p.id, p.credits, p.amount_cents, p_reason, p_idempotency_key, p_actor)
    returning * into rf;
    update public.product_access set revoked_at = now() where payment_id = p.id and revoked_at is null;
    update public.payments set refunded_credits = credits, status = 'refunded' where id = p.id;
    perform public._audit(p_actor, 'refund.request', 'refund', rf.id::text,
      jsonb_build_object('payment_id', p.id, 'kind', 'product', 'product', p.product_id));
    return jsonb_build_object('ok', true, 'refund_id', rf.id, 'amount_cents', rf.amount_cents,
      'provider', p.provider, 'provider_payment_id', p.provider_payment_id);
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

  if p_status = 'failed' and p.kind = 'product' then
    -- Remboursement refusé : la famille retrouve son accès (sauf si elle a racheté le produit entre-temps).
    update public.product_access a set revoked_at = null
    where a.payment_id = p.id
      and not exists (select 1 from public.product_access b where b.guardian_id = a.guardian_id and b.product_id = a.product_id and b.revoked_at is null);
    update public.payments set refunded_credits = 0, status = 'paid' where id = p.id;
  elsif p_status = 'failed' and p.kind = 'gift_card' then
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
                when p.kind = 'product' then '« ' || (select title from public.products where id = p.product_id) || ' ».'
                else rf.credits || ' crédit(s) non utilisé(s).' end,
      '/parent/credits', 'refund_succeeded:' || rf.id::text
    );
  end if;
  perform public._audit(null, 'refund.settle', 'refund', rf.id::text, jsonb_build_object('status', p_status));
  return jsonb_build_object('ok', true, 'status', p_status);
end;
$$;

revoke execute on function public.can_access_product(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.create_product_purchase(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public._grant_product(uuid) from public, anon, authenticated;
