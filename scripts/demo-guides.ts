/**
 * Contenu et mise en page des deux guides PDF de démonstration (boutique).
 * PDF écrit à la main, polices standard Helvetica en WinAnsi (accents français).
 */

type Block = string; // "# sous-titre", "- puce", "> encadré", sinon paragraphe
export type GuidePage = { heading: string; blocks: Block[] };
export type Guide = { eyebrow: string; title: string; subtitle: string; short: string; pages: GuidePage[] };

const special: Record<string, number> = { "€": 0x80, "…": 0x85, "–": 0x96, "—": 0x97, "’": 0x92, "œ": 0x9c, "Œ": 0x8c, "•": 0x95, "−": 0x2d };
function winAnsi(s: string): number[] {
  return [...s].map((ch) => special[ch] ?? (ch.charCodeAt(0) < 256 ? ch.charCodeAt(0) : 0x3f));
}
const lit = (s: string) =>
  "(" +
  String.fromCharCode(...winAnsi(s))
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)") +
  ")";

function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  // Espaces insécables du français : « mot », mot : … ne se coupent pas en fin de ligne.
  const fr = text.replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»").replace(/ ([:;?!%])/g, "\u00a0$1");
  for (const word of fr.split(/ +/)) {
    if (line && (line + " " + word).length > max) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  return out;
}

const VIOLET = "0.427 0.173 0.875";
const INK = "0.114 0.114 0.122";
const GREY = "0.43 0.43 0.45";

function cover(g: Guide): string {
  const ops = [`${VIOLET} rg 0 0 595 842 re f`, "1 1 1 rg"];
  ops.push(`BT /F2 11 Tf 60 740 Td ${lit(g.eyebrow.toUpperCase())} Tj ET`);
  wrap(g.title, 22).forEach((l, i) => ops.push(`BT /F2 34 Tf 60 ${680 - i * 40} Td ${lit(l)} Tj ET`));
  const top = 680 - wrap(g.title, 22).length * 40 - 16;
  wrap(g.subtitle, 52).forEach((l, i) => ops.push(`BT /F1 15 Tf 60 ${top - i * 21} Td ${lit(l)} Tj ET`));
  ops.push(`BT /F2 22 Tf 60 70 Td ${lit("elevea")} Tj ET`);
  return ops.join("\n");
}

function page(g: Guide, p: GuidePage, n: number, total: number): string {
  const ops = [`${VIOLET} rg 60 790 36 3 re f`, `${GREY} rg`, `BT /F1 9 Tf 60 770 Td ${lit(`Elevea · ${g.short}`)} Tj ET`];
  let y = 728;
  ops.push(`${INK} rg`);
  for (const l of wrap(p.heading, 38)) {
    ops.push(`BT /F2 22 Tf 60 ${y} Td ${lit(l)} Tj ET`);
    y -= 28;
  }
  y -= 10;
  for (const b of p.blocks) {
    if (b.startsWith("# ")) {
      y -= 6;
      ops.push(`${VIOLET} rg`, `BT /F2 12.5 Tf 60 ${y} Td ${lit(b.slice(2))} Tj ET`, `${INK} rg`);
      y -= 20;
    } else if (b.startsWith("- ")) {
      wrap(b.slice(2), 80).forEach((l, i) => {
        if (i === 0) ops.push(`${VIOLET} rg`, `BT /F2 11 Tf 62 ${y} Td ${lit("•")} Tj ET`, `${INK} rg`);
        ops.push(`BT /F1 11 Tf 76 ${y} Td ${lit(l)} Tj ET`);
        y -= 16;
      });
      y -= 4;
    } else if (b.startsWith("> ")) {
      const lines = wrap(b.slice(2), 78);
      y -= 14;
      const top = y + 18;
      const h = lines.length * 16 + 14;
      ops.push(`0.953 0.925 1 rg 60 ${top - h} 475 ${h} re f`, `${VIOLET} rg 60 ${top - h} 3 ${h} re f`, `${INK} rg`);
      lines.forEach((l, i) => ops.push(`BT /F1 11 Tf 76 ${y - i * 16} Td ${lit(l)} Tj ET`));
      y = top - h - 24;
    } else {
      for (const l of wrap(b, 86)) {
        ops.push(`BT /F1 11 Tf 60 ${y} Td ${lit(l)} Tj ET`);
        y -= 16;
      }
      y -= 8;
    }
  }
  if (y < 80) throw new Error(`Page trop longue : ${p.heading}`);
  ops.push(`${GREY} rg`, `BT /F1 9 Tf 60 46 Td ${lit(`${n} / ${total}`)} Tj ET`);
  return ops.join("\n");
}

