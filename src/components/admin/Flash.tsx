import { Notice } from "@/components/ui/Notice";
import { adminErrors, adminOk } from "./labels";

/** Message de retour après une action (paramètres ?ok= ou ?erreur=). */
export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const ok = typeof sp.ok === "string" ? sp.ok : null;
  const err = typeof sp.erreur === "string" ? sp.erreur : null;
  if (err) {
    return (
      <Notice tone="danger" role="alert" className="mb-6">
        {adminErrors[err] ?? adminErrors.error}
      </Notice>
    );
  }
  if (ok) {
    return (
      <Notice tone="success" role="status" className="mb-6">
        {adminOk[ok] ?? "Action enregistrée."}
      </Notice>
    );
  }
  return null;
}
