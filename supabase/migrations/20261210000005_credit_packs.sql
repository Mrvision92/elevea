-- Elevea — packs de crédits.
-- 1 crédit = 1 cours de 2 h. Prix unitaire dégressif selon le pack acheté :
--   1 crédit à 15 €, 5 crédits à 13,50 € l'unité, 10 crédits à 12 € l'unité.
-- Le serveur n'accepte que ces quantités ; le prix vient toujours d'ici, jamais du navigateur.

alter table public.app_settings
  add column credit_packs jsonb not null
    default '[{"credits":1,"unit_price_cents":1500},{"credits":5,"unit_price_cents":1350},{"credits":10,"unit_price_cents":1200}]'::jsonb;

alter table public.app_settings
  add constraint app_settings_credit_packs_shape
    check (jsonb_typeof(credit_packs) = 'array' and jsonb_array_length(credit_packs) between 1 and 6);

comment on column public.app_settings.credit_packs is
  'Packs proposés à l''achat : [{credits, unit_price_cents}]. Le prix d''un crédit à l''unité est credit_price_cents.';

alter table public.app_settings alter column credit_price_cents set default 1500;
update public.app_settings set credit_price_cents = 1500 where id;

grant select (credit_packs) on public.app_settings to anon;
