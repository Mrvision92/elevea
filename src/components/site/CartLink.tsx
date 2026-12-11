import Link from "next/link";

/** Panier dans l'en-tête : visible seulement s'il contient des produits. */
export function CartLink({ count }: { count: number }) {
  if (count < 1) return null;
  const label = `Panier, ${count} produit${count > 1 ? "s" : ""}`;
  return (
    <Link href="/panier" aria-label={label} title={label} className="press relative inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink hover:bg-black/5">
      <svg aria-hidden viewBox="0 0 24 24" className="size-[22px]">
        <path d="M5.5 8h13l-1.1 11.2a1 1 0 0 1-1 .8H7.6a1 1 0 0 1-1-.8L5.5 8Z M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span className="absolute -top-0.5 -right-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[0.6875rem] leading-none font-bold text-white tnum ring-2 ring-white">
        {count}
      </span>
    </Link>
  );
}
