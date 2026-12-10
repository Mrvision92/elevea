"use client";
import Link from "next/link";
import { useActionState, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Board, type BoardItem, type Presence } from "./Board";
import { getBrowserClient } from "@/lib/supabase/browser";
import { reportIncident, type IncidentState } from "@/app/classe/[id]/actions";
import { buttonClass } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Select, TextArea } from "@/components/ui/Field";
import { cn } from "@/lib/cn";

export type BoardSnapshot = { rev: number; controller_child_id: string | null; items: BoardItem[] };
type RosterEntry = { childId: string; firstName: string; level: string; joinedAt: string | null; attendance: string | null };
type Material = { id: string; title: string; sizeBytes: number | null };

const time = (iso: string) => new Intl.DateTimeFormat("fr-BE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" }).format(new Date(iso));

function untilLabel(ms: number) {
  const min = Math.ceil(ms / 60_000);
  if (min < 60) return `dans ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `dans ${h} h ${String(min % 60).padStart(2, "0")}`;
  return `dans ${Math.round(h / 24)} jours`;
}

export function Classroom(props: {
  courseId: string;
  role: "teacher" | "student" | "guardian";
  userId: string;
  userLabel: string;
  myChildId: string | null;
  teacherName: string;
  startsAt: string;
  endsAt: string;
  opensAt: string;
  closesAt: string;
  open: boolean;
  hasLink: boolean;
  teamsBlocked: boolean;
  roster: RosterEntry[];
  materials: Material[];
  snapshot: BoardSnapshot;
}) {
  const { courseId, role, open, roster } = props;
  const router = useRouter();
  const [tab, setTab] = useState<"board" | "docs" | "group">("board");
  const [controller, setController] = useState<string | null>(props.snapshot.controller_child_id);
  const [presence, setPresence] = useState<Presence[]>([]);
  const [status, setStatus] = useState<"connecting" | "live" | "offline" | "closed">(open ? "connecting" : "closed");
  const [now, setNow] = useState(() => Date.now());
  const [handError, setHandError] = useState<string | null>(null);

  // Ouverture et fermeture automatiques de la salle.
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(t);
  }, []);
  const opensAt = Date.parse(props.opensAt);
  const closesAt = Date.parse(props.closesAt);
  useEffect(() => {
    if ((!open && now >= opensAt && now < closesAt) || (open && now > closesAt)) router.refresh();
  }, [now, open, opensAt, closesAt, router]);

  const onPresence = useCallback((list: Presence[]) => setPresence(list), []);
  const onStatus = useCallback((s: typeof status) => setStatus(s), []);
  const onControllerChange = useCallback((id: string | null) => setController(id), []);

  const giveHand = async (childId: string | null) => {
    setHandError(null);
    const { error } = await getBrowserClient().rpc("board_apply", { p_course: courseId, p_op: { type: "control", child_id: childId ?? "" } as never });
    if (error) setHandError("Impossible de changer la main. La salle est-elle ouverte ?");
    else setController(childId);
  };

  const online = (childId: string) => presence.some((p) => p.childId === childId);
  const teacherOnline = presence.some((p) => p.role === "teacher");
  const controllerName = roster.find((r) => r.childId === controller)?.firstName;
  const iHaveHand = Boolean(props.myChildId) && controller === props.myChildId;
  const before = now < opensAt;
  const after = now > closesAt;

  const teams = (
    <div className="flex flex-col gap-3 rounded-[20px] bg-ink p-4 text-white sm:flex-row sm:items-center sm:justify-between md:p-5">
      <div className="min-w-0">
        <p className="text-sm text-white/70">
          {role === "teacher" ? "Votre cours" : "Cours"} de {time(props.startsAt)} à {time(props.endsAt)}
          {role === "teacher" ? "" : ` avec ${props.teacherName}`}
        </p>
        <p className="mt-0.5 font-semibold">
          {open
            ? props.hasLink
              ? "La réunion Teams est ouverte."
              : role === "teacher"
                ? "Ajoutez le lien de la réunion Teams pour vos 4 élèves."
                : "Le professeur n'a pas encore ajouté le lien Teams."
            : before
              ? `La salle et le lien Teams ouvrent à ${time(props.opensAt)} (${untilLabel(opensAt - now)}).`
              : "Le cours est terminé."}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {props.hasLink && (open || role === "teacher") && !after ? (
          <a href={`/classe/${courseId}/teams`} target="_blank" rel="noopener" className={buttonClass("primary", "lg", "w-full sm:w-auto")}>
            Rejoindre sur Teams
          </a>
        ) : null}
        {role === "teacher" ? (
          <Link href={`/prof/cours/${courseId}`} className={buttonClass("secondary", "md")}>
            {props.hasLink ? "Gérer le cours" : "Ajouter le lien Teams"}
          </Link>
        ) : null}
      </div>
    </div>
  );

  const groupPanel = (
    <section aria-labelledby="groupe" className="rounded-[20px] bg-white p-4 ring-1 ring-line">
      <div className="flex items-center justify-between gap-2">
        <h2 id="groupe" className="font-semibold text-ink">Groupe</h2>
        <span className="text-xs text-muted">{roster.length}/4 élèves</span>
      </div>
      <ul className="mt-3 grid gap-2">
        <li className="flex items-center justify-between gap-2 text-sm">
          <span className="flex items-center gap-2">
            <span aria-hidden className={cn("size-2.5 rounded-full", teacherOnline ? "bg-success" : "bg-line-strong")} />
            <span className="font-semibold text-ink">{props.teacherName}</span>
            <span className="text-muted">prof</span>
          </span>
          <span className="sr-only">{teacherOnline ? "dans la salle" : "absent de la salle"}</span>
        </li>
        {roster.map((r) => (
          <li key={r.childId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2">
              <span aria-hidden className={cn("size-2.5 rounded-full", online(r.childId) ? "bg-success" : "bg-line-strong")} />
              <span className="font-medium text-ink">{r.firstName}</span>
              {controller === r.childId ? <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-ink">a la main</span> : null}
              <span className="sr-only">{online(r.childId) ? "dans la salle" : "absent de la salle"}</span>
            </span>
            {role === "teacher" && open ? (
              controller === r.childId ? (
                <button type="button" onClick={() => giveHand(null)} className="text-xs font-semibold text-brand hover:underline">Reprendre la main</button>
              ) : (
                <button type="button" onClick={() => giveHand(r.childId)} className="text-xs font-semibold text-brand hover:underline">Donner la main</button>
              )
            ) : null}
          </li>
        ))}
      </ul>
      {handError ? <p role="alert" className="mt-2 text-xs text-danger">{handError}</p> : null}
      <p className="mt-3 text-xs text-muted" aria-live="polite">
        {status === "live" ? "Connecté en temps réel" : status === "connecting" ? "Connexion…" : status === "offline" ? "Connexion perdue, nouvelle tentative…" : "Salle fermée"}
      </p>
    </section>
  );

  const docsPanel = (
    <section aria-labelledby="docs" className="rounded-[20px] bg-white p-4 ring-1 ring-line">
      <h2 id="docs" className="font-semibold text-ink">Documents du cours</h2>
      {props.materials.length ? (
        <ul className="mt-3 grid gap-2">
          {props.materials.map((m) => (
            <li key={m.id}>
              <a href={`/classe/${courseId}/support/${m.id}`} target="_blank" rel="noopener" className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2.5 text-sm hover:bg-brand-soft">
                <span className="flex items-center gap-2 font-medium text-ink">
                  <span aria-hidden className="rounded bg-danger-soft px-1.5 py-0.5 text-[10px] font-bold text-danger">PDF</span>
                  {m.title}
                </span>
                {m.sizeBytes ? <span className="shrink-0 text-xs text-muted tnum">{Math.max(1, Math.round(m.sizeBytes / 1024))} Ko</span> : null}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-ink-2">{role === "teacher" ? "Ajoutez vos fiches PDF depuis la page du cours." : "Le professeur n'a pas encore déposé de document."}</p>
      )}
      {role === "teacher" ? (
        <Link href={`/prof/cours/${courseId}`} className="mt-3 inline-block text-sm font-semibold text-brand hover:underline">Ajouter un PDF</Link>
      ) : null}
    </section>
  );

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-4 px-4 py-4 md:py-6">
      {props.teamsBlocked ? (
        <Notice tone="warning" role="alert">Le lien Teams n&apos;est accessible qu&apos;aux participants confirmés, à partir de 15 minutes avant le début.</Notice>
      ) : null}
      {teams}
      {iHaveHand && open ? (
        <Notice tone="info" role="status">Tu as la main : tu peux écrire au tableau.</Notice>
      ) : controllerName && open && role !== "teacher" ? (
        <p className="text-sm text-ink-2" aria-live="polite">{controllerName} a la main au tableau.</p>
      ) : null}

      {/* Onglets mobiles */}
      <div className="grid grid-cols-3 gap-1 rounded-full bg-white p-1 ring-1 ring-line lg:hidden" role="tablist" aria-label="Salle de cours">
        {(
          [
            ["board", "Tableau"],
            ["docs", `Documents${props.materials.length ? ` (${props.materials.length})` : ""}`],
            ["group", "Groupe"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className="h-9 rounded-full text-sm font-semibold text-ink-2 aria-selected:bg-ink aria-selected:text-white"
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className={cn(tab !== "board" && "hidden lg:block")}>
          <Board
            courseId={courseId}
            open={open}
            role={role}
            myChildId={props.myChildId}
            userKey={props.userId}
            userLabel={props.userLabel}
            initialItems={props.snapshot.items}
            initialRev={props.snapshot.rev}
            controller={controller}
            onControllerChange={onControllerChange}
            onPresence={onPresence}
            onStatus={onStatus}
          />
        </div>
        <aside className="grid content-start gap-4">
          <div className={cn(tab !== "group" && "hidden lg:block")}>{groupPanel}</div>
          <div className={cn(tab !== "docs" && "hidden lg:block")}>{docsPanel}</div>
          <div className={cn(tab !== "group" && "hidden lg:block")}>
            <IncidentForm courseId={courseId} student={role === "student"} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function IncidentForm({ courseId, student }: { courseId: string; student: boolean }) {
  const [state, action, pending] = useActionState<IncidentState, FormData>(reportIncident, undefined);
  return (
    <details className="group rounded-[20px] bg-white p-4 ring-1 ring-line">
      <summary className="cursor-pointer list-none font-semibold text-ink [&::-webkit-details-marker]:hidden">
        Signaler un problème <span aria-hidden className="float-right text-muted group-open:rotate-45">+</span>
      </summary>
      {state?.ok ? (
        <p role="status" className="mt-3 text-sm text-success">Merci, l&apos;équipe est prévenue{student ? " et va regarder ça" : ""}.</p>
      ) : (
        <form action={action} className="mt-3 grid gap-3">
          <input type="hidden" name="course" value={courseId} />
          <Select id="incident-kind" name="kind" label="Type" defaultValue="technique">
            <option value="technique">Problème technique (Teams, son, tableau)</option>
            <option value="absence_prof">Le professeur n&apos;est pas là</option>
            <option value="comportement">Comportement dans le groupe</option>
            <option value="autre">Autre</option>
          </Select>
          <TextArea id="incident-msg" name="message" rows={3} maxLength={1000} label="Ce qui se passe" required />
          {state?.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
          <button type="submit" disabled={pending} className={buttonClass("secondary", "sm", "justify-self-start")}>Envoyer à l&apos;équipe</button>
        </form>
      )}
    </details>
  );
}
