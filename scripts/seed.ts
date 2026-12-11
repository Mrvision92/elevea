/**
 * Données de démonstration — strictement locales.
 * Toutes les dates sont calculées à partir du moment de l'initialisation, et
 * chaque cours passe par les vraies fonctions métier (demande, acceptation,
 * validation à 4 élèves, débit des crédits).
 *
 *   npm run db:reset      (supabase db reset + ce script)
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CEB_GUIDE, FRACTIONS_GUIDE, guidePdf } from "./demo-guides";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";
import { DEMO_GIFT_CODE, DEMO_INVITATION_TOKEN, DEMO_PASSWORDS, DEMO_REFERRAL_CODE } from "../src/config/demo";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.SUPABASE_SECRET_KEY ?? "";

if (process.env.DEMO_MODE !== "true") {
  console.error("Refus : DEMO_MODE doit valoir true pour créer des données de démonstration.");
  process.exit(1);
}
// Supabase local, ou le projet hébergé de l'instance de démonstration publique
// (DEMO_PUBLIC_INSTANCE=true, voir src/lib/env.ts). Jamais la base du vrai site.
const hostedDemo = process.env.DEMO_PUBLIC_INSTANCE === "true" && /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url);
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url) && !hostedDemo) {
  console.error(`Refus : le seed ne s'exécute que sur un Supabase local ou sur l'instance de démonstration déclarée (reçu : ${url}).`);
  process.exit(1);
}

const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const now = new Date();
const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString();

function must<R extends { data: unknown; error: unknown }>(res: R, label: string): NonNullable<R["data"]> {
  if (res.error) {
    console.error(`Erreur (${label}) :`, res.error);
    process.exit(1);
  }
  return res.data as NonNullable<R["data"]>;
}

function ok(res: { data: unknown; error: unknown }, label: string) {
  const data = must(res, label) as { ok?: boolean; error?: string; outcome?: string };
  if (data && typeof data === "object" && (data.ok === false || data.outcome === "not_found")) {
    console.error(`Échec (${label}) :`, data);
    process.exit(1);
  }
  return data;
}

async function createUser(email: string, password: string, meta: Record<string, string>, appMeta: Record<string, string> = {}) {
  const res = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: meta,
    app_metadata: appMeta,
  });
  if (res.error) throw new Error(`${email}: ${res.error.message}`);
  return res.data.user.id;
}

async function main() {
  const { count } = await db.from("profiles").select("*", { count: "exact", head: true });
  if ((count ?? 0) > 0) {
    console.error("La base contient déjà des comptes. Lancez `npm run db:reset` pour repartir de zéro.");
    process.exit(1);
  }

  const L = Object.fromEntries(must(await db.from("levels").select("id, slug"), "levels").map((l) => [l.slug, l.id]));
  const S = Object.fromEntries(must(await db.from("subjects").select("id, slug"), "subjects").map((s) => [s.slug, s.id]));
  const R = Object.fromEntries(must(await db.from("regions").select("id, slug"), "regions").map((r) => [r.slug, r.id]));

  // ---------------------------------------------------------------- comptes
  const admin = await createUser("admin@elevea.test", DEMO_PASSWORDS.admin, { first_name: "Alex", last_name: "Opérations" }, { role: "admin" });

  const teacher = (first: string, last: string, email: string) =>
    createUser(email, DEMO_PASSWORDS.teacher, { first_name: first, last_name: last, role: "teacher" });
  const claire = await teacher("Claire", "Dumont", "claire@elevea.test");
  const samir = await teacher("Samir", "Benali", "samir@elevea.test");
  const ines = await teacher("Inès", "Vermeulen", "ines@elevea.test");
  const pieter = await teacher("Pieter", "Claes", "pieter@elevea.test");
  const thomas = await teacher("Thomas", "Lejeune", "thomas@elevea.test");

  const parent = (first: string, last: string, email: string) =>
    createUser(email, DEMO_PASSWORDS.parent, { first_name: first, last_name: last });
  const martin = await parent("Sophie", "Martin", "famille.martin@elevea.test");
  const dubois = await parent("Karim", "Dubois", "famille.dubois@elevea.test");
  const peeters = await parent("Anne", "Peeters", "famille.peeters@elevea.test");
  const janssens = await parent("Marc", "Janssens", "famille.janssens@elevea.test");
  const lambert = await parent("Julie", "Lambert", "famille.lambert@elevea.test");
  const desmet = await parent("Wouter", "De Smet", "familie.desmet@elevea.test");

  // Parrainage : Sophie Martin a parrainé les Dubois (pack de 10 → 1 crédit offert) et les Lambert (pack de 2 → en attente).
  must(await db.from("profiles").update({ referral_code: DEMO_REFERRAL_CODE }).eq("id", martin), "code de parrainage");
  must(
    await db.from("referrals").insert([
      { referred_id: dubois, referrer_id: martin, created_at: iso(now.getTime() - 19 * DAY) },
      { referred_id: lambert, referrer_id: martin, created_at: iso(now.getTime() - 4 * DAY) },
    ]),
    "parrainages",
  );

  // ------------------------------------------------------- profils de profs
  type TeacherSeed = {
    id: string;
    slug: string;
    display_name: string;
    headline: string;
    bio: string;
    approach: string;
    method_example: { expr: string; note: string }[];
    subject_ids: string[];
    level_ids: string[];
    region_id: string;
    city: string;
    experience_years: number;
    experience: string;
    certification_title: string;
    certification_issuer: string;
    certification_year: number;
    windows: { weekday: number; start: string; end: string }[];
  };
  const teachers: TeacherSeed[] = [
    {
      id: claire,
      slug: "claire-dumont",
      display_name: "Claire D.",
      headline: "Mathématiques en secondaire, spécialiste des débuts d'algèbre",
      bio: "J'enseigne les mathématiques depuis neuf ans, dont six dans une école secondaire de Namur. J'aime le moment où un élève comprend pourquoi la règle fonctionne, pas seulement comment l'appliquer. En groupe de quatre, chacun passe au tableau à son tour.",
      approach: "Je pars toujours d'une erreur fréquente, on la décortique ensemble, puis chacun refait un exercice proche seul avant qu'on le corrige à voix haute.",
      method_example: [
        { expr: "3x − 5 = 10", note: "On repère ce qui « entoure » x : le × 3 et le − 5." },
        { expr: "3x = 15", note: "On commence par le plus éloigné : + 5 des deux côtés." },
        { expr: "x = 5", note: "Puis ÷ 3. On vérifie : 3 × 5 − 5 = 10." },
      ],
      subject_ids: [S["fr-s-mathematiques"]],
      level_ids: [L["1s"], L["2s"], L["3s"]],
      region_id: R.namur,
      city: "Namur",
      experience_years: 9,
      experience: "Professeure de mathématiques depuis 2017 : trois ans en 1er degré dans un athénée de Charleroi, puis six ans en 1er et 2e degré à Namur. Responsable de l'école de devoirs de l'établissement depuis 2021.",
      certification_title: "Agrégation de l'enseignement secondaire supérieur (AESS) en mathématiques",
      certification_issuer: "UCLouvain",
      certification_year: 2016,
      windows: [
        { weekday: 2, start: "16:00", end: "20:00" },
        { weekday: 3, start: "14:00", end: "18:00" },
        { weekday: 6, start: "09:00", end: "13:00" },
      ],
    },
    {
      id: samir,
      slug: "samir-benali",
      display_name: "Samir B.",
      headline: "Physique et chimie du 2e et 3e degré, préparation aux examens",
      bio: "Ingénieur civil de formation, j'enseigne les sciences depuis six ans à Bruxelles. Je prépare surtout aux interros et aux examens de juin : méthode, rythme et beaucoup d'exercices types.",
      approach: "Chaque cours commence par un schéma à main levée : on comprend la situation avant de toucher aux formules.",
      method_example: [
        { expr: "v = d / t", note: "On écrit d'abord ce qu'on connaît : d = 120 m, t = 8 s." },
        { expr: "v = 120 / 8", note: "On vérifie les unités avant de calculer." },
        { expr: "v = 15 m/s", note: "On se demande si l'ordre de grandeur est raisonnable." },
      ],
      subject_ids: [S["fr-s-physique"], S["fr-s-chimie"]],
      level_ids: [L["3s"], L["4s"], L["5s"], L["6s"]],
      region_id: R.bruxelles,
      city: "Bruxelles",
      experience_years: 6,
      experience: "Professeur de physique et de chimie dans une école secondaire d'Ixelles depuis 2020. Auparavant, deux ans d'encadrement de travaux pratiques à l'université.",
      certification_title: "Certificat d'aptitude pédagogique approprié à l'enseignement supérieur (CAPAES)",
      certification_issuer: "Université libre de Bruxelles",
      certification_year: 2019,
      windows: [
        { weekday: 1, start: "17:00", end: "21:00" },
        { weekday: 4, start: "17:00", end: "21:00" },
        { weekday: 6, start: "14:00", end: "18:00" },
      ],
    },
    {
      id: ines,
      slug: "ines-vermeulen",
      display_name: "Inès V.",
      headline: "Institutrice primaire : français, calcul et géométrie",
      bio: "Institutrice depuis douze ans à Liège, j'accompagne les enfants de la 3e à la 6e primaire. Mon terrain favori : la lecture qui coince et les tables qu'on croit ne jamais retenir.",
      approach: "Peu de théorie, beaucoup de petits défis : chaque enfant explique sa façon de faire aux trois autres.",
      method_example: [
        { expr: "48 + 27", note: "On décompose : 48 + 20 = 68." },
        { expr: "68 + 7", note: "Puis on complète la dizaine : 68 + 2 = 70, et encore + 5." },
        { expr: "= 75", note: "On vérifie à l'envers : 75 − 27 = 48." },
      ],
      subject_ids: [S["fr-p-francais"], S["fr-p-mathematiques"], S["fr-p-geometrie"], S["fr-p-calcul"]],
      level_ids: [L["3p"], L["4p"], L["5p"], L["6p"]],
      region_id: R.liege,
      city: "Liège",
      experience_years: 12,
      experience: "Institutrice primaire depuis 2014 dans deux écoles liégeoises, titulaire de 4e puis de 6e primaire. Formatrice en remédiation en calcul mental pour une école de devoirs.",
      certification_title: "Bachelier instituteur primaire",
      certification_issuer: "Haute École de la Province de Liège",
      certification_year: 2013,
      windows: [
        { weekday: 3, start: "13:00", end: "17:00" },
        { weekday: 6, start: "09:00", end: "11:00" },
      ],
    },
    {
      id: pieter,
      slug: "pieter-claes",
      display_name: "Pieter C.",
      headline: "Wiskunde en fysica voor de eerste en tweede graad",
      bio: "Leraar wiskunde in Antwerpen sinds 2018. Ik help leerlingen van het eerste tot het vierde middelbaar om rustig en stap voor stap te werken.",
      approach: "Eerst samen één oefening hardop oplossen, daarna lost elke leerling een gelijkaardige oefening op en legt ze uit aan de groep.",
      method_example: [
        { expr: "2(x + 4) = 18", note: "We delen eerst beide leden door 2." },
        { expr: "x + 4 = 9", note: "Dan trekken we 4 af." },
        { expr: "x = 5", note: "Controle: 2 × (5 + 4) = 18." },
      ],
      subject_ids: [S["nl-s-wiskunde"], S["nl-s-fysica"], S["nl-s-natuurwetenschappen"]],
      level_ids: [L["1s"], L["2s"], L["3s"], L["4s"]],
      region_id: R.anvers,
      city: "Antwerpen",
      experience_years: 8,
      experience: "Leraar wiskunde en fysica in een secundaire school in Antwerpen sinds 2018, coördinator huiswerkbegeleiding sinds 2022.",
      certification_title: "Educatieve master in de wetenschappen en technologie",
      certification_issuer: "Universiteit Antwerpen",
      certification_year: 2018,
      windows: [
        { weekday: 2, start: "17:00", end: "19:00" },
        { weekday: 6, start: "10:00", end: "14:00" },
      ],
    },
  ];

  const pdfCert = (name: string) =>
    makeDemoPdf("Document de demonstration", [`Certification de ${name}`, "Ce fichier remplace la piece justificative reelle."]);

  for (const t of teachers) {
    const { id, windows, ...profile } = t;
    must(await db.from("teacher_profiles").update(profile).eq("user_id", id), `profil ${t.slug}`);
    const path = `${id}/certification-demo.pdf`;
    must(await db.storage.from("justificatifs").upload(path, pdfCert(t.display_name), { contentType: "application/pdf", upsert: true }), "upload certification");
    const doc = must(
      await db.from("teacher_documents").insert({ teacher_id: id, kind: "certification", label: t.certification_title, storage_path: path, mime: "application/pdf" }).select("id").single(),
      "document",
    );
    ok(await db.rpc("submit_teacher_application", { p_teacher: id }), `candidature ${t.slug}`);
    ok(await db.rpc("verify_teacher_document", { p_document: doc.id, p_actor: admin, p_status: "verified", p_valid_until: null as unknown as string, p_note: "" }), "vérification");
    ok(await db.rpc("review_teacher", { p_teacher: id, p_actor: admin, p_decision: "approve", p_note: "" }), `validation ${t.slug}`);
    ok(await db.rpc("set_teacher_availability", { p_teacher: id, p_windows: windows }), `disponibilités ${t.slug}`);
  }

  // Candidature en attente de vérification
  must(
    await db.from("teacher_profiles").update({
      slug: "thomas-lejeune",
      display_name: "Thomas L.",
      headline: "Histoire et géographie au 1er degré",
      bio: "Je donne de la remédiation en histoire et en géographie dans mon ancienne école depuis deux ans et je souhaite accompagner des groupes de quatre élèves en ligne, surtout pour la méthode : lire un document, une carte, une ligne du temps.",
      approach: "Un document par cours, trois questions, et une synthèse d'une ligne en fin de séance.",
      method_example: [],
      subject_ids: [S["fr-s-histoire"], S["fr-s-geographie"]],
      level_ids: [L["1s"], L["2s"]],
      region_id: R.hainaut,
      city: "Mons",
      experience_years: 2,
      experience: "Remédiation hebdomadaire en histoire et géographie (1re et 2e secondaire) dans une école de Mons depuis 2024, animation d'un club de lecture de cartes.",
      certification_title: "Agrégation de l'enseignement secondaire inférieur (AESI) en sciences humaines",
      certification_issuer: "Haute École en Hainaut",
      certification_year: 2024,
    }).eq("user_id", thomas),
    "thomas",
  );
  const thomasPath = `${thomas}/aesi-sciences-humaines.pdf`;
  await db.storage.from("justificatifs").upload(thomasPath, pdfCert("Thomas L."), { contentType: "application/pdf", upsert: true });
  await db.from("teacher_documents").insert({ teacher_id: thomas, kind: "certification", label: "AESI sciences humaines", storage_path: thomasPath, mime: "application/pdf" });
  ok(await db.rpc("submit_teacher_application", { p_teacher: thomas }), "candidature thomas");

  // ------------------------------------------------------------- familles
  const child = async (guardian: string, first: string, level: string, region: string, community: "fr" | "nl" = "fr") =>
    must(
      await db.from("children").insert({ guardian_id: guardian, first_name: first, level_id: L[level], region_id: R[region], community }).select("id").single(),
      `enfant ${first}`,
    ).id;
  const lea = await child(martin, "Léa", "2s", "namur");
  const hugo = await child(martin, "Hugo", "4s", "namur");
  const nora = await child(dubois, "Nora", "2s", "namur");
  const lucas = await child(peeters, "Lucas", "2s", "brabant-wallon");
  const emma = await child(janssens, "Emma", "2s", "namur");
  const adam = await child(lambert, "Adam", "1s", "namur");
  const jonas = await child(desmet, "Jonas", "2s", "anvers", "nl");

  // Compte élève de Léa (créé comme via le lien d'invitation du parent)
  const leaUser = await createUser("lea@elevea.test", DEMO_PASSWORDS.student, { first_name: "Léa" }, { role: "student" });
  must(await db.from("children").update({ student_user_id: leaUser }).eq("id", lea), "lien élève");

  // Invitation encore ouverte pour Hugo (jeton connu, voir /demo)
  must(
    await db.from("student_invitations").insert({
      child_id: hugo,
      created_by: martin,
      token_hash: createHash("sha256").update(DEMO_INVITATION_TOKEN).digest("hex"),
      expires_at: iso(now.getTime() + 14 * DAY),
    }),
    "invitation",
  );

  // Achats de crédits (paiement simulé, confirmé par la vraie fonction)
  const settings = must(await db.from("app_settings").select("credit_price_cents, credit_packs").single(), "settings");
  const packs = settings.credit_packs as { credits: number; unit_price_cents: number }[];
  const buy = async (guardian: string, credits: number, daysAgo: number, method: string) => {
    const unit = packs.find((p) => p.credits === credits)?.unit_price_cents ?? settings.credit_price_cents;
    const pay = must(
      await db.from("payments").insert({
        guardian_id: guardian,
        credits,
        unit_price_cents: unit,
        amount_cents: credits * unit,
        provider: "demo",
        provider_session_id: `demo_seed_${guardian.slice(0, 8)}_${credits}_${daysAgo}`,
        status: "pending",
        created_at: iso(now.getTime() - daysAgo * DAY),
      }).select("id, amount_cents").single(),
      "paiement",
    );
    ok(await db.rpc("confirm_credit_purchase", { p_payment: pay.id, p_amount: pay.amount_cents, p_currency: "eur", p_provider_payment_id: `demo_pi_${pay.id.slice(0, 8)}`, p_method: method }), "confirmation paiement");
    await db.from("payments").update({ paid_at: iso(now.getTime() - daysAgo * DAY) }).eq("id", pay.id);
  };
  // 1 crédit = 1 heure : un cours de 2 h utilise 2 crédits.
  await buy(martin, 20, 20, "bancontact");
  await buy(dubois, 10, 18, "card");
  await buy(peeters, 10, 17, "paypal");
  await buy(janssens, 10, 15, "card");
  await buy(lambert, 2, 3, "bancontact");
  await buy(desmet, 10, 5, "bancontact");

  // Carte cadeau de 12 crédits achetée par Sophie Martin, encore à offrir (code connu, voir /demo).
  const gift = ok(
    await db.rpc("create_gift_card_purchase", { p_actor: martin, p_credits: 12, p_provider: "demo", p_recipient: "Camille", p_message: "Joyeux anniversaire Camille ! De quoi préparer les examens sereinement." }),
    "carte cadeau",
  ) as { payment_id: string; gift_card_id: string; amount_cents: number };
  must(await db.from("gift_cards").update({ code: DEMO_GIFT_CODE }).eq("id", gift.gift_card_id), "code carte cadeau");
  ok(await db.rpc("confirm_credit_purchase", { p_payment: gift.payment_id, p_amount: gift.amount_cents, p_currency: "eur", p_provider_payment_id: `demo_pi_${gift.payment_id.slice(0, 8)}`, p_method: "card" }), "paiement carte cadeau");
  await db.from("payments").update({ paid_at: iso(now.getTime() - 2 * DAY), created_at: iso(now.getTime() - 2 * DAY) }).eq("id", gift.payment_id);

  // ---------------------------------------------------------------- cours
  const request = async (course: string, childId: string, subject: string, actor: string, note?: string) => {
    const res = ok(await db.rpc("request_course", { p_course: course, p_child: childId, p_subject: subject, p_actor: actor, p_note: note ?? "" }), "demande") as { request_id: string };
    return res.request_id;
  };
  const accept = async (requestId: string, teacherId: string) =>
    ok(await db.rpc("decide_request", { p_request: requestId, p_actor: teacherId, p_accept: true, p_reason: "" }), "acceptation");

  /** Crée un cours complet loin dans le futur, le valide, puis le déplace à `startsAt`. */
  const fullCourse = async (teacherId: string, subject: string, startsAt: number, kids: [string, string][], farOffsetDays: number) => {
    const far = Math.floor((now.getTime() + farOffsetDays * DAY) / HOUR) * HOUR;
    const course = must(
      await db.from("courses").insert({ teacher_id: teacherId, starts_at: iso(far), ends_at: iso(far + 120 * MIN), deadline_at: iso(far - 24 * HOUR) }).select("id").single(),
      "cours",
    ).id;
    for (const [kid, actor] of kids) {
      const req = await request(course, kid, subject, actor);
      await accept(req, teacherId);
    }
    ok(await db.rpc("set_course_teams_url", { p_course: course, p_actor: teacherId, p_url: "https://teams.microsoft.com/l/meetup-join/demo-elevea" }), "lien Teams");
    const end = startsAt + 120 * MIN;
    must(await db.from("courses").update({ starts_at: iso(startsAt), ends_at: iso(end), deadline_at: iso(startsAt - 24 * HOUR), confirmed_at: iso(startsAt - 3 * DAY) }).eq("id", course), "déplacement");
    must(await db.from("course_requests").update({ starts_at: iso(startsAt), ends_at: iso(end) }).eq("course_id", course), "déplacement demandes");
    return course;
  };

  const group: [string, string][] = [[lea, leaUser], [nora, dubois], [lucas, peeters], [emma, janssens]];

  // Cours terminé la semaine dernière : comptes rendus publiés et avis.
  const pastStart = Math.floor((now.getTime() - 7 * DAY) / HOUR) * HOUR;
  const past = await fullCourse(claire, S["fr-s-mathematiques"], pastStart, group, 60);
  ok(await db.rpc("run_maintenance"), "clôture");
  const reports: Record<string, [string, string, string]> = {
    [lea]: ["Équations du premier degré", "Isole x sans oublier d'appliquer l'opération aux deux membres ; vérifie spontanément sa solution.", "Les équations avec des fractions : réduire au même dénominateur avant tout."],
    [nora]: ["Équations du premier degré", "Résout les équations simples avec méthode et explique clairement ses étapes au groupe.", "Les signes lors du passage d'un terme : refaire les exercices 4 à 6."],
    [lucas]: ["Équations du premier degré", "Bonne compréhension du principe de la balance ; plus rapide en fin de cours.", "Distributivité avant de résoudre : 3(x + 2) = 3x + 6."],
    [emma]: ["Équations du premier degré", "Très à l'aise ; a aidé à corriger l'exercice au tableau.", "Problèmes à mettre en équation : relire l'énoncé phrase par phrase."],
  };
  for (const [kid, [topic, acquired, toReview]] of Object.entries(reports)) {
    ok(await db.rpc("save_course_report", { p_course: past, p_child: kid, p_actor: claire, p_topic: topic, p_acquired: acquired, p_to_review: toReview, p_homework: "Fiche 3, exercices 1 à 8.", p_publish: true }), "compte rendu");
  }
  const pastRequests = must(await db.from("course_requests").select("id, child_id").eq("course_id", past), "demandes passées");
  const reqOf = (kid: string) => pastRequests.find((r) => r.child_id === kid)!.id;
  ok(await db.rpc("leave_review", { p_request: reqOf(lea), p_actor: martin, p_rating: 5, p_comment: "Léa est revenue du cours en m'expliquant elle-même la méthode. Le compte rendu est précis et utile." }), "avis");
  ok(await db.rpc("leave_review", { p_request: reqOf(nora), p_actor: dubois, p_rating: 4, p_comment: "Groupe bien tenu, chacun est passé au tableau. Nous aurions aimé un peu plus d'exercices à refaire à la maison." }), "avis");

  // Cours en direct : commencé il y a 5 minutes, ouvert dans la salle de cours.
  const liveStart = now.getTime() - 5 * MIN;
  const live = await fullCourse(claire, S["fr-s-mathematiques"], liveStart, group, 61);
  const fiche = makeDemoPdf("Fiche - Calcul litteral", ["1. Reduis : 3x + 2 - x + 5", "2. Developpe : 3(x + 2)", "3. Developpe : -2(x - 3)", "4. Resous : 2(x + 3) = 14"]);
  const fichePath = `${live}/fiche-calcul-litteral.pdf`;
  must(await db.storage.from("supports").upload(fichePath, fiche, { contentType: "application/pdf", upsert: true }), "upload fiche");
  must(await db.from("materials").insert({ course_id: live, title: "Fiche d'exercices — calcul littéral", storage_path: fichePath, size_bytes: fiche.byteLength, uploaded_by: claire }), "support");

  // Créneaux générés à partir des disponibilités : on prend les prochains.
  const openSlots = async (teacherId: string, minHours: number) =>
    must(
      await db.from("courses").select("id, starts_at").eq("teacher_id", teacherId).eq("status", "open").gt("starts_at", iso(now.getTime() + minHours * HOUR)).order("starts_at"),
      "créneaux",
    );

  // Claire : un cours à 3/4 avec la demande d'Emma en attente (accepter = valider).
  const claireSlots = await openSlots(claire, 72);
  const forming = claireSlots[0]!.id;
  for (const [kid, actor] of group.slice(0, 3)) {
    const req = await request(forming, kid, S["fr-s-mathematiques"], actor, kid === lea ? "J'aimerais revoir les équations avec des fractions." : undefined);
    await accept(req, claire);
  }
  await request(forming, emma, S["fr-s-mathematiques"], janssens, "Emma prépare l'interro de janvier.");

  // Claire : Adam (1re secondaire) attend une réponse sur un autre créneau.
  await request(claireSlots[2]!.id, adam, S["fr-s-mathematiques"], lambert, "Adam a du mal avec les fractions.");

  // Samir : Hugo accepté en physique, groupe à 1/4.
  const samirSlots = await openSlots(samir, 72);
  const hugoReq = await request(samirSlots[0]!.id, hugo, S["fr-s-physique"], martin, "Préparation de l'examen sur la cinématique.");
  await accept(hugoReq, samir);

  // Pieter : Jonas (enseignement néerlandophone) en attente.
  const pieterSlots = await openSlots(pieter, 72);
  await request(pieterSlots[0]!.id, jonas, S["nl-s-wiskunde"], desmet, "Vergelijkingen oefenen.");

  // ------------------------------------------------------------- divers
  must(
    await db.from("orientation_requests").insert({
      name: "Céline Moreau",
      email: "celine.moreau@exemple.test",
      level_id: L["5p"],
      community: "fr",
      message: "Mon fils est en 5e primaire et bloque sur les fractions. Faut-il plutôt un cours de calcul ou de mathématiques ?",
    }),
    "orientation",
  );
  must(
    await db.from("incidents").insert({
      course_id: past,
      reporter_id: dubois,
      kind: "technique",
      message: "Nora a eu du mal à entendre pendant les dix premières minutes (micro de l'ordinateur familial).",
      status: "resolved",
      resolved_by: admin,
      resolved_at: iso(pastStart + 3 * HOUR),
      resolution_note: "Casque conseillé ; le professeur a répété l'introduction.",
    }),
    "incident",
  );

  // Anniversaire : c'est aujourd'hui celui de Léa (date connue depuis 3 mois, un cours déjà suivi).
  // Boutique : deux guides PDF et une vidéo, avec de vrais fichiers (pages et durée exactes).
  const ceb = guidePdf(CEB_GUIDE);
  const fractions = guidePdf(FRACTIONS_GUIDE);
  const video = readFileSync(join(process.cwd(), "scripts/demo-assets/organiser-son-blocus.mp4"));
  const shop = [
    {
      slug: "preparer-le-ceb",
      kind: "pdf" as const,
      title: CEB_GUIDE.title,
      summary: "Un planning semaine par semaine, une séance type de 45 minutes et les bons réflexes en français et en mathématiques.",
      description:
        "Six semaines avant l'épreuve, il est facile de vouloir tout revoir à la fois. Ce guide propose un ordre simple : faire le point, une matière par semaine, une épreuve blanche, puis consolider.\n\nIl s'adresse à l'élève de 6e primaire et à son parent, qui trouvera aussi comment accompagner sans devoir tout corriger.",
      contents: CEB_GUIDE.pages.map((p) => p.heading),
      audience: "6e primaire",
      price_cents: 499,
      pages: ceb.pages,
      tone: "violet" as const,
      file: { path: "demo/preparer-le-ceb.pdf", bytes: ceb.bytes, type: "application/pdf" },
      days: 40,
    },
    {
      slug: "les-fractions-sans-paniquer",
      kind: "pdf" as const,
      title: "Les fractions sans paniquer : fiche-méthode et exercices corrigés",
      summary: "Simplifier, comparer, additionner, multiplier : chaque règle avec un exemple, puis 12 exercices corrigés pas à pas.",
      description:
        "Les fractions bloquent souvent parce qu'on applique une règle sans voir ce qu'elle veut dire. Chaque page part d'un partage concret, donne la règle, un exemple et l'erreur la plus fréquente.\n\nLes 12 exercices de fin reprennent toutes les règles, avec un corrigé détaillé sur la page suivante.",
      contents: FRACTIONS_GUIDE.pages.map((p) => p.heading),
      audience: "5e primaire à 1re secondaire",
      price_cents: 499,
      pages: fractions.pages,
      tone: "lilas" as const,
      file: { path: "demo/les-fractions-sans-paniquer.pdf", bytes: fractions.bytes, type: "application/pdf" },
      days: 35,
    },
    {
      slug: "organiser-son-blocus",
      kind: "video" as const,
      title: "Organiser son blocus",
      summary: "La méthode en 5 étapes pour passer de la liste des chapitres à un planning qui tient jusqu'au dernier examen.",
      description:
        "Une courte vidéo à regarder avant de commencer le blocus, seul ou avec un parent. Elle donne une méthode en cinq étapes, à appliquer tout de suite sur une feuille.",
      contents: ["Faire la liste", "Compter les jours", "Répartir", "Travailler par blocs", "Se tester", "La veille de l'examen"],
      audience: "Secondaire",
      price_cents: 799,
      duration_seconds: 49,
      tone: "nuit" as const,
      file: { path: "demo/organiser-son-blocus.mp4", bytes: video, type: "video/mp4" },
      days: 30,
    },
  ];
  const productIds: Record<string, string> = {};
  // Espaces insécables du français avant « : » (pas de deux-points seul en début de ligne).
  const nb = (t: string) => t.replace(/ ([:;?!])/g, "\u00a0$1");
  for (const { file, days, ...raw } of shop) {
    const p = { ...raw, title: nb(raw.title), summary: nb(raw.summary), description: nb(raw.description) };
    must(await db.storage.from("produits").upload(file.path, file.bytes, { contentType: file.type, upsert: true }), `fichier ${p.slug}`);
    // Couverture : vrai aperçu du produit (pages du PDF, image de la vidéo), générée une fois.
    const cover = `demo/${p.slug}.jpg`;
    const coverBytes = readFileSync(join(process.cwd(), `scripts/demo-assets/covers/${p.slug}.jpg`));
    must(await db.storage.from("couvertures").upload(cover, coverBytes, { contentType: "image/jpeg", upsert: true }), `couverture ${p.slug}`);
    const at = iso(now.getTime() - days * DAY);
    const row = must(
      await db
        .from("products")
        .insert({ ...p, file_path: file.path, file_size: file.bytes.length, cover_path: cover, published: true, published_at: at, created_by: admin, created_at: at })
        .select("id")
        .single(),
      `produit ${p.slug}`,
    );
    productIds[p.slug] = row.id;
  }
  // Sophie Martin a acheté la vidéo : elle apparaît dans son espace et dans celui de Léa.
  const order = ok(
    await db.rpc("create_cart_purchase", { p_actor: martin, p_products: [productIds["organiser-son-blocus"]], p_provider: "demo" }),
    "achat vidéo",
  ) as { payment_id: string; amount_cents: number };
  ok(await db.rpc("confirm_credit_purchase", { p_payment: order.payment_id, p_amount: order.amount_cents, p_currency: "eur", p_provider_payment_id: `demo_pi_${order.payment_id.slice(0, 8)}`, p_method: "bancontact" }), "paiement vidéo");
  await db.from("payments").update({ paid_at: iso(now.getTime() - 6 * DAY), created_at: iso(now.getTime() - 6 * DAY) }).eq("id", order.payment_id);
  await db.from("product_access").update({ granted_at: iso(now.getTime() - 6 * DAY) }).eq("payment_id", order.payment_id);

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", day: "numeric", month: "numeric" }).formatToParts(now);
  const part = (t: string) => Number(today.find((p) => p.type === t)!.value);
  must(await db.from("children").update({ birth_day: part("day"), birth_month: part("month") }).eq("id", lea), "anniversaire");
  must(await db.from("children").update({ birthday_set_at: iso(now.getTime() - 90 * DAY) }).eq("id", lea), "anniversaire connu");
  must(await db.from("children").update({ birth_day: 14, birth_month: 3 }).eq("id", hugo), "anniversaire Hugo");
  ok(await db.rpc("grant_birthday_credits"), "cadeau d'anniversaire");

  // Les courriels produits par l'initialisation ne partent pas : seule la
  // boîte d'envoi de vos essais sera remise à Mailpit.
  must(await db.from("email_outbox").delete().neq("status", "__"), "boîte d'envoi");
  // L'historique ancien est marqué comme lu ; restent non lues les demandes en cours.
  must(await db.from("notifications").update({ read_at: iso(now.getTime()) }).neq("kind", "report_published"), "notifications");
  const active = must(
    await db.from("course_requests").select("id, courses!inner(status)").eq("courses.status", "forming"),
    "demandes en cours",
  );
  const keys = [
    ...active.flatMap((r) => [`request_new:${r.id}`, `request_accepted:${r.id}:g`, `request_accepted:${r.id}:s`]),
    `birthday:${lea}:${new Date().getFullYear()}:g`,
    `birthday:${lea}:${new Date().getFullYear()}:s`,
  ];
  must(await db.from("notifications").update({ read_at: null }).in("dedupe_key", keys), "notifications non lues");

  console.log("\nDonnées de démonstration créées.\n");
  console.log(`  Parent      famille.martin@elevea.test   ${DEMO_PASSWORDS.parent}`);
  console.log(`  Élève       lea@elevea.test              ${DEMO_PASSWORDS.student}`);
  console.log(`  Professeur  claire@elevea.test           ${DEMO_PASSWORDS.teacher}`);
  console.log(`  Admin       admin@elevea.test            ${DEMO_PASSWORDS.admin}`);
  console.log(`\n  Cours en direct : /classe/${live}`);
  console.log(`  Invitation élève (Hugo) : /eleve/invitation/${DEMO_INVITATION_TOKEN}`);
  console.log(`  Carte cadeau : /cadeau?code=${DEMO_GIFT_CODE}`);
  console.log(`  Parrainage : /p/${DEMO_REFERRAL_CODE}`);
  console.log(`  Boutique : /boutique (vidéo déjà achetée par la famille Martin)\n`);
}

/** PDF minimal d'une page, généré sans dépendance. */
function makeDemoPdf(title: string, lines: string[]): Uint8Array {
  const esc = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[−]/g, "-").replace(/[—]/g, "-").replace(/([()\\])/g, "\\$1");
  const content = [
    "BT /F1 20 Tf 60 760 Td (" + esc(title) + ") Tj ET",
    ...lines.map((l, i) => `BT /F1 13 Tf 60 ${710 - i * 30} Td (${esc(l)}) Tj ET`),
    "BT /F1 9 Tf 60 60 Td (Document de demonstration - Elevea) Tj ET",
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
