# Elevea

Soutien scolaire en ligne pour la Belgique (FR / NL), de la 1re primaire à la 6e secondaire.
Un cours dure 120 minutes, rassemble exactement 4 élèves et se donne sur Microsoft Teams.

## Fonctionnement

- **Crédits.** 1 crédit = 1 heure de cours ; un cours dure 120 min et utilise donc 2 crédits (le nombre est figé sur chaque demande). Trois packs : 2 crédits à 15 € l'heure (30 €, 1 cours), 10 crédits à 13,50 € (135 €, 5 cours), 20 crédits à 12 € (240 €, 10 cours). Les prix vivent dans `app_settings.credit_packs` et le serveur refuse toute autre quantité. Le parent paie par Visa/Mastercard, Bancontact ou PayPal via Stripe Checkout.
- **Famille.** Le parent crée le compte famille, ajoute ses enfants et achète les crédits. Chaque enfant peut recevoir son propre accès élève, créé avec un lien d'invitation valable 7 jours. Les enfants réservent sur le solde familial.
- **Demande.** L'élève (ou le parent) cherche un prof par matière, année, région et jour, puis choisit un créneau. La demande **réserve** 2 crédits (un cours de 2 h).
- **Validation.** Le prof accepte les demandes une à une. À la **4e acceptation**, le cours est validé et 2 crédits par élève sont **débités**. Les demandes restantes sont libérées. Les familles sont prévenues dans leur espace (en temps réel) et par e-mail.
- **Annulation.** Un refus, un retrait ou un groupe incomplet 24 h avant le cours rend les crédits disponibles.
- **Cours.** Le prof colle le lien de sa réunion Teams. Le lien n'est montré qu'aux 4 élèves confirmés, à partir de 15 min avant le début. La salle de cours ajoute :
  - un tableau partagé en temps réel (le prof peut donner la main à un élève) ;
  - les PDF du cours ;
  - la liste des présents ;
  - un bouton de signalement.
- **Professeurs.** Pour s'inscrire, un prof fournit une certification (fichier PDF/JPEG/PNG) et décrit son expérience. L'équipe vérifie la pièce avant de publier la fiche. Chaque prof gère ses disponibilités, qui sont publiées en temps réel. Les avis sont réservés aux familles dont l'enfant a suivi un cours validé avec ce prof.
- **Administration.**
  - vérification des professeurs ;
  - suivi des cours ;
  - paiements et remboursements ;
  - modération des avis ;
  - signalements et demandes de conseil ;
  - file des e-mails ;
  - journal d'audit.
