import { cn } from "@/lib/cn";

/** Bloc gris qui respire doucement pendant le chargement (immobile si l'appareil demande moins d'animations). */
export function Bone({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-xl bg-black/[0.055] motion-safe:animate-pulse", className)} />;
}

function Status() {
  return (
    <p role="status" className="sr-only">
      Chargement…
    </p>
  );
}

/** Squelette d'une page d'espace (parent, élève, professeur, administration). */
export function SpaceSkeleton() {
  return (
    <div>
      <Status />
      <Bone className="h-9 w-56 md:h-10 md:w-72" />
      <Bone className="mt-4 h-4 w-full max-w-md" />
      <Bone className="mt-2 h-4 w-2/3 max-w-sm" />
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Bone className="h-44 rounded-[var(--radius-card)] md:col-span-1" />
        <Bone className="h-44 rounded-[var(--radius-card)] md:col-span-2" />
      </div>
      <Bone className="mt-4 h-56 rounded-[var(--radius-card)]" />
    </div>
  );
}

/** Squelette de la recherche de professeurs. */
export function SearchSkeleton() {
  return (
    <div className="container-page pt-8 pb-20 md:pt-12">
      <Status />
      <Bone className="h-10 w-72 md:h-14 md:w-[28rem]" />
      <Bone className="mt-4 h-4 w-full max-w-lg" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[320px_1fr]">
        <Bone className="h-72 rounded-[var(--radius-card)]" />
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Bone key={i} className="h-64 rounded-[var(--radius-card)]" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Squelette d'une fiche professeur ou d'un créneau. */
export function ProfileSkeleton() {
  return (
    <div className="container-page pt-8 pb-20 md:pt-12">
      <Status />
      <Bone className="h-4 w-40" />
      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex items-center gap-5">
            <Bone className="size-24 rounded-[28px] md:size-32" />
            <div className="flex-1">
              <Bone className="h-10 w-48" />
              <Bone className="mt-3 h-4 w-full max-w-sm" />
            </div>
          </div>
          <div className="mt-8 grid grid-cols-3 gap-3">
            <Bone className="h-20" />
            <Bone className="h-20" />
            <Bone className="h-20" />
          </div>
          <Bone className="mt-8 h-64 rounded-[var(--radius-card)]" />
        </div>
        <Bone className="h-[28rem] rounded-[var(--radius-card)] lg:col-span-5" />
      </div>
    </div>
  );
}
