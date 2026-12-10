import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/database.types";

export type Role = Database["public"]["Enums"]["user_role"];

export type CurrentUser = {
  id: string;
  email: string | null;
  role: Role;
  firstName: string;
  lastName: string;
  /** Pour un compte élève : l'enfant représenté. */
  childId: string | null;
  emailConfirmed: boolean;
};

/** Utilisateur courant, vérifié auprès de Supabase Auth (une fois par requête). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const user = data.user;
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, first_name, last_name")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile) return null;
  let childId: string | null = null;
  if (profile.role === "student") {
    const { data: child } = await admin.from("children").select("id").eq("student_user_id", user.id).maybeSingle();
    childId = child?.id ?? null;
  }
  return {
    id: user.id,
    email: user.email ?? null,
    role: profile.role,
    firstName: profile.first_name,
    lastName: profile.last_name,
    childId,
    emailConfirmed: Boolean(user.email_confirmed_at),
  };
});

export const homeForRole: Record<Role, string> = {
  parent: "/parent",
  student: "/eleve",
  teacher: "/prof",
  admin: "/admin",
};

/** Exige une session et l'un des rôles donnés, sinon redirige. */
export async function requireUser(roles?: Role[], next?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/connexion${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  }
  if (roles && !roles.includes(user.role)) {
    redirect(homeForRole[user.role]);
  }
  return user;
}
