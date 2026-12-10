"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { TabIcon, type TabIconName } from "./TabIcon";

export type SpaceNavItem = {
  href: string;
  label: string;
  /** Libellé court de la barre d'onglets mobile (sinon `label`). */
  short?: string;
  icon?: TabIconName;
  count?: number;
  exact?: boolean;
  /** false : absent de la barre d'onglets mobile (5 onglets au plus), accessible autrement. */
  tabBar?: boolean;
};

/**
 * Navigation d'un espace.
 * - Ordinateur : onglets en haut de page.
 * - Mobile : barre d'onglets fixée en bas, à portée du pouce, si chaque onglet a une icône
 *   (espaces parent, élève, professeur). Sinon, onglets défilants en haut (administration).
 */
export function SpaceNav({ items, label }: { items: SpaceNavItem[]; label: string }) {
  const path = usePathname();
  const listRef = useRef<HTMLUListElement>(null);
  const barItems = items.filter((it) => it.tabBar !== false);
  const tabBar = barItems.length <= 5 && barItems.every((it) => it.icon);
  const isActive = (it: SpaceNavItem) => (it.exact ? path === it.href : path === it.href || path.startsWith(`${it.href}/`));

  // Onglets défilants : l'onglet actif reste visible.
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);

  return (
    <>
      <nav aria-label={label} className={cn("border-b border-line bg-white", tabBar && "max-md:hidden")}>
        <div className="container-page">
          <ul
            ref={listRef}
            className="-mx-1 flex gap-1 overflow-x-auto py-2 [scrollbar-width:none] max-md:[mask-image:linear-gradient(90deg,#000_88%,transparent)]"
          >
            {items.map((it) => {
              const active = isActive(it);
              return (
                <li key={it.href} className="shrink-0">
                  <Link
                    href={it.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
                      active ? "bg-ink text-white" : "text-ink-2 hover:bg-surface hover:text-ink",
                    )}
                  >
                    {it.label}
                    {it.count ? (
                      <span className={cn("rounded-full px-1.5 text-xs tnum", active ? "bg-white/20" : "bg-brand text-white")}>{it.count}</span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {tabBar ? (
        <nav aria-label={label} className="tabbar fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.08] bg-white/[0.96] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:hidden">
          <ul className="mx-auto flex max-w-md">
            {barItems.map((it) => {
              const active = isActive(it);
              return (
                <li key={it.href} className="min-w-0 flex-1">
                  <Link
                    href={it.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "press flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors",
                      active ? "text-brand" : "text-ink-2",
                    )}
                  >
                    <span className="relative">
                      <TabIcon name={it.icon!} className={cn("size-6 transition-transform duration-300 ease-[var(--ease-spring)]", active && "scale-110")} />
                      {it.count ? (
                        <span className="absolute -top-1.5 left-4 min-w-[1.125rem] rounded-full bg-brand px-1 text-center text-[0.75rem] leading-[1.125rem] font-bold text-white tnum ring-2 ring-white">
                          {it.count}
                        </span>
                      ) : null}
                    </span>
                    <span className="max-w-full truncate px-1">{it.short ?? it.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </>
  );
}
