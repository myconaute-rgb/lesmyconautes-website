/**
 * Les réglages de forme : des listes fermées (projet 08, rendu/03 § 6).
 *
 * Aline choisit un mot (« serré », « violet »). Le code connaît la classe.
 *
 * Règle R95 : chaque classe est écrite EN ENTIER ici. Tailwind lit ce fichier,
 * donc chaque classe existe dans la feuille de style. Ne jamais fabriquer une
 * classe par collage de morceaux : Tailwind ne la verrait pas.
 *
 * `npm run verifier` contrôle que chaque classe de ce fichier existe dans la
 * feuille produite.
 */

export const TAILLE_TITRE = {
  xs:      "text-[clamp(1.6rem,3.5vw,2.8rem)]",
  s:       "text-[clamp(1.8rem,4vw,3.4rem)]",
  m:       "text-[clamp(2rem,5vw,4rem)]",
  l:       "text-[clamp(2.2rem,5vw,4.2rem)]",
  xl:      "text-[clamp(2.4rem,5.5vw,4.5rem)]",
  xxl:     "text-[clamp(2.4rem,6.5vw,5.5rem)]",
  affiche: "text-[clamp(2.6rem,7.5vw,6.5rem)]",
} as const;

// Valeur héritée : gardée pour ne pas bouger un pixel. Jamais proposée dans le panneau.
export const TAILLE_TITRE_HERITEE = { contact: "text-[clamp(2.2rem,5vw,4rem)]" } as const;

export const TAILLE_SCRIPT = {
  s: "text-[clamp(1.6rem,3vw,2.2rem)]",
  m: "text-[clamp(1.8rem,3.5vw,2.6rem)]",
  l: "text-[clamp(1.6rem,3vw,2.4rem)]",   // valeur actuelle de PageHero, gardée telle quelle
} as const;

export const TAILLE_TEXTE = { petit: "text-sm", normal: "text-base", grand: "text-base md:text-lg" } as const;
export const ALIGNEMENT   = { gauche: "text-left", centre: "text-center", droite: "text-right" } as const;
export const ALIGN_BOUTONS= { gauche: "justify-start", centre: "justify-center", droite: "justify-end" } as const;
export const LARGEUR      = { colonne: "max-w-md", large: "max-w-3xl", pleine: "" } as const;
export const ESPACEMENT   = { serre: "py-12 md:py-16", normal: "py-14 md:py-20", aere: "py-20 md:py-28" } as const;
export const COULEUR_TITRE= { violet: "text-violet", cacao: "text-cacao", anis: "text-anis" } as const;
export const FOND_CARTE   = { mauve: "bg-lilas", jaune: "bg-jaune", bleu: "bg-bleu", sable: "bg-sable",
                              rose: "bg-rose", orange: "bg-orange", anis: "bg-anis" } as const;
export const POLICE       = { titre: "font-title", script: "font-script", texte: "font-body" } as const;
export const CASSE        = { capitales: "uppercase", normale: "normal-case" } as const;
export const POSITION     = { centre: "object-center", haut: "object-top", bas: "object-bottom",
                              gauche: "object-left", droite: "object-right" } as const;

/** Pas 6 (R30) : l'accent d'une page, trois paires titre – sous-titre (03 § 8). Absent : chaque titre garde la sienne. */
export const ACCENT = {
  "violet-anis":  { titre: "text-violet", sousTitre: "text-anis" },
  "cacao-violet": { titre: "text-cacao", sousTitre: "text-violet" },
  "anis-violet":  { titre: "text-anis", sousTitre: "text-violet" },
} as const;

/** Toutes les listes, pour le contrôle « chaque classe existe dans la feuille ». */
export const TOUTES_LES_FORMES = {
  TAILLE_TITRE, TAILLE_TITRE_HERITEE, TAILLE_SCRIPT, TAILLE_TEXTE, ALIGNEMENT, ALIGN_BOUTONS,
  LARGEUR, ESPACEMENT, COULEUR_TITRE, FOND_CARTE, POLICE, CASSE, POSITION,
  ACCENT_TITRE: Object.fromEntries(Object.entries(ACCENT).map(([k, v]) => [k, v.titre])),
  ACCENT_SOUS_TITRE: Object.fromEntries(Object.entries(ACCENT).map(([k, v]) => [k, v.sousTitre])),
} as const;

/* ── Pas 6 : les réglages d'un bloc (brief 17 § 4.4) ─────────────── */

/** Chaque réglage de l'objet `Forme` (schema.ts) et sa liste. Le schéma et la fiche lisent cette table. */
export const LISTE_DU_REGLAGE = {
  "bloc.espacement": ESPACEMENT,
  "titre.taille": TAILLE_TITRE,
  "titre.couleur": COULEUR_TITRE,
  "sousTitre.taille": TAILLE_SCRIPT,
  "sousTitre.casse": CASSE,
  "accroche.police": POLICE,
  "accroche.taille": TAILLE_TITRE,
  "accroche.casse": CASSE,
  "accroche.alignement": ALIGNEMENT,
  "texte.taille": TAILLE_TEXTE,
  "texte.alignement": ALIGNEMENT,
  "texte.largeur": LARGEUR,
  "boutons.alignement": ALIGN_BOUTONS,
} as const;
export type Reglage = keyof typeof LISTE_DU_REGLAGE;