/** PDF complet : couverture + une page par section. Renvoie aussi le nombre de pages. */
export function guidePdf(g: Guide): { bytes: Uint8Array; pages: number } {
  const total = g.pages.length + 1;
  const streams = [cover(g), ...g.pages.map((p, i) => page(g, p, i + 2, total))];
  const objs: string[] = [];
  const pageIds: number[] = [];
  // 1 catalogue, 2 pages, 3 police normale, 4 police grasse, puis (page, contenu) par page
  objs[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objs[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objs[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  streams.forEach((s, i) => {
    const pid = 5 + i * 2;
    pageIds.push(pid);
    objs[pid] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${pid + 1} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`;
    objs[pid + 1] = `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
  });
  objs[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  objs.push(`<< /Title ${lit(g.title)} /Author (Elevea) >>`);
  const infoId = objs.length - 1;
  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets: number[] = [];
  for (let id = 1; id < objs.length; id++) {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${objs[id]}\nendobj\n`;
  }
  const xref = out.length;
  out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objs.length; id++) out += String(offsets[id]).padStart(10, "0") + " 00000 n \n";
  out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { bytes: Uint8Array.from(out, (c) => c.charCodeAt(0) & 0xff), pages: total };
}

export const CEB_GUIDE: Guide = {
  eyebrow: "Guide Elevea · 6e primaire",
  title: "Préparer le CEB : méthode et planning sur 6 semaines",
  subtitle: "Un planning semaine par semaine, une séance type de 45 minutes et les bons réflexes en français et en mathématiques.",
  short: "Préparer le CEB",
  pages: [
    {
      heading: "Avant de commencer",
      blocks: [
        "Le CEB (certificat d'études de base) termine la 6e primaire en Fédération Wallonie-Bruxelles. L'épreuve porte sur le français, les mathématiques et l'éveil : sciences, histoire et géographie.",
        "Ce guide ne remplace pas les révisions faites en classe. Il aide à les organiser sur les six semaines qui précèdent l'épreuve, sans y passer toutes les soirées.",
        "# Le principe",
        "- Quatre séances de 45 minutes par semaine, pas davantage.",
        "- Un jour sans révision chaque semaine : il fait partie du plan.",
        "- Une épreuve blanche complète en semaine 5, corrigée ensemble.",
        "- Une fiche par notion revue, rangée dans une même farde.",
        "> Les épreuves des années précédentes sont publiées en ligne par la Fédération Wallonie-Bruxelles (enseignement.be). Ce sont les meilleurs exercices d'entraînement.",
      ],
    },
    {
      heading: "Le planning sur 6 semaines",
      blocks: [
        "# Semaine 1 · Faire le point",
        "Refaire une ancienne épreuve par matière, sans chronomètre. Noter ce qui bloque, sans corriger tout de suite.",
        "# Semaine 2 · Mathématiques",
        "Nombres et opérations, fractions, grandeurs et mesures. Une notion par séance, en partant de ce qui a bloqué en semaine 1.",
        "# Semaine 3 · Français",
        "Lire et comprendre un texte, orthographe grammaticale, conjugaison des temps courants.",
        "# Semaine 4 · Éveil",
        "Lire un document, une carte, un graphique, une ligne du temps. S'entraîner à justifier une réponse avec le document.",
        "# Semaine 5 · Épreuve blanche",
        "Une matière par jour, en temps réel, puis correction ensemble le lendemain.",
        "# Semaine 6 · Consolider",
        "Revoir seulement ce qui a coincé en semaine 5. Pas de nouvelle matière.",
      ],
    },
    {
      heading: "Une séance type de 45 minutes",
      blocks: [
        "# 5 minutes · Se remettre en route",
        "Relire la fiche de la séance précédente, à voix haute.",
        "# 25 minutes · Une seule notion",
        "Lire un exemple corrigé, puis faire trois ou quatre exercices du même type, du plus simple au plus difficile.",
        "# 10 minutes · Corriger soi-même",
        "Comparer avec le corrigé, entourer les erreurs et écrire à côté pourquoi c'était faux.",
        "# 5 minutes · Écrire la fiche",
        "Une phrase pour la règle, un exemple, et l'erreur à ne plus faire.",
        "> Le rôle du parent : être là au début pour lancer la séance et à la fin pour écouter l'enfant expliquer sa fiche. Pas besoin de tout savoir corriger.",
      ],
    },
    {
      heading: "Français : les bons réflexes",
      blocks: [
        "# Lecture",
        "- Lire les questions avant le texte, pour savoir quoi chercher.",
        "- Souligner dans le texte la phrase qui justifie chaque réponse.",
        "- Quand une question demande « pourquoi », répondre par une phrase complète avec « parce que ».",
        "# Orthographe",
        "- Relire une première fois pour le sens, une seconde fois uniquement pour les accords.",
        "- Sujet et verbe : trouver qui fait l'action, puis vérifier la terminaison.",
        "- Nom et adjectif : le nom commande, l'adjectif suit (masculin ou féminin, singulier ou pluriel).",
        "# Écriture",
        "- Avant d'écrire, faire un plan de cinq lignes au brouillon.",
        "- Garder cinq minutes à la fin pour relire.",
      ],
    },
    {
      heading: "Mathématiques : les bons réflexes",
      blocks: [
        "# Problèmes",
        "- Recopier les données utiles et souligner la question.",
        "- Estimer l'ordre de grandeur avant de calculer : la réponse sera-t-elle autour de 10, de 100, de 1 000 ?",
        "- Écrire l'unité à chaque ligne de calcul.",
        "- Terminer par une phrase réponse, puis vérifier qu'elle répond bien à la question.",
        "# Repères à connaître par cœur",
        "- 1/2 = 50 %, 1/4 = 25 %, 3/4 = 75 %, 1/10 = 10 %.",
        "- 1 m = 100 cm, 1 km = 1 000 m, 1 kg = 1 000 g, 1 l = 100 cl.",
        "- Périmètre : le tour de la figure. Aire : la surface à l'intérieur.",
        "> Une erreur de calcul coûte moins qu'une question oubliée : lire toutes les questions d'abord et commencer par celles qu'on sait faire.",
      ],
    },
    {
      heading: "La dernière semaine et le jour J",
      blocks: [
        "# Les derniers jours",
        "- Plus de nouvelle matière : relire les fiches, rien d'autre.",
        "- Garder les horaires habituels de coucher.",
        "- Préparer la veille le matériel demandé par l'école.",
        "# Pendant l'épreuve",
        "- Lire toutes les consignes une fois avant de commencer.",
        "- Commencer par ce qu'on sait faire, revenir ensuite au reste.",
        "- Ne jamais laisser une question vide : écrire ce qu'on a compris.",
        "- Garder quelques minutes pour relire.",
        "> Après chaque journée d'épreuve, on ne refait pas les exercices à la maison. On parle d'autre chose, on se repose.",
      ],
    },
  ],
};

export const FRACTIONS_GUIDE: Guide = {
  eyebrow: "Fiche-méthode Elevea · 5e primaire à 1re secondaire",
  title: "Les fractions sans paniquer",
  subtitle: "Simplifier, comparer, additionner, multiplier : chaque règle avec un exemple, puis 12 exercices corrigés pas à pas.",
  short: "Les fractions sans paniquer",
  pages: [
    {
      heading: "Une fraction, c'est un partage",
      blocks: [
        "Dans 3/4, le nombre du bas (le dénominateur) dit en combien de parts égales on partage. Le nombre du haut (le numérateur) dit combien de parts on prend.",
        "# Trois cas à reconnaître",
        "- Numérateur plus petit que le dénominateur : la fraction est plus petite que 1. Exemple : 3/4.",
        "- Numérateur égal au dénominateur : la fraction vaut 1. Exemple : 4/4.",
        "- Numérateur plus grand : la fraction est plus grande que 1. Exemple : 5/4 = 1 + 1/4.",
        "> Les parts doivent être égales. Une pizza coupée en 4 morceaux de tailles différentes ne donne pas des quarts.",
      ],
    },
    {
      heading: "Fractions égales et simplification",
      blocks: [
        "On obtient une fraction égale en multipliant ou en divisant le haut et le bas par le même nombre.",
        "- 2/3 = 4/6 = 8/12 (on multiplie par 2, puis encore par 2).",
        "# Simplifier",
        "Simplifier, c'est diviser le haut et le bas par le même nombre jusqu'à ne plus pouvoir.",
        "- 18/24 : on divise par 2, on obtient 9/12, puis par 3, on obtient 3/4.",
        "- 3/4 ne se simplifie plus : aucun nombre (autre que 1) ne divise à la fois 3 et 4.",
        "> Astuce : essayer dans l'ordre 2, 3, 5. Un nombre pair se divise par 2 ; si la somme des chiffres se divise par 3, le nombre aussi.",
      ],
    },
    {
      heading: "Comparer deux fractions",
      blocks: [
        "# Même dénominateur",
        "On compare les numérateurs : 5/8 est plus grand que 3/8.",
        "# Même numérateur",
        "Plus on partage, plus les parts sont petites : 1/3 est plus grand que 1/5.",
        "# Ni l'un ni l'autre",
        "On met les deux fractions au même dénominateur, puis on compare.",
        "- 2/3 et 3/5 : 2/3 = 10/15 et 3/5 = 9/15, donc 2/3 est plus grand.",
        "> Le dénominateur commun le plus simple à trouver : multiplier les deux dénominateurs entre eux (3 × 5 = 15).",
      ],
    },
    {
      heading: "Additionner et soustraire",
      blocks: [
        "# Même dénominateur",
        "On additionne (ou soustrait) les numérateurs, le dénominateur ne change pas.",
        "- 2/7 + 3/7 = 5/7",
        "- 5/9 - 1/9 = 4/9",
        "# Dénominateurs différents",
        "On met d'abord les fractions au même dénominateur.",
        "- 1/2 + 1/3 = 3/6 + 2/6 = 5/6",
        "- 3/4 - 1/6 = 9/12 - 2/12 = 7/12",
        "> L'erreur la plus fréquente : additionner les dénominateurs. 1/2 + 1/3 ne fait pas 2/5 : une demie plus un tiers, c'est plus qu'une demie, alors que 2/5 est plus petit qu'une demie.",
      ],
    },
    {
      heading: "Multiplier et diviser",
      blocks: [
        "# Multiplier",
        "On multiplie les numérateurs entre eux et les dénominateurs entre eux, puis on simplifie.",
        "- 2/3 × 3/5 = 6/15 = 2/5",
        "# Une fraction d'un nombre",
        "Pour prendre 3/4 de 20 : on divise par le dénominateur, puis on multiplie par le numérateur.",
        "- 20 ÷ 4 = 5, puis 5 × 3 = 15. Donc 3/4 de 20 = 15.",
        "# Diviser",
        "Diviser par une fraction, c'est multiplier par la fraction retournée.",
        "- 3/4 ÷ 1/2 = 3/4 × 2/1 = 6/4 = 3/2",
        "> Vérifier avec du bon sens : combien de demis dans trois quarts ? Un peu plus d'un, donc 3/2 = 1,5 est cohérent.",
      ],
    },
    {
      heading: "12 exercices",
      blocks: [
        "# Simplifier",
        "- 1. Simplifie 6/8.",
        "- 2. Simplifie 12/18.",
        "- 3. Simplifie 15/25.",
        "# Comparer",
        "- 4. Quelle est la plus grande : 3/4 ou 5/8 ?",
        "- 5. Quelle est la plus grande : 2/3 ou 3/5 ?",
        "# Calculer",
        "- 6. 1/4 + 2/4",
        "- 7. 1/2 + 1/3",
        "- 8. 5/6 - 1/4",
        "- 9. 2/3 × 3/5",
        "- 10. 3/4 ÷ 1/2",
        "# Problèmes",
        "- 11. Dans une classe de 30 élèves, 2/5 viennent à l'école à vélo. Combien d'élèves cela fait-il ?",
        "- 12. Léa mange 3/8 d'une pizza et son frère 1/4. Quelle part de la pizza reste-t-il ?",
        "> Cache la page suivante, fais les 12 exercices, puis corrige-toi.",
      ],
    },
    {
      heading: "Corrigés",
      blocks: [
        "- 1. 6/8 = 3/4 (on divise par 2).",
        "- 2. 12/18 = 2/3 (on divise par 6).",
        "- 3. 15/25 = 3/5 (on divise par 5).",
        "- 4. 3/4 = 6/8, et 6/8 est plus grand que 5/8 : c'est 3/4.",
        "- 5. 2/3 = 10/15 et 3/5 = 9/15 : c'est 2/3.",
        "- 6. 1/4 + 2/4 = 3/4",
        "- 7. 1/2 + 1/3 = 3/6 + 2/6 = 5/6",
        "- 8. 5/6 - 1/4 = 10/12 - 3/12 = 7/12",
        "- 9. 2/3 × 3/5 = 6/15 = 2/5",
        "- 10. 3/4 ÷ 1/2 = 3/4 × 2/1 = 6/4 = 3/2",
        "- 11. 30 ÷ 5 = 6, puis 6 × 2 = 12 élèves.",
        "- 12. 1/4 = 2/8. Ils mangent 3/8 + 2/8 = 5/8. Il reste 8/8 - 5/8 = 3/8 de la pizza.",
        "> Une erreur ? Reviens à la page de la règle, refais l'exemple, puis refais l'exercice sans regarder le corrigé.",
      ],
    },
  ],
};
