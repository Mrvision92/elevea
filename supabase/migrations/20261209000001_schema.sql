-- Elevea — schéma principal (modèle à crédits)
--
-- Règles métier :
--   * 1 crédit = 1 cours de groupe de 120 minutes, acheté par le parent (12 € par défaut).
--   * Un élève (ou son parent) demande un créneau publié par un professeur : 1 crédit est réservé.
--   * Le professeur accepte les demandes une à une. À exactement 4 élèves acceptés, le cours
--     est validé : les crédits réservés sont débités, les familles sont prévenues.
--   * Sans 4 élèves à l'échéance, le cours est annulé et les crédits sont rendus.
--   * Le cours se donne sur Teams : le professeur colle le lien de réunion.
--
-- Les instants sont stockés en UTC (timestamptz). Les créneaux hebdomadaires des
-- professeurs sont convertis depuis l'heure locale Europe/Brussels.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('parent', 'teacher', 'admin', 'student');
create type public.teacher_status as enum ('draft', 'in_review', 'approved', 'changes_requested', 'suspended');
create type public.document_status as enum ('pending', 'verified', 'rejected');
create type public.course_status as enum ('open', 'forming', 'confirmed', 'cancelled', 'completed');
create type public.request_status as enum ('pending', 'accepted', 'declined', 'cancelled', 'expired');
create type public.ledger_kind as enum (
  'purchase',        -- achat payé : + disponible
  'reserve',         -- demande envoyée : disponible -> réservé
  'release',         -- demande refusée, annulée ou expirée : réservé -> disponible
  'debit',           -- cours validé : réservé consommé
  'refund_credit',   -- geste ou annulation d'un cours validé : + disponible
  'refund_money',    -- remboursement d'achat : - disponible
  'refund_reversal', -- remboursement d'achat échoué : + disponible
  'adjust'           -- correction manuelle par l'équipe
);
create type public.payment_status as enum ('created', 'pending', 'paid', 'failed', 'expired', 'refunded', 'partially_refunded');
create type public.refund_status as enum ('pending', 'succeeded', 'failed');
create type public.report_status as enum ('draft', 'published');
create type public.attendance_status as enum ('expected', 'present', 'absent', 'excused');
create type public.orientation_status as enum ('new', 'in_progress', 'closed');
create type public.incident_status as enum ('open', 'resolved');

-- ---------------------------------------------------------------------------
-- Comptes
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'parent',
  first_name text not null default '' check (char_length(first_name) <= 60),
  last_name text not null default '' check (char_length(last_name) <= 80),
  email text,
  phone text check (phone is null or char_length(phone) <= 30),
  locale text not null default 'fr-BE' check (locale in ('fr-BE', 'nl-BE')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Profil privé de chaque compte. Jamais exposé publiquement.';

-- ---------------------------------------------------------------------------
-- Référentiel
-- ---------------------------------------------------------------------------
create table public.regions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  name_nl text not null,
  sort int not null
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  community text not null check (community in ('fr', 'nl')),
  stage text not null check (stage in ('primaire', 'secondaire')),
  name text not null,
  name_fr text not null,
  family text,
  is_open boolean not null default true,
  sort int not null default 0
);
comment on column public.subjects.community is 'fr : enseignement francophone ; nl : enseignement néerlandophone.';
comment on column public.subjects.name is 'Libellé dans la langue d''enseignement (ex. Wiskunde).';
comment on column public.subjects.name_fr is 'Libellé français pour l''interface (ex. mathématiques).';

create table public.levels (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  label text not null,
  label_nl text not null,
  stage text not null check (stage in ('primaire', 'secondaire')),
  grade int not null check (grade between 1 and 6),
  sort int not null,
  unique (stage, grade)
);

