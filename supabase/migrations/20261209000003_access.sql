-- Elevea — règles d'accès par ligne, vues publiques, stockage, Realtime.
--
-- Principe : les comptes connectés lisent leurs propres données via RLS ; toute
-- écriture passe par le serveur (service_role) et les fonctions de 0002. Seules
-- exceptions : marquer une notification comme lue, et le tableau partagé
-- (board_apply), appelé depuis le navigateur pour la latence.

alter table public.profiles enable row level security;
alter table public.regions enable row level security;
alter table public.subjects enable row level security;
alter table public.levels enable row level security;
alter table public.app_settings enable row level security;
alter table public.teacher_profiles enable row level security;
alter table public.teacher_documents enable row level security;
alter table public.teacher_availability enable row level security;
alter table public.teacher_absences enable row level security;
alter table public.children enable row level security;
alter table public.student_invitations enable row level security;
alter table public.courses enable row level security;
alter table public.course_requests enable row level security;
alter table public.payments enable row level security;
alter table public.refunds enable row level security;
alter table public.payment_events enable row level security;
alter table public.credit_accounts enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.attendance enable row level security;
alter table public.materials enable row level security;
alter table public.board_state enable row level security;
alter table public.board_items enable row level security;
alter table public.course_reports enable row level security;
alter table public.reviews enable row level security;
alter table public.orientation_requests enable row level security;
alter table public.incidents enable row level security;
alter table public.notifications enable row level security;
alter table public.email_outbox enable row level security;
alter table public.audit_log enable row level security;
alter table public.data_requests enable row level security;

-- Aucun accès anonyme direct aux tables (le public passe par les vues) ;
-- aucune écriture directe des comptes connectés.
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate on all tables in schema public from authenticated;

-- ---------------------------------------------------------------------------
-- Référentiel : lecture publique
-- ---------------------------------------------------------------------------
grant select on public.regions, public.subjects, public.levels to anon;
create policy regions_read on public.regions for select to anon, authenticated using (true);
create policy subjects_read on public.subjects for select to anon, authenticated using (true);
create policy levels_read on public.levels for select to anon, authenticated using (true);

grant select (credit_price_cents, course_minutes, group_size, request_deadline_hours,
  join_before_minutes, join_after_minutes, slot_horizon_days) on public.app_settings to anon;
create policy settings_read on public.app_settings for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Comptes et professeurs
-- ---------------------------------------------------------------------------
create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

create policy teacher_profiles_read on public.teacher_profiles for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy teacher_documents_read on public.teacher_documents for select to authenticated
  using (teacher_id = (select auth.uid()) or public.is_admin());

create policy availability_read on public.teacher_availability for select to authenticated
  using (teacher_id = (select auth.uid()) or public.is_admin());

create policy absences_read on public.teacher_absences for select to authenticated
  using (teacher_id = (select auth.uid()) or public.is_admin());

-- ---------------------------------------------------------------------------
-- Familles
-- ---------------------------------------------------------------------------
create policy children_read on public.children for select to authenticated
  using (
    guardian_id = (select auth.uid())
    or student_user_id = (select auth.uid())
    or public.teaches_child(id)
    or public.is_admin()
  );

-- Le jeton d'invitation n'est jamais lisible : le parent voit seulement l'état.
revoke select on public.student_invitations from authenticated;
grant select (id, child_id, created_by, expires_at, used_at, revoked_at, created_at)
  on public.student_invitations to authenticated;
create policy invitations_read on public.student_invitations for select to authenticated
  using (created_by = (select auth.uid()) or public.is_admin());

-- ---------------------------------------------------------------------------
-- Cours et demandes. Le lien Teams n'est jamais lisible directement.
-- ---------------------------------------------------------------------------
revoke select on public.courses from authenticated;
grant select (id, teacher_id, starts_at, ends_at, deadline_at, subject_id, level_id, status, capacity,
  teams_set_at, confirmed_at, cancelled_at, cancel_reason, completed_at, created_at, updated_at)
  on public.courses to authenticated;
create policy courses_read on public.courses for select to authenticated
  using (teacher_id = (select auth.uid()) or public.has_course_request(id) or public.is_admin());

create policy requests_read on public.course_requests for select to authenticated
  using (
    guardian_id = (select auth.uid())
    or child_id in (select public.my_child_ids())
    or public.is_course_teacher(course_id)
    or public.is_admin()
  );

-- ---------------------------------------------------------------------------
-- Crédits et paiements
-- ---------------------------------------------------------------------------
create policy credit_accounts_read on public.credit_accounts for select to authenticated
  using (guardian_id in (select public.my_guardian_ids()) or public.is_admin());

create policy credit_ledger_read on public.credit_ledger for select to authenticated
  using (guardian_id = (select auth.uid()) or public.is_admin());

create policy payments_read on public.payments for select to authenticated
  using (guardian_id = (select auth.uid()) or public.is_admin());

create policy refunds_read on public.refunds for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.payments p where p.id = payment_id and p.guardian_id = (select auth.uid()))
  );

-- payment_events : aucune politique, service_role uniquement.

