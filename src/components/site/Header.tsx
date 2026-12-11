import Link from "next/link";
import { m } from "@/i18n";
import { getCurrentUser, homeForRole } from "@/lib/auth";
import { Wordmark } from "./Wordmark";
import { MobileMenu } from "./MobileMenu";
import { AppBack } from "./AppBack";
import { CartLink } from "./CartLink";
import { canShop, readCart } from "@/lib/cart";
import { brand } from "@/config/brand";
import { NotificationBell } from "@/components/space/NotificationBell";
import { getUnreadCount } from "@/lib/notifications";

export async function Header() {
  const user = await getCurrentUser();
  const items = [
    { href: "/professeurs", label: m.nav.search },
    { href: "/#credits", label: m.nav.credits },
    { href: "/boutique", label: "Boutique" },
    { href: "/devenir-professeur", label: m.nav.becomeTeacher },
  ];
  const account = user
    ? { href: homeForRole[user.role], label: m.nav.mySpace }
    : { href: "/connexion", label: m.nav.signIn };
  const unread = user ? await getUnreadCount(user.id) : 0;
  const bell = user ? <NotificationBell userId={user.id} initialUnread={unread} /> : null;
  const cart = canShop(user) ? <CartLink count={(await readCart()).length} /> : null;

  return (
    <header className="glass sticky top-0 z-40 border-b border-black/[0.06]">
      <div className="container-page relative flex h-15 items-center justify-between gap-3 md:h-16 md:gap-6">
        <div className="flex min-w-0 items-center gap-1">
          <AppBack />
          <Link href="/" className="-m-1 shrink-0 rounded-lg p-1 whitespace-nowrap" aria-label={`${brand.name}, accueil`}>
            <Wordmark />
          </Link>
        </div>
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
          {items.map((it) => (
            <Link key={it.href} href={it.href} className="rounded-full px-3.5 py-2 text-[0.9375rem] font-medium text-ink-2 transition-colors hover:bg-black/5 hover:text-ink">
              {it.label}
            </Link>
          ))}
          {cart}
          {bell}
          <Link
            href={account.href}
            className="press ml-1 rounded-full bg-ink px-4 py-2 text-[0.9375rem] font-semibold text-white transition-colors hover:bg-black"
          >
            {account.label}
          </Link>
        </nav>
        <div className="flex items-center gap-1 md:hidden">
          {cart}
          {bell}
          <Link href={account.href} className="rounded-full px-3 py-2 text-sm font-semibold whitespace-nowrap text-ink">
            {account.label}
          </Link>
          <MobileMenu items={items} account={account} labels={{ menu: m.nav.menu, close: m.nav.close }} />
        </div>
      </div>
    </header>
  );
}