create table public.app_settings (
  id boolean primary key default true check (id),
  credit_price_cents int not null default 1200 check (credit_price_cents between 100 and 100000),
  course_minutes int not null default 120 check (course_minutes between 30 and 240),
  group_size int not null default 4 check (group_size between 2 and 8),
  request_deadline_hours int not null default 24 check (request_deadline_hours between 1 and 168),
  join_before_minutes int not null default 15 check (join_before_minutes between 0 and 60),
  join_after_minutes int not null default 15 check (join_after_minutes between 0 and 60),
  slot_horizon_days int not null default 28 check (slot_horizon_days between 7 and 90),
  slots_synced_at timestamptz,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Professeurs
-- ---------------------------------------------------------------------------
create table public.teacher_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  slug text unique check (slug is null or slug ~ '^[a-z0-9-]+$'),
  display_name text not null default '' check (char_length(display_name) <= 60),
  headline text not null default '' check (char_length(headline) <= 140),
  bio text not null default '' check (char_length(bio) <= 900),
  approach text not null default '' check (char_length(approach) <= 900),
  method_example jsonb not null default '[]'::jsonb,
  subject_ids uuid[] not null default '{}',
  level_ids uuid[] not null default '{}',
  region_id uuid references public.regions (id),
  city text check (city is null or char_length(city) <= 60),
  experience_years int check (experience_years is null or experience_years between 0 and 60),
  experience text not null default '' check (char_length(experience) <= 1500),
  certification_title text not null default '' check (char_length(certification_title) <= 160),
  certification_issuer text not null default '' check (char_length(certification_issuer) <= 160),
  certification_year int check (certification_year is null or certification_year between 1960 and 2100),
  certification_verified boolean not null default false,
  portrait_path text,
  portrait_alt text,
  status public.teacher_status not null default 'draft',
  review_note text,
  submitted_at timestamptz,
  approved_at timestamptz,
  suspended_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.teacher_documents (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  kind text not null check (kind in ('certification', 'diplome', 'experience', 'identite', 'autre')),
  label text not null check (char_length(label) <= 160),
  storage_path text not null unique,
  mime text,
  size_bytes int,
  status public.document_status not null default 'pending',
  valid_until date,
  review_note text check (review_note is null or char_length(review_note) <= 300),
  verified_at timestamptz,
  verified_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Plages hebdomadaires, en heure locale. Elles sont découpées en créneaux de cours.
create table public.teacher_availability (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  weekday int not null check (weekday between 1 and 7),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index teacher_availability_teacher on public.teacher_availability (teacher_id, weekday);

create table public.teacher_absences (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  starts_on date not null,
  ends_on date not null,
  note text check (note is null or char_length(note) <= 200),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);

-- ---------------------------------------------------------------------------
-- Familles
-- ---------------------------------------------------------------------------
create table public.children (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.profiles (id) on delete cascade,
  first_name text not null check (char_length(btrim(first_name)) between 1 and 40),
  level_id uuid not null references public.levels (id),
  community text not null default 'fr' check (community in ('fr', 'nl')),
  region_id uuid references public.regions (id),
  student_user_id uuid unique references public.profiles (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table public.children is 'Données minimales d''un élève : prénom, année, enseignement et région.';
create index children_guardian on public.children (guardian_id);

create table public.student_invitations (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Cours : un créneau de 120 minutes d'un professeur, rempli par 4 élèves
-- ---------------------------------------------------------------------------
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  deadline_at timestamptz not null,
  subject_id uuid references public.subjects (id),
  level_id uuid references public.levels (id),
  status public.course_status not null default 'open',
  capacity int not null default 4 check (capacity between 2 and 8),
  teams_url text check (
    teams_url is null or (
      char_length(teams_url) <= 2000
      and teams_url ~ '^https://(teams\.microsoft\.com|teams\.live\.com|teams\.cloud\.microsoft)/'
    )
  ),
  teams_set_at timestamptz,
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 300),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (deadline_at <= starts_at),
  check (status in ('open', 'cancelled') or (subject_id is not null and level_id is not null)),
  -- Un professeur ne donne jamais deux cours qui se chevauchent.
  constraint courses_no_teacher_overlap exclude using gist (
    teacher_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status <> 'cancelled')
);
comment on column public.courses.teams_url is 'Lien de réunion Teams collé par le professeur. Jamais lisible directement : voir get_course_join.';
create index courses_status_start on public.courses (status, starts_at);
create index courses_teacher_start on public.courses (teacher_id, starts_at);

create table public.course_requests (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  guardian_id uuid not null references public.profiles (id) on delete cascade,
  requested_by uuid references public.profiles (id) on delete set null,
  status public.request_status not null default 'pending',
  note text check (note is null or char_length(note) <= 300),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  reason text check (reason is null or char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Un élève n'a jamais deux demandes actives qui se chevauchent.
  constraint course_requests_no_child_overlap exclude using gist (
    child_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'accepted'))
);
create unique index course_requests_active_once on public.course_requests (course_id, child_id)
  where status in ('pending', 'accepted');
create index course_requests_course on public.course_requests (course_id, status);
create index course_requests_guardian on public.course_requests (guardian_id, created_at desc);
create index course_requests_child on public.course_requests (child_id, starts_at);

-- ---------------------------------------------------------------------------
-- Paiements et crédits
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.profiles (id) on delete restrict,
  credits int not null check (credits between 1 and 100),
  unit_price_cents int not null check (unit_price_cents > 0),
  amount_cents int not null check (amount_cents > 0),
  currency text not null default 'eur' check (currency = 'eur'),
  provider text not null check (provider in ('stripe', 'demo')),
  provider_session_id text unique,
  provider_payment_id text,
  method text,
  status public.payment_status not null default 'created',
  refunded_credits int not null default 0 check (refunded_credits >= 0),
  failure_reason text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (refunded_credits <= credits),
  check (amount_cents = credits * unit_price_cents)
);
create index payments_guardian on public.payments (guardian_id, created_at desc);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments (id) on delete restrict,
  credits int not null check (credits > 0),
  amount_cents int not null check (amount_cents > 0),
  reason text not null check (reason in ('requested_by_customer', 'duplicate', 'service_issue', 'other')),
  status public.refund_status not null default 'pending',
  idempotency_key text not null unique,
  provider_refund_id text unique,
  requested_by uuid references public.profiles (id) on delete set null,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Événements Stripe déjà traités (idempotence du webhook).
create table public.payment_events (
  id text primary key,
  type text not null,
  outcome text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

create table public.credit_accounts (
  guardian_id uuid primary key references public.profiles (id) on delete cascade,
  available int not null default 0 check (available >= 0),
  reserved int not null default 0 check (reserved >= 0),
  updated_at timestamptz not null default now()
);
comment on table public.credit_accounts is 'Solde de crédits d''une famille. Modifié uniquement via le grand livre (_ledger).';

create table public.credit_ledger (
  id bigint generated always as identity primary key,
  guardian_id uuid not null references public.profiles (id) on delete cascade,
  kind public.ledger_kind not null,
  delta_available int not null,
  delta_reserved int not null,
  request_id uuid references public.course_requests (id) on delete set null,
  payment_id uuid references public.payments (id) on delete set null,
  refund_id uuid references public.refunds (id) on delete set null,
  note text check (note is null or char_length(note) <= 300),
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
-- Chaque mouvement lié à une demande, un achat ou un remboursement n'est écrit qu'une fois.
create unique index credit_ledger_request_once on public.credit_ledger (request_id, kind) where request_id is not null;
create unique index credit_ledger_purchase_once on public.credit_ledger (payment_id) where kind = 'purchase';
create unique index credit_ledger_refund_once on public.credit_ledger (refund_id, kind) where refund_id is not null;
create index credit_ledger_guardian on public.credit_ledger (guardian_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Salle de cours
-- ---------------------------------------------------------------------------
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  status public.attendance_status not null default 'expected',
  joined_at timestamptz,
  marked_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (course_id, child_id)
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  storage_path text not null unique,
  size_bytes int,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.board_state (
  course_id uuid primary key references public.courses (id) on delete cascade,
  rev bigint not null default 0,
  controller_child_id uuid references public.children (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.board_items (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  kind text not null check (kind in ('stroke', 'text')),
  data jsonb not null,
  author_id uuid references public.profiles (id) on delete set null,
  author_label text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index board_items_course on public.board_items (course_id, created_at);

-- ---------------------------------------------------------------------------
-- Suivi
-- ---------------------------------------------------------------------------
create table public.course_reports (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  child_id uuid not null references public.children (id) on delete cascade,
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  topic text not null default '' check (char_length(topic) <= 200),
  acquired text not null default '' check (char_length(acquired) <= 1200),
  to_review text not null default '' check (char_length(to_review) <= 1200),
  homework text not null default '' check (char_length(homework) <= 600),
  status public.report_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, child_id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.course_requests (id) on delete cascade,
  teacher_id uuid not null references public.teacher_profiles (user_id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  rating int not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 600),
  author_label text not null,
  is_visible boolean not null default true,
  moderated_by uuid references public.profiles (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);
create index reviews_teacher on public.reviews (teacher_id, created_at desc);

create table public.orientation_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  email text not null check (char_length(email) <= 200),
  level_id uuid references public.levels (id),
  community text check (community is null or community in ('fr', 'nl')),
  message text not null check (char_length(message) between 1 and 1500),
  status public.orientation_status not null default 'new',
  handled_by uuid references public.profiles (id) on delete set null,
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses (id) on delete set null,
  reporter_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('technique', 'comportement', 'absence_prof', 'autre')),
  message text not null check (char_length(message) between 1 and 1000),
  status public.incident_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 1000),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  link_path text,
  read_at timestamptz,
  dedupe_key text not null unique,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, created_at desc);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  subject text not null,
  body_text text not null,
  link_path text,
  link_label text,
  dedupe_key text not null unique,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed')),
  attempts int not null default 0,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index email_outbox_pending on public.email_outbox (created_at) where status = 'pending';

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created on public.audit_log (created_at desc);

create table public.data_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('export', 'deletion')),
  status text not null default 'new' check (status in ('new', 'done', 'rejected')),
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  handled_at timestamptz
);