-- ---------------------------------------------------------------------------
-- Salle de cours et suivi
-- ---------------------------------------------------------------------------
create policy attendance_read on public.attendance for select to authenticated
  using (public.is_course_teacher(course_id) or child_id in (select public.my_child_ids()) or public.is_admin());

create policy materials_read on public.materials for select to authenticated
  using (public.course_access_role(course_id, (select auth.uid())) is not null or public.is_admin());

-- board_state, board_items : lecture via board_snapshot uniquement.

create policy reports_read on public.course_reports for select to authenticated
  using (
    teacher_id = (select auth.uid())
    or (status = 'published' and child_id in (select public.my_child_ids()))
    or public.is_admin()
  );

create policy reviews_read on public.reviews for select to authenticated
  using (author_id = (select auth.uid()) or teacher_id = (select auth.uid()) or public.is_admin());

create policy orientation_read on public.orientation_requests for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

create policy incidents_read on public.incidents for select to authenticated
  using (reporter_id = (select auth.uid()) or public.is_admin());

create policy notifications_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
grant update (read_at) on public.notifications to authenticated;
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy outbox_read on public.email_outbox for select to authenticated using (public.is_admin());
create policy audit_read on public.audit_log for select to authenticated using (public.is_admin());

create policy data_requests_read on public.data_requests for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

-- ---------------------------------------------------------------------------
-- Vues publiques (propriétaire postgres : elles filtrent elles-mêmes)
-- ---------------------------------------------------------------------------
create view public.teacher_public
with (security_barrier = true)
as
select
  t.user_id as id, t.slug, t.display_name, t.headline, t.bio, t.approach, t.method_example,
  t.subject_ids, t.level_ids, t.region_id, t.city, t.experience_years, t.experience,
  t.certification_verified,
  case when t.certification_verified then t.certification_title end as certification_title,
  case when t.certification_verified then t.certification_issuer end as certification_issuer,
  case when t.certification_verified then t.certification_year end as certification_year,
  t.portrait_path, t.portrait_alt, t.approved_at,
  (select count(*) from public.reviews r where r.teacher_id = t.user_id and r.is_visible)::int as review_count,
  (select round(avg(r.rating)::numeric, 1) from public.reviews r where r.teacher_id = t.user_id and r.is_visible) as rating_avg,
  (select count(*) from public.courses c where c.teacher_id = t.user_id and c.status = 'completed')::int as courses_given
from public.teacher_profiles t
where t.status = 'approved';

-- Créneaux à venir des professeurs publiés, avec le nombre d'élèves acceptés et en attente.
create view public.public_courses
with (security_barrier = true)
as
select
  c.id, c.teacher_id, c.starts_at, c.ends_at, c.deadline_at, c.subject_id, c.level_id, c.status, c.capacity,
  coalesce(x.accepted, 0)::int as accepted_count,
  coalesce(x.pending, 0)::int as pending_count,
  (c.status in ('open', 'forming') and c.deadline_at > now() and coalesce(x.accepted, 0) < c.capacity
    and coalesce(x.accepted, 0) + coalesce(x.pending, 0) < c.capacity * 2) as requestable
from public.courses c
join public.teacher_profiles t on t.user_id = c.teacher_id and t.status = 'approved'
left join lateral (
  select count(*) filter (where r.status = 'accepted') as accepted,
         count(*) filter (where r.status = 'pending') as pending
  from public.course_requests r where r.course_id = c.id
) x on true
where c.status in ('open', 'forming', 'confirmed') and c.starts_at > now();

create view public.public_reviews
with (security_barrier = true)
as
select r.id, r.teacher_id, r.rating, r.comment, r.author_label, r.created_at
from public.reviews r
join public.teacher_profiles t on t.user_id = r.teacher_id and t.status = 'approved'
where r.is_visible;

grant select on public.teacher_public, public.public_courses, public.public_reviews to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Stockage
--   portraits     : public (portraits des professeurs publiés)
--   supports      : privé, PDF d'un cours (<course_id>/<fichier>)
--   justificatifs : privé, certifications et pièces (<teacher_id>/<fichier>)
-- Les dépôts et les lectures privées passent par le serveur (URL signées
-- délivrées après vérification des droits).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('portraits', 'portraits', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('supports', 'supports', false, 15728640, array['application/pdf']),
  ('justificatifs', 'justificatifs', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Realtime
--   classe:<cours> : privé, participants pendant la fenêtre du cours.
--                    Personne n'envoie de diffusion directement (board_apply),
--                    seule la présence peut être annoncée.
--   notif:<compte> : privé, notifications du compte.
--   dispo          : public, signal « les créneaux de ce professeur ont changé ».
-- ---------------------------------------------------------------------------
create policy "classe: écoute participants" on realtime.messages for select to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and public.can_use_class_topic((select realtime.topic()))
  );
create policy "classe: présence participants" on realtime.messages for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and public.can_use_class_topic((select realtime.topic()))
  );
create policy "notif: écoute propriétaire" on realtime.messages for select to authenticated
  using (
    realtime.messages.extension = 'broadcast'
    and (select realtime.topic()) = 'notif:' || (select auth.uid())::text
  );
