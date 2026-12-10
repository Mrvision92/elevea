import type { PublicReview } from "@/lib/catalog";
import { m } from "@/i18n";

const monthYear = new Intl.DateTimeFormat("fr-BE", { month: "long", year: "numeric", timeZone: "Europe/Brussels" });

export function Reviews({ reviews }: { reviews: PublicReview[] }) {
  if (!reviews.length) {
    return <p className="rounded-[22px] bg-canvas p-5 text-[0.9375rem] text-ink-2">{m.teacher.noReviews}</p>;
  }
  const avg = reviews.reduce((a, r) => a + r.rating, 0) / reviews.length;
  return (
    <div>
      <p className="text-sm text-muted">
        <span className="font-semibold text-ink tnum">{avg.toLocaleString("fr-BE", { maximumFractionDigits: 1 })} / 5</span> · {reviews.length} avis · {m.teacher.reviewsLead}
      </p>
      <ul className="mt-4 space-y-3">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-[22px] bg-canvas p-5">
            <p className="flex items-center gap-1" aria-label={`Note : ${r.rating} sur 5`}>
              {Array.from({ length: 5 }).map((_, i) => (
                <span key={i} aria-hidden className={`h-2.5 w-3.5 rounded-[50%] ${i < r.rating ? "bg-[linear-gradient(135deg,#5a1ecb,#9756f6)]" : "bg-line-strong/60"}`} />
              ))}
            </p>
            <blockquote className="mt-3 text-[0.9375rem] leading-relaxed text-ink">{r.comment}</blockquote>
            <p className="mt-3 text-sm text-muted">
              {r.authorLabel} · {monthYear.format(new Date(r.createdAt))}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