- **Cadeaux.** Cartes cadeaux de 6, 12 ou 18 crédits (code à offrir), parrainage (1 crédit au parrain quand la famille parrainée achète un pack d'au moins 10 crédits) et 1 crédit offert à chaque enfant le jour de son anniversaire.
- **Boutique.** Guides PDF (4,99 €) et vidéos (7,99 €), payés une fois par le parent. Ils apparaissent dans l'espace du parent et de chaque enfant (lien temporaire signé, fichiers privés). L'administration ajoute les produits, leur fichier et leur couverture.
- **Web app.** Sur iPhone : Safari → Partager → « Sur l'écran d'accueil ». Elevea s'ouvre alors en plein écran, avec un bouton retour et une page hors ligne.

## Matières

| Primaire FR | Primaire NL | Secondaire FR | Secondaire NL |
| --- | --- | --- | --- |
| Français, mathématiques, géométrie, calcul mental et écrit | Spelling, taal, begrijpend lezen, wiskunde | Maths, français, néerlandais, anglais, histoire, géographie, sciences, physique, chimie, biologie | Wiskunde, Frans, Nederlands, aardrijkskunde, geschiedenis, natuurwetenschappen, chemie, biologie, fysica |

## Pile technique

- **Application :** Next.js 16 (App Router, `src/proxy.ts`, server actions) avec Tailwind CSS 4.
- **Supabase :**
  - Postgres, avec RLS sur toutes les tables ;
  - les règles métier sont des fonctions SQL transactionnelles ;
  - Auth ;
  - Storage (portraits publics ; PDF de cours et justificatifs privés) ;
  - Realtime (notifications, disponibilités, tableau partagé).
- **Paiement :** Stripe Checkout, avec webhook signé et idempotent. Le retour de paiement est réconcilié côté serveur.
- **E-mails :** file d'envoi en base, livrée par SMTP (Mailpit en local).

## Installation locale

Prérequis : Node 22, Docker et la [CLI Supabase](https://supabase.com/docs/guides/cli).

```bash
npm run setup      # dépendances, supabase start, .env.local, base + données de démo
npm run dev        # http://localhost:3000
```

| Adresse | Contenu |
| --- | --- |
| http://localhost:3000/demo | Comptes de démonstration (connexion en un clic) |
| http://127.0.0.1:54324 | Mailpit : tous les e-mails envoyés en local |
| http://127.0.0.1:54323 | Supabase Studio |

Pour repartir d'une base propre : `npm run db:reset`. Les dates de démo sont recalculées, et un cours est « en direct » au moment du seed.

En local, la tâche planifiée tourne chaque minute (`src/instrumentation.ts`). Elle gère les échéances des groupes, les cours terminés et l'envoi des e-mails. On peut aussi la lancer une fois avec `npm run cron`.

### Aperçu sur iPhone (lien temporaire)

```bash
npm run apercu
```

Le script ouvre deux tunnels Cloudflare rapides vers ce Mac (le site et la base Supabase locale) et compile la version de production avec ces adresses. Il affiche ensuite un lien `https://….trycloudflare.com` à ouvrir dans Safari ; « Partager → Sur l'écran d'accueil » installe la web app. Il faut `cloudflared` (`brew install cloudflared`).

- Données de démonstration uniquement : tant que l'aperçu tourne, la base locale est joignable par internet.
- Le lien change à chaque lancement et s'arrête avec Ctrl+C (ou quand le Mac se met en veille).
- Le mode démo n'accepte une version de production que sur une adresse locale, `*.trycloudflare.com` ou l'instance de démonstration déclarée (ci-dessous).

### Démonstration en ligne permanente

Adresse : **https://elevea-demo-be.vercel.app** (fonctionne Mac éteint). Hébergement gratuit : site sur Vercel (fonctions à Paris, `cdg1`), base sur un projet Supabase séparé `elevea-demo` (Paris, `eu-west-3`).

- C'est une **instance de démonstration**, distincte du futur vrai site : comptes et données fictifs, bandeau « Données fictives », pages non indexées (`noindex`), paiements simulés, aucun e-mail envoyé.
- Elle repose sur `DEMO_MODE=true` **et** `DEMO_PUBLIC_INSTANCE=true` dans les variables Vercel. Ces deux variables ne doivent jamais être posées sur le vrai site.
- Mettre à jour la démo avec le code de cette machine : `npm run demo:en-ligne` (migrations puis publication). Clés et mot de passe de la base dans `.env.demo.local`, jamais commité.
- Limites des plans gratuits : la base Supabase se met en pause après 7 jours sans visite (la relancer depuis le tableau de bord Supabase) ; la tâche planifiée Vercel ne tourne qu'une fois par jour ; le plan Vercel gratuit est réservé à un usage non commercial.
- Tout visiteur peut se connecter aux comptes de démo et modifier les données fictives.

## Comptes de démonstration (bases de démonstration uniquement)

| Rôle | E-mail | Mot de passe |
| --- | --- | --- |
| Parent (20 crédits achetés, 2 enfants) | famille.martin@elevea.test | Demo-Parent-2026 |
| Parent sans crédit | famille.lambert@elevea.test | Demo-Parent-2026 |
| Élève (Léa, 2e secondaire) | lea@elevea.test | Demo-Eleve-2026 |
| Professeure (Claire D.) | claire@elevea.test | Demo-Prof-2026 |
| Candidature à vérifier | thomas@elevea.test | Demo-Prof-2026 |
| Administration | admin@elevea.test | Demo-Admin-2026 |

Invitation élève de Hugo : `/eleve/invitation/demo-invitation-hugo-martin-2026`.

Le mode démo (`DEMO_MODE=true`) est **refusé automatiquement** sur une instance de production publique, et le seed refuse de tourner hors d'un Supabase local ou du projet hébergé de la démonstration déclarée (`DEMO_PUBLIC_INSTANCE=true`). Les pages de démo répondent 404 hors mode démo.

## Paiements Stripe (mode test)

Sans clé Stripe, le site utilise un paiement **simulé**. Pour tester Stripe :

1. Dans le Dashboard Stripe (mode test), activez les moyens de paiement Cartes, Bancontact et PayPal.
2. Dans `.env.local`, renseignez `STRIPE_SECRET_KEY=sk_test_...`.
3. Lancez l'écoute des webhooks et copiez le secret `whsec_...` affiché dans `STRIPE_WEBHOOK_SECRET` :
   ```bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
4. Redémarrez `npm run dev`.

Le webhook traite les événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` et `refund.*`.

## Tests

```bash
npm run typecheck
npm run lint
npm test           # intégration : règles de crédits, groupe de 4, concurrence, RLS, accès Teams
npm run test:e2e   # navigateur : pages publiques (390/768/1440 px), accès refusés, parcours parent complet
npm run build
```

Les tests créent leurs propres comptes (`…@integration.test`) dans le Supabase local et les retirent de la vitrine à la fin.

## Avant une mise en ligne (à faire par l'éditeur)

- Créez un projet Supabase hébergé. Appliquez `supabase/migrations` (`supabase db push`), **sans** le seed de démo, et laissez `DEMO_MODE` vide.
- Utilisez des clés Stripe live, avec un webhook pointant vers `https://<domaine>/api/stripe/webhook`.
- Configurez un SMTP de production (domaine expéditeur vérifié : SPF, DKIM, DMARC).
- Configurez un planificateur externe qui appelle `GET /api/cron` chaque minute, avec l'en-tête `Authorization: Bearer $CRON_SECRET`.
- Complétez les mentions légales : identité de l'éditeur, numéro BCE, adresse, médiation (`/conditions`, `/confidentialite`, `/contact`).
- Créez un premier compte administrateur : `app_metadata.role = "admin"`, depuis le Studio Supabase.

### Relancer le cours en direct de la démo

Le cours « en direct » des données de démo dure 2 h à partir du seed. Pour le relancer sans réinitialiser la base :

```bash
npm run demo:live
```

