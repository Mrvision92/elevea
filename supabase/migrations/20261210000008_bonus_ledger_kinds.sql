-- Elevea — nouveaux mouvements de crédits (dans un fichier à part : une valeur
-- d'énumération ne peut pas servir dans la transaction qui l'ajoute).
alter type public.ledger_kind add value if not exists 'gift_card';  -- carte cadeau utilisée : + disponible
alter type public.ledger_kind add value if not exists 'referral';   -- parrainage récompensé : + disponible
alter type public.ledger_kind add value if not exists 'birthday';   -- cadeau d'anniversaire : + disponible
