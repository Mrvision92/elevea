"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getBrowserClient } from "@/lib/supabase/browser";
import { cn } from "@/lib/cn";

export type BoardItem =
  | { id: string; kind: "stroke"; data: { c: string; w: number; p: number[] }; author_label?: string | null }
  | { id: string; kind: "text"; data: { c: string; s: number; x: number; y: number; t: string }; author_label?: string | null };

export type BoardOp =
  | { type: "add"; item: BoardItem; rev: number }
  | { type: "erase"; id: string; rev: number }
  | { type: "clear"; rev: number }
  | { type: "control"; child_id: string | null; rev: number };

export type Presence = { key: string; label: string; role: string; childId: string | null };

const W = 1600;
const H = 1000;
const COLORS = [
  { value: "#1D1D1F", label: "Noir" },
  { value: "#3F51F5", label: "Bleu" },
  { value: "#C2372B", label: "Rouge" },
  { value: "#1F7A4D", label: "Vert" },
];
const MAX_POINTS = 1500;

type Tool = "pen" | "eraser" | "text";

function pathFor(p: number[]): string {
  if (p.length < 4) return p.length === 2 ? `M${p[0]} ${p[1]} l0.1 0` : "";
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) {
    const mx = (p[i]! + p[i + 2]!) / 2;
    const my = (p[i + 1]! + p[i + 3]!) / 2;
    d += ` Q${p[i]} ${p[i + 1]} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  d += ` L${p[p.length - 2]} ${p[p.length - 1]}`;
  return d;
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len)) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function hit(item: BoardItem, x: number, y: number): boolean {
  if (item.kind === "text") {
    const w = item.data.t.length * item.data.s * 0.55;
    return x >= item.data.x - 10 && x <= item.data.x + w + 10 && y >= item.data.y - item.data.s && y <= item.data.y + 12;
  }
  const p = item.data.p;
  const tol = item.data.w / 2 + 14;
  if (p.length === 2) return Math.hypot(x - p[0]!, y - p[1]!) < tol;
  for (let i = 0; i < p.length - 2; i += 2) {
    if (distToSegment(x, y, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!) < tol) return true;
  }
  return false;
}

/**
 * Tableau partagé. Chaque trait est envoyé à `board_apply`, qui vérifie le
 * droit d'écrire puis le diffuse sur le canal privé du cours. Les autres
 * participants l'appliquent ; en cas de trou dans la numérotation, l'état
 * complet est relu.
 */
export function Board({
  courseId,
  open,
  role,
  myChildId,
  userKey,
  userLabel,
  initialItems,
  initialRev,
  controller,
  onControllerChange,
  onPresence,
  onStatus,
}: {
  courseId: string;
  open: boolean;
  role: "teacher" | "student" | "guardian";
  myChildId: string | null;
  userKey: string;
  userLabel: string;
  initialItems: BoardItem[];
  initialRev: number;
  controller: string | null;
  onControllerChange: (childId: string | null) => void;
  onPresence: (list: Presence[]) => void;
  onStatus: (s: "connecting" | "live" | "offline" | "closed") => void;
}) {
  const [items, setItems] = useState<BoardItem[]>(initialItems);
  const revRef = useRef(initialRev);
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState(COLORS[1]!.value);
  const [draft, setDraft] = useState<number[] | null>(null);
  const [textAt, setTextAt] = useState<{ x: number; y: number; left: number; top: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drawing = useRef<number[] | null>(null);
  const erasing = useRef(false);
  const raf = useRef<number | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const canWrite = open && (role === "teacher" || (Boolean(myChildId) && controller === myChildId));

  const resync = useCallback(async () => {
    const { data } = await getBrowserClient().rpc("board_snapshot", { p_course: courseId });
    const snap = data as { rev: number; controller_child_id: string | null; items: BoardItem[] } | null;
    if (!snap) return;
    revRef.current = snap.rev;
    setItems(snap.items);
    onControllerChange(snap.controller_child_id);
  }, [courseId, onControllerChange]);

  const apply = useCallback(
    (op: BoardOp) => {
      if (op.rev <= revRef.current) return;
      if (op.rev > revRef.current + 1) {
        void resync();
        return;
      }
      revRef.current = op.rev;
      if (op.type === "add") setItems((list) => (list.some((i) => i.id === op.item.id) ? list : [...list, op.item]));
      else if (op.type === "erase") setItems((list) => list.filter((i) => i.id !== op.id));
      else if (op.type === "clear") setItems([]);
      else if (op.type === "control") onControllerChange(op.child_id);
    },
    [resync, onControllerChange],
  );

  // Canal privé du cours : diffusion du tableau et présence.
  useEffect(() => {
    if (!open) {
      onStatus("closed");
      return;
    }
    const supabase = getBrowserClient();
    const channel = supabase.channel(`classe:${courseId}`, { config: { private: true, presence: { key: userKey } } });
    channelRef.current = channel;
    channel
      .on("broadcast", { event: "board" }, ({ payload }) => apply(payload as BoardOp))
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ label: string; role: string; childId: string | null }>();
        onPresence(
          Object.entries(state).map(([key, metas]) => ({ key, label: metas[0]?.label ?? "", role: metas[0]?.role ?? "", childId: metas[0]?.childId ?? null })),
        );
      });
    let cancelled = false;
    onStatus("connecting");
    supabase.realtime.setAuth().then(() => {
      if (cancelled) return;
      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          onStatus("live");
          await channel.track({ label: userLabel, role, childId: myChildId });
          void resync();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          onStatus("offline");
        }
      });
    });
    return () => {
      cancelled = true;
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [open, courseId, userKey, userLabel, role, myChildId, apply, resync, onPresence, onStatus]);

  const send = useCallback(
    async (op: Record<string, unknown>, rollback?: () => void) => {
      setError(null);
      const { data, error: err } = await getBrowserClient().rpc("board_apply", { p_course: courseId, p_op: op as never });
      if (err) {
        rollback?.();
        setError(
          /no_control/.test(err.message)
            ? "Le professeur a repris la main."
            : /course_closed/.test(err.message)
              ? "La salle est fermée."
              : /not_allowed/.test(err.message)
                ? "Seul le professeur peut effacer ce qu'un autre a écrit."
              : "Action non enregistrée. Vérifiez la connexion.",
        );
        return;
      }
      const rev = (data as { rev?: number } | null)?.rev;
      if (rev && rev === revRef.current + 1) revRef.current = rev;
      else if (rev && rev > revRef.current + 1) void resync();
    },
    [courseId, resync],
  );

  const toBoard = (e: React.PointerEvent | React.MouseEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: Math.round(Math.max(0, Math.min(W, p.x))), y: Math.round(Math.max(0, Math.min(H, p.y))) };
  };

  const eraseAt = (x: number, y: number) => {
    const target = [...items].reverse().find((i) => hit(i, x, y));
    if (!target) return;
    setItems((list) => list.filter((i) => i.id !== target.id));
    void send({ type: "erase", id: target.id }, () => setItems((list) => [...list, target]));
  };

  const finishStroke = () => {
    const p = drawing.current;
    drawing.current = null;
    setDraft(null);
    if (!p || p.length < 2) return;
    const item: BoardItem = { id: crypto.randomUUID(), kind: "stroke", data: { c: color, w: 5, p }, author_label: userLabel };
    setItems((list) => [...list, item]);
    void send({ type: "add", item: { id: item.id, kind: item.kind, data: item.data } }, () => setItems((list) => list.filter((i) => i.id !== item.id)));
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!canWrite || e.button > 0) return;
    const { x, y } = toBoard(e);
    if (tool === "text") {
      const rect = svgRef.current!.getBoundingClientRect();
      setTextAt({ x, y, left: e.clientX - rect.left, top: e.clientY - rect.top });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "eraser") {
      erasing.current = true;
      eraseAt(x, y);
      return;
    }
    drawing.current = [x, y];
    setDraft([x, y]);
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (erasing.current) {
      const { x, y } = toBoard(e);
      eraseAt(x, y);
      return;
    }
    const p = drawing.current;
    if (!p) return;
    const { x, y } = toBoard(e);
    const lx = p[p.length - 2]!;
    const ly = p[p.length - 1]!;
    if (Math.abs(x - lx) + Math.abs(y - ly) < 3) return;
    p.push(x, y);
    if (p.length / 2 >= MAX_POINTS) {
      finishStroke();
      return;
    }
    if (raf.current === null) {
      raf.current = requestAnimationFrame(() => {
        raf.current = null;
        setDraft(drawing.current ? [...drawing.current] : null);
      });
    }
  };

  const onPointerUp = () => {
    erasing.current = false;
    if (drawing.current) finishStroke();
  };

  const submitText = (value: string) => {
    const t = value.trim().slice(0, 200);
    const at = textAt;
    setTextAt(null);
    if (!t || !at) return;
    const item: BoardItem = { id: crypto.randomUUID(), kind: "text", data: { c: color, s: 40, x: at.x, y: at.y, t }, author_label: userLabel };
    setItems((list) => [...list, item]);
    void send({ type: "add", item: { id: item.id, kind: item.kind, data: item.data } }, () => setItems((list) => list.filter((i) => i.id !== item.id)));
  };

  const rendered = useMemo(
    () =>
      items.map((it) =>
        it.kind === "stroke" ? (
          <path key={it.id} d={pathFor(it.data.p)} stroke={it.data.c} strokeWidth={it.data.w} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <text key={it.id} x={it.data.x} y={it.data.y} fill={it.data.c} fontSize={it.data.s} fontFamily="var(--font-sans)" fontWeight={500}>
            {it.data.t}
          </text>
        ),
      ),
    [items],
  );

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Outils du tableau">
        {canWrite ? (
          <>
            {(
              [
                ["pen", "Crayon"],
                ["eraser", "Gomme"],
                ["text", "Texte"],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                aria-pressed={tool === t}
                onClick={() => setTool(t)}
                className="h-9 rounded-full px-3.5 text-sm font-semibold ring-1 ring-line-strong aria-pressed:bg-ink aria-pressed:text-white aria-pressed:ring-ink"
              >
                {label}
              </button>
            ))}
            <span className="mx-1 h-6 w-px bg-line" aria-hidden />
            {COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={`Couleur ${c.label.toLowerCase()}`}
                aria-pressed={color === c.value}
                onClick={() => setColor(c.value)}
                className="press size-9 rounded-full ring-2 ring-transparent ring-offset-2 aria-pressed:ring-ink md:size-8"
                style={{ backgroundColor: c.value }}
              />
            ))}
            {role === "teacher" ? (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm("Effacer tout le tableau ?")) return;
                  const before = items;
                  setItems([]);
                  void send({ type: "clear" }, () => setItems(before));
                }}
                className="ml-auto h-9 rounded-full px-3.5 text-sm font-semibold text-danger ring-1 ring-line-strong hover:bg-danger-soft"
              >
                Tout effacer
              </button>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-ink-2">
            {!open
              ? "Tableau en lecture seule : la salle est fermée."
              : role === "teacher"
                ? ""
                : "Le professeur écrit au tableau. Il peut te donner la main pour écrire à ton tour."}
          </p>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">{error}</p>
      ) : null}
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className={cn(
            "board-paper block aspect-[16/10] w-full rounded-[20px] bg-white ring-1 ring-line select-none",
            canWrite ? (tool === "text" ? "cursor-text touch-none" : "cursor-crosshair touch-none") : "",
          )}
          role="img"
          aria-label={`Tableau partagé, ${items.length} élément${items.length > 1 ? "s" : ""}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {rendered}
          {draft ? <path d={pathFor(draft)} stroke={color} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
        </svg>
        {textAt ? (
          <input
            autoFocus
            aria-label="Texte à écrire au tableau"
            maxLength={200}
            className="absolute z-10 h-10 w-56 max-w-[70%] rounded-lg border-2 border-brand bg-white px-2 text-base shadow-[var(--shadow-soft)]"
            style={{ left: Math.max(0, textAt.left - 4), top: Math.max(0, textAt.top - 30) }}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitText(e.currentTarget.value);
              if (e.key === "Escape") setTextAt(null);
            }}
            onBlur={(e) => submitText(e.currentTarget.value)}
          />
        ) : null}
      </div>
    </div>
  );
}