/** Ce qu'Aline lit : le nom du réglage, et le nom de chaque cran (03 § 6, brief 17 § 4.4). */
export const NOM_DU_REGLAGE: Record<Reglage, string> = {
  "bloc.espacement": "Espacement",
  "titre.taille": "Taille du titre",
  "titre.couleur": "Couleur du titre",
  "sousTitre.taille": "Taille du petit titre",
  "sousTitre.casse": "Petit titre en capitales",
  "accroche.police": "Police de l'accroche",
  "accroche.taille": "Taille de l'accroche",
  "accroche.casse": "Accroche en capitales",
  "accroche.alignement": "Alignement de l'accroche",
  "texte.taille": "Taille du texte",
  "texte.alignement": "Alignement du texte",
  "texte.largeur": "Largeur du texte",
  "boutons.alignement": "Alignement des boutons",
};
const NOMS_TAILLE_TITRE = { xs: "XS", s: "S", m: "M", l: "L", xl: "XL", xxl: "XXL", affiche: "Affiche" };
const NOMS_ALIGNEMENT = { gauche: "Gauche", centre: "Centre", droite: "Droite" };
const NOMS_CASSE = { capitales: "Oui", normale: "Non" };
export const NOMS_DES_CRANS: Record<Reglage, Record<string, string>> = {
  "bloc.espacement": { serre: "Serré", normal: "Normal", aere: "Aéré" },
  "titre.taille": NOMS_TAILLE_TITRE,
  "titre.couleur": { violet: "Violet", cacao: "Cacao", anis: "Anis" },
  "sousTitre.taille": { s: "S", m: "M", l: "L" },
  "sousTitre.casse": NOMS_CASSE,
  "accroche.police": { titre: "Titre", script: "Manuscrite", texte: "Texte" },
  "accroche.taille": NOMS_TAILLE_TITRE,
  "accroche.casse": NOMS_CASSE,
  "accroche.alignement": NOMS_ALIGNEMENT,
  "texte.taille": { petit: "Petit", normal: "Normal", grand: "Grand" },
  "texte.alignement": NOMS_ALIGNEMENT,
  "texte.largeur": { colonne: "Colonne", large: "Large", pleine: "Toute la largeur" },
  "boutons.alignement": NOMS_ALIGNEMENT,
};
export const NOMS_ACCENT = { "violet-anis": "Violet et anis", "cacao-violet": "Cacao et violet", "anis-violet": "Anis et violet" } as const;
/** « Celle de la page » : la couleur d'un titre sans réglage (l'accent de la page, ou sa couleur d'aujourd'hui). */
export const NOM_SANS_COULEUR = "Celle de la page";

/**
 * Une classe d'aujourd'hui qui n'est pas écrite comme un cran mais rend la même chose, dans le bloc où elle est
 * (aucune classe d'alignement = à gauche quand rien au-dessus n'aligne autrement ; « md:text-left » quand le défaut
 * est déjà à gauche ; aucune largeur = toute la largeur). Un bloc ne peut déclarer un `actuel` que si sa classe
 * d'aujourd'hui est la classe du cran, ou figure ici pour ce cran (contrôlé par `npm run verifier`).
 */
export const EQUIVALENTS: Partial<Record<Reglage, Record<string, readonly string[]>>> = {
  "texte.alignement": { gauche: ["", "md:text-left"] },
  "accroche.alignement": { gauche: [""] },
  "boutons.alignement": { gauche: ["", "md:justify-start"] },
  "texte.largeur": { pleine: [""] },
  "accroche.casse": { normale: [""] },
  "sousTitre.casse": { normale: [""] },
};

/**
 * La classe d'un réglage. Rien de choisi, ou le cran « actuel » choisi : la classe d'aujourd'hui (`defaut`), au
 * caractère près — la forme absente est la forme d'aujourd'hui, et choisir le cran actuel ne change pas un octet.
 * Sinon : la classe du cran, écrite en entier dans la liste (R95).
 */
export function classe<L extends Record<string, string>>(valeur: string | undefined, liste: L, defaut: string, actuel?: string): string {
  if (valeur === undefined || valeur === actuel) return defaut;
  if (!Object.hasOwn(liste, valeur)) throw new Error(`forme : cran inconnu « ${valeur} »`);
  return liste[valeur];
}

/** Des classes mises bout à bout, sans les vides (un cran « pleine » n'a pas de classe). */
export const classes = (...morceaux: (string | false | undefined)[]) => morceaux.filter(Boolean).join(" ");

/**
 * R31 : les paires illisibles (couleur d'un texte × fond du bloc). Le chargeur refuse un contenu qui en porte une
 * (la construction s'arrête), `champ.mjs` refuse le geste avec la phrase.
 */
export const FONDS = { creme: "crème", violet: "violet", cacao: "cacao", anis: "anis", lilas: "lilas", jaune: "jaune", sable: "sable" } as const;
export type Fond = keyof typeof FONDS;
export const PAIRES_ILLISIBLES: readonly { couleur: string; fond: Fond; phrase: string }[] = [
  { couleur: "anis", fond: "anis", phrase: "Un titre anis sur un fond anis ne se lit pas" },
  { couleur: "violet", fond: "violet", phrase: "Un titre violet sur un fond violet ne se lit pas" },
  { couleur: "cacao", fond: "cacao", phrase: "Un titre cacao sur un fond cacao ne se lit pas" },
  { couleur: "creme", fond: "lilas", phrase: "Un texte crème sur un fond lilas ne se lit pas" },
  { couleur: "creme", fond: "jaune", phrase: "Un texte crème sur un fond jaune ne se lit pas" },
  { couleur: "creme", fond: "sable", phrase: "Un texte crème sur un fond sable ne se lit pas" },
];
export const paireIllisible = (couleur: string, fond: Fond) =>
  PAIRES_ILLISIBLES.find((p) => p.couleur === couleur && p.fond === fond) ?? null;
