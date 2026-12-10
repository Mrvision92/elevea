"use client";
import { useActionState, useState } from "react";
import { requestSlot, type RequestState } from "./actions";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Select, TextArea } from "@/components/ui/Field";

type Option = { childId: string; label: string; subjects: { id: string; label: string; slug: string }[] };

export function RequestForm({
  courseId,
  role,
  balance,
  perCourse,
  creditsHref,
  options,
  locked,
  preferredSubjectSlug,
}: {
  courseId: string;
  role: "parent" | "student";
  balance: number;
  /** Crédits utilisés par un cours (1 crédit = 1 heure). */
  perCourse: number;
  creditsHref: string;
  options: Option[];
  locked: boolean;
  preferredSubjectSlug?: string;
}) {
  const [state, action, pending] = useActionState<RequestState, FormData>(requestSlot, undefined);
  const [childId, setChildId] = useState(options[0]!.childId);
  const current = options.find((o) => o.childId === childId) ?? options[0]!;
  const preferred = current.subjects.find((s) => s.slug === preferredSubjectSlug)?.id ?? current.subjects[0]!.id;
  const student = role === "student";

  if (balance < perCourse) {
    const left = balance > 0 ? ` (il ${student ? "te" : "vous"} en reste ${balance})` : "";
    return (
      <Notice tone="warning" title={student ? "Pas assez de crédits" : "Solde de crédits insuffisant"}>
        {student ? (
          `Un cours de ${perCourse} h utilise ${perCourse} crédits${left}. Demande à ton parent d'en acheter depuis son espace.`
        ) : (
          <span className="flex flex-col gap-3">
            Un cours de {perCourse} h utilise {perCourse} crédits{left}. Achetez des crédits puis revenez sur ce créneau.
            <ButtonLink href={creditsHref} className="self-start">Acheter des crédits</ButtonLink>
          </span>
        )}
      </Notice>
    );
  }

  return (
    <form action={action} className="grid gap-5 rounded-[var(--radius-card)] bg-surface p-5 md:p-6">
      <input type="hidden" name="course" value={courseId} />
      {options.length > 1 ? (
        <Select id="child" name="child" label="Pour quel enfant ?" value={childId} onChange={(e) => setChildId(e.target.value)}>
          {options.map((o) => (
            <option key={o.childId} value={o.childId}>{o.label}</option>
          ))}
        </Select>
      ) : (
        <div>
          <input type="hidden" name="child" value={current.childId} />
          <p className="text-sm font-semibold text-ink">{student ? "Élève" : "Pour"}</p>
          <p className="mt-1 text-ink-2">{current.label}</p>
        </div>
      )}
      {locked || current.subjects.length === 1 ? (
        <div>
          <input type="hidden" name="subject" value={current.subjects[0]!.id} />
          <p className="text-sm font-semibold text-ink">Matière</p>
          <p className="mt-1 text-ink-2">{current.subjects[0]!.label}</p>
        </div>
      ) : (
        <Select key={current.childId} id="subject" name="subject" label="Matière" defaultValue={preferred}>
          {current.subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </Select>
      )}
      <TextArea
        id="note"
        name="note"
        maxLength={300}
        rows={3}
        label={student ? "Un mot pour le prof" : "Un mot pour le professeur"}
        hint="facultatif"
        placeholder={student ? "Ex. : j'ai une interro sur les fractions mardi." : "Ex. : difficultés en fractions, interro prévue mardi."}
      />
      {state?.error ? <Notice tone="danger" role="alert">{state.error}</Notice> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-2 tnum">
          {student ? "Solde familial" : "Solde"} : <strong className="text-ink">{balance} crédit{balance > 1 ? "s" : ""}</strong> · {perCourse} seront réservés
        </p>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Envoi…" : "Envoyer la demande"}
        </Button>
      </div>
    </form>
  );
}
