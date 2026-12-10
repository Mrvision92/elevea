-- Elevea — données de référence (réglages, régions, matières, années).

insert into public.app_settings (id) values (true) on conflict do nothing;

insert into public.regions (slug, name, name_nl, sort) values
  ('bruxelles', 'Bruxelles-Capitale', 'Brussel-Hoofdstad', 1),
  ('brabant-wallon', 'Brabant wallon', 'Waals-Brabant', 2),
  ('hainaut', 'Hainaut', 'Henegouwen', 3),
  ('liege', 'Liège', 'Luik', 4),
  ('luxembourg', 'Luxembourg', 'Luxemburg', 5),
  ('namur', 'Namur', 'Namen', 6),
  ('brabant-flamand', 'Brabant flamand', 'Vlaams-Brabant', 7),
  ('anvers', 'Anvers', 'Antwerpen', 8),
  ('limbourg', 'Limbourg', 'Limburg', 9),
  ('flandre-orientale', 'Flandre-Orientale', 'Oost-Vlaanderen', 10),
  ('flandre-occidentale', 'Flandre-Occidentale', 'West-Vlaanderen', 11);

insert into public.levels (slug, label, label_nl, stage, grade, sort) values
  ('1p', '1re primaire', '1ste leerjaar', 'primaire', 1, 1),
  ('2p', '2e primaire', '2de leerjaar', 'primaire', 2, 2),
  ('3p', '3e primaire', '3de leerjaar', 'primaire', 3, 3),
  ('4p', '4e primaire', '4de leerjaar', 'primaire', 4, 4),
  ('5p', '5e primaire', '5de leerjaar', 'primaire', 5, 5),
  ('6p', '6e primaire', '6de leerjaar', 'primaire', 6, 6),
  ('1s', '1re secondaire', '1ste middelbaar', 'secondaire', 1, 7),
  ('2s', '2e secondaire', '2de middelbaar', 'secondaire', 2, 8),
  ('3s', '3e secondaire', '3de middelbaar', 'secondaire', 3, 9),
  ('4s', '4e secondaire', '4de middelbaar', 'secondaire', 4, 10),
  ('5s', '5e secondaire', '5de middelbaar', 'secondaire', 5, 11),
  ('6s', '6e secondaire', '6de middelbaar', 'secondaire', 6, 12);

-- Enseignement francophone
insert into public.subjects (slug, community, stage, name, name_fr, family, sort) values
  ('fr-s-mathematiques', 'fr', 'secondaire', 'Mathématiques', 'mathématiques', null, 1),
  ('fr-s-francais', 'fr', 'secondaire', 'Français', 'français', null, 2),
  ('fr-s-neerlandais', 'fr', 'secondaire', 'Néerlandais', 'néerlandais', null, 3),
  ('fr-s-anglais', 'fr', 'secondaire', 'Anglais', 'anglais', null, 4),
  ('fr-s-histoire', 'fr', 'secondaire', 'Histoire', 'histoire', null, 5),
  ('fr-s-geographie', 'fr', 'secondaire', 'Géographie', 'géographie', null, 6),
  ('fr-s-physique', 'fr', 'secondaire', 'Physique', 'physique', 'sciences', 7),
  ('fr-s-chimie', 'fr', 'secondaire', 'Chimie', 'chimie', 'sciences', 8),
  ('fr-s-biologie', 'fr', 'secondaire', 'Biologie', 'biologie', 'sciences', 9),
  ('fr-p-francais', 'fr', 'primaire', 'Français', 'français', null, 20),
  ('fr-p-mathematiques', 'fr', 'primaire', 'Mathématiques', 'mathématiques', null, 21),
  ('fr-p-geometrie', 'fr', 'primaire', 'Géométrie', 'géométrie', null, 22),
  ('fr-p-calcul', 'fr', 'primaire', 'Calcul mental et écrit', 'calcul mental et écrit', null, 23);

-- Enseignement néerlandophone
insert into public.subjects (slug, community, stage, name, name_fr, family, sort) values
  ('nl-s-wiskunde', 'nl', 'secondaire', 'Wiskunde', 'mathématiques', null, 40),
  ('nl-s-frans', 'nl', 'secondaire', 'Frans', 'français', null, 41),
  ('nl-s-nederlands', 'nl', 'secondaire', 'Nederlands', 'néerlandais', null, 42),
  ('nl-s-aardrijkskunde', 'nl', 'secondaire', 'Aardrijkskunde', 'géographie', null, 43),
  ('nl-s-geschiedenis', 'nl', 'secondaire', 'Geschiedenis', 'histoire', null, 44),
  ('nl-s-natuurwetenschappen', 'nl', 'secondaire', 'Natuurwetenschappen', 'sciences naturelles', 'wetenschappen', 45),
  ('nl-s-chemie', 'nl', 'secondaire', 'Chemie', 'chimie', 'wetenschappen', 46),
  ('nl-s-biologie', 'nl', 'secondaire', 'Biologie', 'biologie', 'wetenschappen', 47),
  ('nl-s-fysica', 'nl', 'secondaire', 'Fysica', 'physique', 'wetenschappen', 48),
  ('nl-p-spelling', 'nl', 'primaire', 'Spelling', 'orthographe', null, 60),
  ('nl-p-taal', 'nl', 'primaire', 'Taal', 'langue', null, 61),
  ('nl-p-begrijpend-lezen', 'nl', 'primaire', 'Begrijpend lezen', 'lecture compréhensive', null, 62),
  ('nl-p-wiskunde', 'nl', 'primaire', 'Wiskunde', 'mathématiques', null, 63);
