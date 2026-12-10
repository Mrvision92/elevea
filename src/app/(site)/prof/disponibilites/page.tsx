import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getReference } from "@/lib/catalog";
import { capFirst, formatDayLong, formatTime, localYmd } from "@/lib/format";
import { m } from "@/i18n";
import { PageHeader, Panel, EmptyState } from "@/components/space/PageHeader";
import { Notice } from "@/components/ui/Notice";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { AvailabilityEditor } from "@/components/prof/forms";
import { toggleSlot } from "../actions";
import { getTeacherSchedule, type TeacherCourse, requestNow } from "../_data";

export const metadata: Metadata = { title: "Mes disponibilités", robots: { index: false } };

export default async function AvailabilityPage() {
  const user = await requireUser(["teacher"], "/prof/disponibilites");
  const db = createAdminClient();
  const [{ data: windows }, { data: profile }, { data: settings }, schedule, ref] = await Promise.all([
    db.from("teacher_availability").select("weekday, start_time, end_time").eq("teacher_id", user.id).order("weekday").order("start_time"),
    db.from("teacher_profiles").select("status").eq("user_id", user.id).single(),
    db.from("app_settings").select("course_minutes, slot_horizon_days, request_deadline_hours").single(),
    getTeacherSchedule(user.id),
    getReference(),
  ]);
  const minutes = settings?.course_minutes ?? 120;
  const horizon = settings?.slot_horizon_days ?? 28;
  const approved = profile?.status === "approved";
  const now = requestNow();

  const days = new Map<string, TeacherCourse[]>();
  for (const c of schedule) {
    const k = localYmd(c.startsAt);
    days.set(k, [...(days.get(k) ?? []), c]);
  }

  return (
    <div className="grid gap-10">
      <PageHeader
        title="Mes disponibilités"
        lead={`Indiquez vos plages habituelles de la semaine. Elles sont découpées en cours de ${minutes / 60} heures et publiées pour les ${horizon} prochains jours, à l'heure de Bruxelles.`}
      />
      {!approved ? (
        <Notice tone="info">
          Vos créneaux seront publiés dès que votre fiche sera validée par l&apos;équipe. <Link href="/prof/profil" className="font-semibold text-brand underline">Voir ma fiche</Link>
        </Notice>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Panel title="Plages de la semaine">
            <ul className="mb-5 grid gap-1 text-sm text-ink-2">
              <li>Entre 07:00 et 22:00, au moins {minutes} minutes par plage.</li>
              <li>Une plage de 16:00 à 20:00 donne deux cours : 16:00–18:00 et 18:00–20:00.</li>
              <li>Les familles peuvent demander un créneau jusqu&apos;à {settings?.request_deadline_hours ?? 24} h avant son début.</li>
            </ul>
            <AvailabilityEditor
              courseMinutes={minutes}
              initial={(windows ?? []).map((w) => ({ weekday: w.weekday, start: w.start_time.slice(0, 5), end: w.end_time.slice(0, 5) }))}
            />
          </Panel>
        </div>

        <div className="lg:col-span-5">
          <Panel title="Créneaux publiés">
            <p className="mb-4 text-sm text-ink-2">Fermez un créneau libre ponctuellement (rendez-vous, congé). Un créneau avec des demandes s&apos;annule depuis le détail du cours.</p>
            {schedule.length ? (
              <ol className="grid max-h-[70vh] gap-5 overflow-y-auto pr-1">
                {[...days.entries()].map(([day, list]) => (
                  <li key={day}>
                    <h3 className="text-sm font-semibold text-muted">{capFirst(formatDayLong(list[0]!.startsAt))}</h3>
                    <ul className="mt-2 grid gap-2">
                      {list.map((c) => {
                        const closed = c.status === "cancelled";
                        const s = c.subjectId ? ref.subjectById.get(c.subjectId) : null;
                        const l = c.levelId ? ref.levelById.get(c.levelId) : null;
                        const reopenable = closed && new Date(c.deadlineAt).getTime() > now;
                        return (
                          <li key={c.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3">
                            <span className="min-w-0">
                              <span className={closed ? "font-semibold text-muted line-through tnum" : "font-semibold text-ink tnum"}>
                                {formatTime(c.startsAt)}–{formatTime(c.endsAt)}
                              </span>
                              <span className="block text-xs text-ink-2">
                                {closed ? "Fermé" : c.status === "open" ? m.slotStatus.open : [s?.name, l?.label].filter(Boolean).join(" · ")}
                              </span>
                            </span>
                            {c.status === "open" ? (
                              <form action={toggleSlot}>
                                <input type="hidden" name="course" value={c.id} />
                                <input type="hidden" name="closed" value="1" />
                                <Button type="submit" size="sm" variant="ghost" aria-label={`Fermer le créneau du ${formatDayLong(c.startsAt)} à ${formatTime(c.startsAt)}`}>
                                  Fermer
                                </Button>
                              </form>
                            ) : reopenable ? (
                              <form action={toggleSlot}>
                                <input type="hidden" name="course" value={c.id} />
                                <input type="hidden" name="closed" value="0" />
                                <Button type="submit" size="sm" variant="secondary" aria-label={`Rouvrir le créneau du ${formatDayLong(c.startsAt)} à ${formatTime(c.startsAt)}`}>
                                  Rouvrir
                                </Button>
                              </form>
                            ) : closed ? (
                              <Badge tone="outline">Fermé</Badge>
                            ) : (
                              <Link href={`/prof/cours/${c.id}`} className="hit shrink-0" aria-label="Voir le cours">
                                <GroupMeter accepted={c.accepted} pending={c.pending} capacity={c.capacity} showLabel={false} />
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState title="Aucun créneau publié">{approved ? "Ajoutez des plages puis enregistrez." : "Les créneaux apparaîtront à la validation de votre fiche."}</EmptyState>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
