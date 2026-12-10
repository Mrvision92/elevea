import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getReference } from "@/lib/catalog";
import { capFirst, formatDayLong, formatDate, formatTime } from "@/lib/format";
import { m } from "@/i18n";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { GroupMeter } from "@/components/ui/GroupMeter";
import { getTeacherCourses, type TeacherCourse } from "../_data";

export const metadata: Metadata = { title: "Mes cours", robots: { index: false } };

const tone = { forming: "brand", confirmed: "success", completed: "neutral", cancelled: "danger", open: "outline" } as const;

export default async function TeacherCourses() {
  const user = await requireUser(["teacher"], "/prof/cours");
  const [{ upcoming, past }, ref] = await Promise.all([getTeacherCourses(user.id), getReference()]);

  const row = (c: TeacherCourse, isPast: boolean) => {
    const s = c.subjectId ? ref.subjectById.get(c.subjectId) : null;
    const l = c.levelId ? ref.levelById.get(c.levelId) : null;
    const status = isPast && c.status === "confirmed" ? "completed" : c.status;
    return (
      <li key={c.id}>
        <Link href={`/prof/cours/${c.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 hover:bg-surface md:grid-cols-[12rem_1fr_auto_auto]">
          <span className="font-semibold text-ink tnum">
            {isPast ? formatDate(c.startsAt) : capFirst(formatDayLong(c.startsAt))}
            <span className="block text-sm font-normal text-muted">
              {formatTime(c.startsAt)}–{formatTime(c.endsAt)}
            </span>
          </span>
          <span className="order-3 col-span-2 min-w-0 text-sm text-ink-2 md:order-none md:col-span-1">
            {[s?.name, l?.label].filter(Boolean).join(" · ") || "—"}
          </span>
          <span className="hidden md:block">
            {!isPast ? <GroupMeter accepted={c.accepted} pending={c.pending} capacity={c.capacity} showLabel={false} /> : null}
          </span>
          <span className="justify-self-end">
            <Badge tone={tone[status]}>{m.slotStatus[status]}</Badge>
            {!isPast && c.status === "confirmed" && !c.teamsUrl ? <span className="mt-1 block text-right text-xs font-semibold text-warning">Lien Teams manquant</span> : null}
          </span>
        </Link>
      </li>
    );
  };

  return (
    <div className="grid gap-10">
      <PageHeader title="Mes cours" lead="Les groupes en formation, les cours validés et l'historique de vos cours." />
      <section aria-labelledby="avenir">
        <h2 id="avenir" className="mb-3 text-lg font-semibold text-ink">À venir</h2>
        {upcoming.length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] bg-white ring-1 ring-line">{upcoming.map((c) => row(c, false))}</ul>
        ) : (
          <EmptyState title="Aucun cours à venir">Dès qu&apos;un élève demande l&apos;un de vos créneaux, le groupe apparaît ici.</EmptyState>
        )}
      </section>
      <section aria-labelledby="passes">
        <h2 id="passes" className="mb-3 text-lg font-semibold text-ink">Passés et annulés</h2>
        {past.length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] bg-white ring-1 ring-line">{past.map((c) => row(c, true))}</ul>
        ) : (
          <p className="text-sm text-ink-2">Aucun cours passé.</p>
        )}
      </section>
    </div>
  );
}
