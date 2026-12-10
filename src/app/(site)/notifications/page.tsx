import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { PageHeader, EmptyState } from "@/components/space/PageHeader";
import { Button } from "@/components/ui/Button";
import { markAllRead } from "./actions";

export const metadata: Metadata = { title: "Notifications", robots: { index: false } };

export default async function NotificationsPage() {
  const user = await requireUser(undefined, "/notifications");
  const db = await createClient();
  const { data } = await db
    .from("notifications")
    .select("id, kind, title, body, link_path, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(80);
  const items = data ?? [];
  const unread = items.filter((n) => !n.read_at).length;
  return (
    <div className="container-page max-w-3xl pt-10 pb-20">
      <PageHeader
        title="Notifications"
        lead={unread ? `${unread} non lue${unread > 1 ? "s" : ""}` : "Tout est lu."}
        actions={
          unread ? (
            <form action={markAllRead}>
              <Button type="submit" variant="secondary" size="sm">Tout marquer comme lu</Button>
            </form>
          ) : null
        }
      />
      <div className="mt-8">
        {items.length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-card)] bg-white ring-1 ring-line">
            {items.map((n) => {
              const inner = (
                <>
                  <span className="flex items-start justify-between gap-4">
                    <span className="font-semibold text-ink">
                      {!n.read_at ? <span aria-hidden className="mr-2 inline-block size-2 rounded-full bg-brand align-middle" /> : null}
                      {n.title}
                      {!n.read_at ? <span className="sr-only"> (non lue)</span> : null}
                    </span>
                    <span className="shrink-0 text-xs text-muted tnum">{formatDateTime(n.created_at)}</span>
                  </span>
                  <span className="mt-1 block text-sm text-ink-2">{n.body}</span>
                </>
              );
              return (
                <li key={n.id}>
                  {n.link_path ? (
                    <Link href={n.link_path} className="block px-5 py-4 hover:bg-surface">{inner}</Link>
                  ) : (
                    <div className="px-5 py-4">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="Aucune notification">Les validations de cours, réponses des professeurs et paiements apparaîtront ici.</EmptyState>
        )}
      </div>
    </div>
  );
}
