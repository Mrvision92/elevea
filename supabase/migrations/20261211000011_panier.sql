-- ---------------------------------------------------------------------------
-- Panier de la boutique : un paiement peut contenir plusieurs guides et vidéos.
--
-- - payment_items : les produits d'un paiement « product », au prix du catalogue
--   au moment de l'achat. Remplace payments.product_id (un seul produit).
-- - Un paiement de la boutique reste une commande unique : credits = 1 et
--   unit_price_cents = amount_cents = somme des articles (contrainte d'origine).
-- - Remboursement : toujours le panier entier, l'accès à chaque produit est retiré.
-- ---------------------------------------------------------------------------

create table public.payment_items (
  payment_id uuid not null references public.payments (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  price_cents int not null check (price_cents > 0),
  primary key (payment_id, product_id)
);
create index payment_items_product on public.payment_items (product_id);

insert into public.payment_items (payment_id, product_id, price_cents)
select id, product_id, amount_cents from public.payments where kind = 'product' and product_id is not null;

-- Un accès par produit du paiement (et non plus un seul accès par paiement).
alter table public.product_access drop constraint product_access_payment_id_key;
create unique index product_access_payment_product on public.product_access (payment_id, product_id);

alter table public.payments drop constraint payments_product_kind;
alter table public.payments drop column product_id;

alter table public.payment_items enable row level security;
revoke all on public.payment_items from anon, authenticated;
grant select on public.payment_items to authenticated;
create policy payment_items_read on public.payment_items for select to authenticated
  using (exists (
    select 1 from public.payments p
    where p.id = payment_id and (p.guardian_id = (select auth.uid()) or (select public.is_admin()))
  ));

drop function public.create_product_purchase(uuid, uuid, text);

-- Produits d'un paiement (pour l'audit et les réponses des fonctions).
create or replace function public._payment_products(p_payment uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(i.product_id order by i.product_id), '[]'::jsonb)
  from public.payment_items i where i.payment_id = p_payment;
$$;

-- Titres d'un paiement, en français : « A », « B » et « C ».
create or replace function public._payment_titles(p_payment uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  with t as (
    select '« ' || pr.title || ' »' as label, row_number() over (order by pr.title) as n, count(*) over () as total
    from public.payment_items i join public.products pr on pr.id = i.product_id
    where i.payment_id = p_payment
  )
  select case
    when count(*) = 0 then ''
    when count(*) = 1 then min(label)
    else string_agg(label, ', ' order by n) filter (where n < total) || ' et ' || max(label) filter (where n = total)
  end
  from t;
$$;

-- Prépare l'achat d'un panier : un paiement, un article par produit, au prix du catalogue.
create or replace function public.create_cart_purchase(p_actor uuid, p_products uuid[], p_provider text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_missing jsonb;
  v_owned jsonb;
  v_total int;
  v_pay uuid;
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'parent') then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if p_provider not in ('stripe', 'demo') then
    return jsonb_build_object('ok', false, 'error', 'provider');
  end if;
  select coalesce(array_agg(distinct x), '{}') into v_ids from unnest(coalesce(p_products, '{}')) as x;
  if cardinality(v_ids) = 0 then
    return jsonb_build_object('ok', false, 'error', 'empty');
  end if;
  if cardinality(v_ids) > 20 then
    return jsonb_build_object('ok', false, 'error', 'too_many');
  end if;

  select coalesce(jsonb_agg(x), '[]') into v_missing
  from unnest(v_ids) as x
  where not exists (select 1 from public.products pr where pr.id = x and pr.published);
  if jsonb_array_length(v_missing) > 0 then
    return jsonb_build_object('ok', false, 'error', 'unavailable', 'products', v_missing);
  end if;

  select coalesce(jsonb_agg(x), '[]') into v_owned
  from unnest(v_ids) as x
  where exists (select 1 from public.product_access a where a.guardian_id = p_actor and a.product_id = x and a.revoked_at is null);
  if jsonb_array_length(v_owned) > 0 then
    return jsonb_build_object('ok', false, 'error', 'owned', 'products', v_owned);
  end if;

  select sum(price_cents) into v_total from public.products where id = any (v_ids);
  insert into public.payments (guardian_id, credits, unit_price_cents, amount_cents, provider, kind)
  values (p_actor, 1, v_total, v_total, p_provider, 'product')
  returning id into v_pay;
  insert into public.payment_items (payment_id, product_id, price_cents)
  select v_pay, id, price_cents from public.products where id = any (v_ids);

  return jsonb_build_object(
    'ok', true, 'payment_id', v_pay, 'amount_cents', v_total,
    'items', (
      select jsonb_agg(jsonb_build_object('id', pr.id, 'title', pr.title, 'kind', pr.kind, 'slug', pr.slug, 'price_cents', i.price_cents) order by pr.title)
      from public.payment_items i join public.products pr on pr.id = i.product_id
      where i.payment_id = v_pay
    )
  );
end;
$$;

-- Paiement confirmé : accès ouvert à chaque produit du panier, la famille est prévenue
-- (une seule notification par personne, même pour plusieurs produits).
create or replace function public._grant_product(p_payment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.payments;
  pr public.products;
  v_count int;
  v_titles text;
  v_what text;
  s record;
begin
  select * into p from public.payments where id = p_payment;
  insert into public.product_access (guardian_id, product_id, payment_id)
  select p.guardian_id, i.product_id, p.id from public.payment_items i where i.payment_id = p.id
  on conflict do nothing;

  select count(*) into v_count from public.payment_items where payment_id = p.id;
  v_titles := public._payment_titles(p.id);
  if v_count = 1 then
    select pr2.* into pr from public.payment_items i join public.products pr2 on pr2.id = i.product_id where i.payment_id = p.id;
    v_what := case when pr.kind = 'video' then 'La vidéo' else 'Le guide' end;
  end if;

  perform public._notify(
    p.guardian_id, 'product_ready',
    case when v_count = 1 then v_titles || ' est disponible' else 'Vos ' || v_count || ' achats sont disponibles' end,
    'Paiement reçu : ' || replace(to_char(p.amount_cents / 100.0, 'FM999990.00'), '.', ',') || ' €. '
      || case when v_count = 1 then v_what || ' est dans vos guides'
              else v_titles || ' sont dans vos guides' end
      || ', et dans l''espace de vos enfants qui ont un accès élève.',
    case when v_count = 1 then '/parent/guides/' || pr.slug else '/parent/guides' end,
    'product_ready:' || p.id::text
  );
  for s in
    select distinct c.student_user_id from public.children c
    where c.guardian_id = p.guardian_id and c.student_user_id is not null and c.archived_at is null
  loop
    perform public._notify(
      s.student_user_id, 'product_ready',
      case when v_count = 1 then 'Nouveau : ' || v_titles else 'Nouveau dans tes guides' end,
      case when v_count = 1 then v_what || ' t''attend dans ton espace, rubrique Guides.'
           else v_titles || ' t''attendent dans ton espace, rubrique Guides.' end,
      case when v_count = 1 then '/eleve/guides/' || pr.slug else '/eleve/guides' end,
      'product_ready:' || p.id::text || ':' || s.student_user_id::text, false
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

  -- Panier de la boutique (guides, vidéos) : accès ouvert à la famille (parent et élèves), aucun crédit.
  if p.kind = 'product' then
    perform public._grant_product(p.id);
    perform public._audit(p.guardian_id, 'payment.confirm', 'payment', p.id::text,
      jsonb_build_object('kind', 'product', 'products', public._payment_products(p.id), 'amount', p.amount_cents, 'method', p_method));
    return jsonb_build_object('outcome', 'confirmed', 'kind', 'product', 'products', public._payment_products(p.id));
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

  -- Panier de la boutique : remboursé en entier, l'accès de la famille aux produits du panier est retiré.
  if p.kind = 'product' then
    insert into public.refunds (payment_id, credits, amount_cents, reason, idempotency_key, requested_by)
    values (p.id, p.credits, p.amount_cents, p_reason, p_idempotency_key, p_actor)
    returning * into rf;
    update public.product_access set revoked_at = now() where payment_id = p.id and revoked_at is null;
    update public.payments set refunded_credits = credits, status = 'refunded' where id = p.id;
    perform public._audit(p_actor, 'refund.request', 'refund', rf.id::text,
      jsonb_build_object('payment_id', p.id, 'kind', 'product', 'products', public._payment_products(p.id)));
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
                when p.kind = 'product' then public._payment_titles(p.id) || '.'
                else rf.credits || ' crédit(s) non utilisé(s).' end,
      '/parent/credits', 'refund_succeeded:' || rf.id::text
    );
  end if;
  perform public._audit(null, 'refund.settle', 'refund', rf.id::text, jsonb_build_object('status', p_status));
  return jsonb_build_object('ok', true, 'status', p_status);
end;
$$;


revoke execute on function public.create_cart_purchase(uuid, uuid[], text) from public, anon, authenticated;
revoke execute on function public._grant_product(uuid) from public, anon, authenticated;
revoke execute on function public._payment_products(uuid) from public, anon, authenticated;
revoke execute on function public._payment_titles(uuid) from public, anon, authenticated;
