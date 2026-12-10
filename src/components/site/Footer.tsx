import Link from "next/link";
import { brand } from "@/config/brand";
import { m } from "@/i18n";
import { Wordmark } from "./Wordmark";

export function Footer() {
  return (
    <footer className="mt-24 bg-canvas">
      <div className="container-page grid gap-10 py-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <Wordmark />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">{brand.description}</p>
        </div>
        <nav aria-label="Pied de page" className="grid grid-cols-2 gap-8 text-sm md:col-span-7 md:grid-cols-3">
          <div className="space-y-2.5">
            <p className="font-semibold text-ink">Familles</p>
            <Link className="block text-ink-2 hover:text-ink" href="/professeurs">{m.nav.search}</Link>
            <Link className="block text-ink-2 hover:text-ink" href="/#credits">{m.nav.credits}</Link>
            <Link className="block text-ink-2 hover:text-ink" href="/boutique">Guides et vidéos</Link>
            <Link className="block text-ink-2 hover:text-ink" href="/carte-cadeau">Cartes cadeaux</Link>
            <Link className="block text-ink-2 hover:text-ink" href="/orientation">Demander conseil</Link>
          </div>
          <div className="space-y-2.5">
            <p className="font-semibold text-ink">Professeurs</p>
            <Link className="block text-ink-2 hover:text-ink" href="/devenir-professeur">{m.nav.becomeTeacher}</Link>
            <Link className="block text-ink-2 hover:text-ink" href="/connexion">Espace professeur</Link>
          </div>
          <div className="space-y-2.5">
            <p className="font-semibold text-ink">{brand.name}</p>
            <Link className="block text-ink-2 hover:text-ink" href="/contact">Contact</Link>
            <Link className="block text-ink-2 hover:text-ink" href="/confidentialite">Confidentialité</Link>
            <Link className="block text-ink-2 hover:text-ink" href="/conditions">Conditions</Link>
          </div>
        </nav>
      </div>
      <div className="container-page border-t border-black/[0.06] py-6 text-xs text-muted">
        © {new Date().getFullYear()} {brand.name} · Bruxelles et Wallonie
      </div>
    </footer>
  );
}
