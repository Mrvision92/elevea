-- Elevea — course_access_role prend un identifiant d'utilisateur quelconque :
-- appelée directement, elle révélait le rôle d'un autre compte dans un cours.
-- Les comptes connectés n'interrogent plus que leur propre rôle.

create or replace function public.my_course_role(p_course uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.course_access_role(p_course, (select auth.uid()));
$$;

comment on function public.my_course_role(uuid) is
  'Rôle du compte connecté dans un cours validé : teacher, student, guardian ou null.';

grant execute on function public.my_course_role(uuid) to authenticated;

drop policy if exists materials_read on public.materials;
create policy materials_read on public.materials for select to authenticated
  using (public.my_course_role(course_id) is not null or public.is_admin());

-- Les fonctions security definer qui l'appellent (salle, tableau, temps réel)
-- s'exécutent avec les droits du propriétaire et n'en ont pas besoin.
revoke execute on function public.course_access_role(uuid, uuid) from public, anon, authenticated;
