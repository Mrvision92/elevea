"use client";
import { useActionState, useState } from "react";
import { cancelRequestAction, leaveReviewAction, type ActionState } from "@/lib/family-actions";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/Field";

export function CancelRequestButton({ requestId, student }: { requestId: string; student: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(cancelRequestAction, undefined);
  const [confirm, setConfirm] = useState(false);
  if (state?.ok) return <p role="status" className="text-sm font-medium text-success">{state.message}</p>;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="request" value={requestId} />
      {confirm ? (
        <>
          <span className="text-sm text-ink-2">{student ? "Retirer ta demande ?" : "Retirer la demande ?"}</span>
          <Button type="submit" size="sm" variant="danger" disabled={pending}>Oui, retirer</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirm(false)}>Non</Button>
        </>
      ) : (
        <Button type="button" size="sm" variant="ghost" onClick={() => setConfirm(true)}>Retirer la demande</Button>
      )}
      {state?.error ? <p role="alert" className="w-full text-sm text-danger">{state.error}</p> : null}
    </form>
  );
}

export function ReviewForm({ requestId, teacherName, student }: { requestId: string; teacherName: string; student: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(leaveReviewAction, undefined);
  const [rating, setRating] = useState(0);
  if (state?.ok) return <p role="status" className="text-sm font-medium text-success">{state.message}</p>;
  return (
    <form action={action} className="grid gap-3 rounded-2xl bg-surface p-4">
      <input type="hidden" name="request" value={requestId} />
      <fieldset>
        <legend className="text-sm font-semibold text-ink">
          {student ? `Ton avis sur le cours avec ${teacherName}` : `Votre avis sur le cours avec ${teacherName}`}
        </legend>
        <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Note sur 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer">
              <input type="radio" name="rating" value={n} className="peer sr-only" checked={rating === n} onChange={() => setRating(n)} />
              <span
                aria-hidden
                className={`flex size-10 items-center justify-center rounded-full text-lg ring-1 ring-line-strong peer-focus-visible:ring-2 peer-focus-visible:ring-brand ${n <= rating ? "bg-brand text-white ring-brand" : "bg-white text-muted"}`}
              >
                ★
              </span>
              <span className="sr-only">{n} sur 5</span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea id={`comment-${requestId}`} name="comment" rows={3} maxLength={600} label="Commentaire" hint="facultatif, publié avec votre prénom" />
      {state?.error ? <p role="alert" className="text-sm text-danger">{state.error}</p> : null}
      <Button type="submit" size="sm" disabled={pending || rating === 0} className="justify-self-start">Publier l&apos;avis</Button>
    </form>
  );
}
