import type { ReactNode } from "react";

/** Mise en page commune des écrans de compte : formulaire seul sur mobile, repère à droite sur grand écran. */
export function AuthShell({
  title,
  lead,
  children,
  aside,
  wide = false,
}: {
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="container-page pt-8 pb-20 md:pt-16">
      <div className={aside ? "grid gap-12 md:grid-cols-12" : ""}>
        <div className={aside ? (wide ? "md:col-span-8" : "md:col-span-6 lg:col-span-5") : wide ? "mx-auto max-w-2xl" : "mx-auto max-w-md"}>
          <h1 className="text-3xl font-semibold tracking-tight text-ink md:text-4xl">{title}</h1>
          {lead ? <div className="mt-3 text-ink-2">{lead}</div> : null}
          <div className="mt-8">{children}</div>
        </div>
        {aside ? (
          <aside className={wide ? "md:col-span-4" : "md:col-span-5 md:col-start-8"}>
            <div className="rounded-[24px] bg-surface p-6 md:sticky md:top-24 md:p-8">{aside}</div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
