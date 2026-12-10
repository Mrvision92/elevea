import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { privateMetadata } from "@/lib/seo";
import { createAdminClient } from "@/lib/supabase/admin";
import { SpaceNav } from "@/components/space/SpaceNav";

/** Espace privé : jamais indexé (en plus de l'en-tête X-Robots-Tag posé par le proxy). */
export const metadata: Metadata = privateMetadata;

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(["teacher"], "/prof");
  const db = createAdminClient();
  const [{ data: profile }, { count }] = await Promise.all([
    db.from("teacher_profiles").select("status").eq("user_id", user.id).single(),
    db
      .from("course_requests")
      .select("id, courses!inner(teacher_id)", { count: "exact", head: true })
      .eq("status", "pending")
      .eq("courses.teacher_id", user.id),
  ]);
  const approved = profile?.status === "approved";
  return (
    <>
      <SpaceNav
        label="Espace professeur"
        items={[
          { href: "/prof", label: "Demandes", icon: "inbox", exact: true, count: count ?? 0 },
          { href: "/prof/cours", label: "Mes cours", short: "Cours", icon: "calendar" },
          { href: "/prof/disponibilites", label: "Disponibilités", icon: "clock" },
          { href: "/prof/profil", label: approved ? "Ma fiche" : "Ma candidature", short: approved ? "Ma fiche" : "Candidature", icon: "profile" },
        ]}
      />
      <div className="container-page pt-8 pb-20 md:pt-10">{children}</div>
    </>
  );
}
