/**
 * Adresse e-mail affichée telle quelle, mais sans motif « nom@domaine » d'un seul
 * tenant dans le HTML : les proxys qui masquent les adresses (Cloudflare, par
 * exemple) ne réécrivent alors pas la page, ce qui casserait l'hydratation React.
 * Le texte copié reste l'adresse exacte.
 */
export function Email({ value }: { value: string | null | undefined }) {
  if (!value) return null;
  const at = value.indexOf("@");
  if (at < 0) return <>{value}</>;
  return (
    <>
      {value.slice(0, at)}
      <span>@</span>
      {value.slice(at + 1)}
    </>
  );
}
