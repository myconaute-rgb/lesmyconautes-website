/**
 * Le schéma du contenu (projet 08, rendu/03 § 8, avec la correction K23).
 *
 * Il bloque à la construction : un fichier de contenu/ invalide arrête le build,
 * avec le fichier et le champ en clair (voir charger.ts).
 * Il doit accepter tout le contenu d'aujourd'hui, sinon la migration changerait le site.
 *
 * Lot L0 : les briques (Id, textes, Lien, Forme), les liens externes et la FAQ commune.
 * Les autres types de blocs arrivent avec leur lot (règle R96 : schéma, fiche d'édition, exemple).
 */
import { z } from "astro/zod";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { analyserTexte, type Noeud, type Regles } from "./texte.ts";
import { VARIABLES_DEVIS, MAX_MESSAGE, verifierMessagesDevis } from "./devis.ts";
import { TAILLE_TITRE, TAILLE_SCRIPT, TAILLE_TEXTE, ALIGNEMENT, ALIGN_BOUTONS, LARGEUR, ESPACEMENT,
         COULEUR_TITRE, POLICE, CASSE, ACCENT } from "./formes.ts";

const cles = <T extends Record<string, unknown>>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

/* ── 1. Les briques ─────────────────────────────────────────────── */
export const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(40);

export const PAGES = ["/", "/particuliers", "/pros", "/agriculteurs", "/myconautes", "/contact",
  "/substrat-pleurote-pro", "/substrat-eryngii-panicaut", "/substrat-hericium-pro",
  "/substrat-incube-pret-fructifier", "/cgv", "/cgv-substrat-pro",
  "/mentions-legales", "/politique-confidentialite"] as const;
export const EXTERNES = ["pour-de-bon", "instagram", "facebook"] as const;

/** Les liens d'un texte visent une page du site ou un lien externe de la liste fermée. */
function ciblesInconnues(noeuds: Noeud[], out: string[] = []): string[] {
  for (const n of noeuds) {
    if (n.t === "lien") {
      const c = n.cible;
      if ("page" in c && !(PAGES as readonly string[]).includes(c.page)) out.push(`page inconnue : « ${c.page} »`);
      if ("externe" in c && !(EXTERNES as readonly string[]).includes(c.externe)) out.push(`lien externe inconnu : « ${c.externe} »`);
    }
    if ("enfants" in n) ciblesInconnues(n.enfants, out);
  }
  return out;
}

/** Les règles de chaque texte du schéma : l'aperçu de l'éditeur les donne à son script (signes permis à la saisie). */
export const REGLES_DU_TEXTE = new WeakMap<z.ZodType, Regles & { max: number }>();

export const texte = (r: Regles & { max: number }) => {
  const s = z.string().min(1).max(r.max).superRefine((s, ctx) => {
    const a = analyserTexte(s, r);
    for (const e of [...a.erreurs, ...ciblesInconnues(a.noeuds)]) ctx.addIssue({ code: "custom", message: e });
  });
  REGLES_DU_TEXTE.set(s, r);
  return s;
};

/** Les règles de chaque sorte de texte : le schéma valide avec, le composant rend avec. */
export const REGLES = {
  libelle:    { max: 60 },
  titre:      { max: 120, italique: true, lignes: true },        // jamais de gras
  script:     { max: 60 },                                       // jamais de gras
  phrase:     { max: 320, italique: true, gras: true, liens: true, jetons: true },
  paragraphe: { max: 900, italique: true, gras: true, liens: true, jetons: true, lignes: true },
  alt:        { max: 200 },
  question:   { max: 120 },
  adresse:    { max: 160, lignes: true },                        // lignes courtes (adresse, horaires)
  titrePage:  { max: 120 },                                      // <title> : texte nu (lot T : s'ouvre à l'éditeur)
  descriptionPage: { max: 320 },                                 // <meta name="description"> : texte nu
  // Pas 11 (lot L8) : les pages substrat, longues ; l'exposant et l'indice (texte.ts) y sont permis.
  long:       { max: 1600, italique: true, gras: true, liens: true, exposants: true },  // paragraphe, citation
  cellule:    { max: 160, italique: true, gras: true, exposants: true },               // tableau, chiffre, accroche
  titreLong:  { max: 140, italique: true, exposants: true },                           // titre de section ou de carte
} as const satisfies Record<string, Regles & { max: number }>;

export const Libelle    = texte(REGLES.libelle);
export const Titre      = texte(REGLES.titre);
export const Script     = texte(REGLES.script);
export const Phrase     = texte(REGLES.phrase);
export const Paragraphe = texte(REGLES.paragraphe);
export const Alt        = texte(REGLES.alt);
export const Adresse    = texte(REGLES.adresse);

export const Lien = z.union([
  z.object({ page: z.enum(PAGES), ancre: Id.optional() }).strict(),
  z.object({ ancre: Id }).strict(),
  z.object({ externe: z.enum(EXTERNES) }).strict(),
]);

/* ── 2. La forme : rien que des listes fermées ──────────────────── */
const align = z.enum(cles(ALIGNEMENT)).optional();
export const Forme = z.object({
  bloc:      z.object({ espacement: z.enum(cles(ESPACEMENT)) }).partial().strict(),
  titre:     z.object({ taille: z.enum(cles(TAILLE_TITRE)), couleur: z.enum(cles(COULEUR_TITRE)),
                        alignement: align, ligne2: z.enum(["alignee", "decalee"]) }).partial().strict(),
  sousTitre: z.object({ taille: z.enum(cles(TAILLE_SCRIPT)), casse: z.enum(cles(CASSE)),
                        place: z.enum(["avant", "apres"]) }).partial().strict(),
  accroche:  z.object({ police: z.enum(cles(POLICE)), taille: z.enum(cles(TAILLE_TITRE)),
                        casse: z.enum(cles(CASSE)), alignement: align }).partial().strict(),
  texte:     z.object({ taille: z.enum(cles(TAILLE_TEXTE)), alignement: align,
                        largeur: z.enum(cles(LARGEUR)) }).partial().strict(),
  boutons:   z.object({ alignement: z.enum(cles(ALIGN_BOUTONS)) }).partial().strict(),
}).partial().strict();

/**
 * Pas 6 (R51) : un bloc ou un élément masqué. Seulement `true` : « montrer » retire la clé (le fichier revient à l'octet).
 * Les règles entre fichiers (premier bloc, dernier élément visible, lien qui y mène) : regles-forme.ts.
 */
const Masque = z.literal(true).optional();
/** Pas 6 (R52) : une copie garde l'id de l'élément d'origine, pour ce que le code range par id (couleur d'une carte). */
const CopieDe = Id.optional();
/** Pas 6 : ce qu'un bloc de page porte en plus de ses mots. */
const formeBloc = { forme: Forme.optional(), masque: Masque };
/** Pas 6 (R30) : l'accent d'une page. Absent : chaque titre garde sa couleur d'aujourd'hui. */
const Accent = z.enum(cles(ACCENT)).optional();
/** Pas 6 (R54) : la forme et le masque d'un bloc partagé sur cette page seulement (`ici.<nom du partage>`). */
const IciBloc = z.object({ forme: Forme, masque: z.literal(true) }).partial().strict();
const Ici = z.object({ gamme: IciBloc, livraison: IciBloc, faq: IciBloc, contact: IciBloc, "envie-de-gouter": IciBloc })
  .partial().strict().optional();
/** Les réglages de page (accent, « seulement ici »). */
const reglagesPage = { accent: Accent, ici: Ici };

const entete = { titre: Titre, sousTitre: Script.optional() };   // titre Anton + sous-titre Chewy

/* ── 3. Les fichiers partagés ───────────────────────────────────── */

/** contenu/site/partages/liens.json — verrouillé : il se change par une session, jamais par l'éditeur. */
const LienExterne = z.object({
  nom: Libelle,
  adresse: z.string().regex(/^https:\/\/[^\s"'<>]+$/),
}).strict();
export const Liens = z.object({
  schema: z.literal(1),
  verrou: z.literal("code"),
  ...Object.fromEntries(EXTERNES.map((e) => [e, LienExterne])) as Record<(typeof EXTERNES)[number], typeof LienExterne>,
}).strict();

/** contenu/site/partages/faq.json — la FAQ commune (accueil, particuliers, pros, myconautes). */
export const Faq = z.object({ schema: z.literal(1), type: z.literal("faq"), nom: Libelle, ...entete,
  forme: Forme.optional(),
  rubriques: z.array(z.object({ id: Id, titre: Libelle, masque: Masque,
    questions: z.array(z.object({ id: Id, question: texte(REGLES.question), reponse: Paragraphe, masque: Masque,
      copieDe: CopieDe }).strict()).min(1).max(10) }).strict()).min(1).max(6) }).strict();

/* ── 4. Le lot L2 : l'accueil et ses blocs partagés ─────────────── */

/** Un paragraphe porte un id : un champ se trouve par ses id, jamais par son rang (03 § 9). */
const paragraphes = (t: z.ZodType, max = 4) => z.array(z.object({ id: Id, texte: t }).strict()).min(1).max(max);
/** Un bouton : son texte s'édite ; son lien, non (verrouillé, se change par une session). */
const Bouton = z.object({ texte: Libelle, lien: Lien }).strict();
const BoutonId = z.object({ id: Id, texte: Libelle, lien: Lien }).strict();
/** Le texte alternatif d'une image : dans contenu/, pas encore éditable (pas 5, avec les images). */
const ImageAlt = z.object({ alt: Alt }).strict();
/**
 * Pas 5 : une image du contenu, un fichier de src/assets (photos/ ou icons/) et son texte alternatif (03 § 4, brief 16
 * § 4.2). Le fichier doit exister : une image absente arrête la construction, fichier et champ en clair.
 */
export const FORME_FICHIER = /^(photos|icons)\/([a-z0-9]+(-[a-z0-9]+)*\/)*[a-z0-9]+(-[a-z0-9]+)*\.(jpg|png)$/;
/**
 * Les images en attente d'un brouillon (déposées, pas encore publiées) : scripts/champ.mjs y met celles que l'atelier lui
 * passe, pour qu'un fichier de contenu qui en cite une reste valide pendant les gestes suivants. Vide partout ailleurs.
 */
export const IMAGES_EN_ATTENTE = new Set<string>();
export const Fichier = z.string().regex(FORME_FICHIER, "nom d'image : photos/… ou icons/…, minuscules, .jpg ou .png")
  .refine((f) => IMAGES_EN_ATTENTE.has(f) || existsSync(join(process.cwd(), "src/assets", f)), "image absente de src/assets");
const Image = z.object({ fichier: Fichier, alt: Alt }).strict();
/** Pas 5 (I5) : un picto décoratif, sans texte alternatif (R45 : alt vide), seul son fichier se remplace. */
const Picto = z.object({ fichier: Fichier }).strict();
export const VARIETES = ["pleurote", "eryngii", "black-pearl", "hericium"] as const;

/** Le titre et la description d'une page (Google) : dans le fichier de la page, pas encore éditables (lot T). */
const Meta = z.object({ titre: texte(REGLES.titrePage), description: texte(REGLES.descriptionPage) }).strict();
/** L'introduction du bloc contact, propre à chaque page (lot L3 : un bloc partagé ne porte que les mots communs). */
const IntroContact = z.object({ intro: Paragraphe }).strict();

/** contenu/site/pages/accueil.json — les trois blocs propres à l'accueil (les blocs partagés ont leur fichier). */
export const PageAccueil = z.object({ schema: z.literal(1), type: z.literal("page-accueil"), page: z.literal("/"), nom: Libelle,
  meta: Meta, ...reglagesPage,
  hero: z.object({ titre: Titre, bandeau: Image, visuel: Image, accroche: Script,
    paragraphes: paragraphes(Phrase), boutons: z.array(BoutonId).length(2), ...formeBloc }).strict(),
  univers: z.object({ ...entete, paragraphes: paragraphes(Paragraphe),
    cartes: z.array(z.object({ id: Id, image: Image, texte: Phrase, bouton: Bouton, masque: Masque }).strict()).length(3),
    ...formeBloc }).strict(),
  explorateurs: z.object({ titre: Titre, paragraphes: paragraphes(Paragraphe), image: Image, bouton: Bouton, ...formeBloc }).strict(),
  contact: IntroContact,
}).strict();

/** contenu/site/partages/gamme.json — accueil, pros, myconautes. Pas 5 (I4) : l'image et son texte y entrent. */
export const Gamme = z.object({ schema: z.literal(1), type: z.literal("gamme"), nom: Libelle, ...entete,
  forme: Forme.optional(),
  intro: Paragraphe,
  cartes: z.array(z.object({ id: Id, titre: Libelle, image: Image, sous: Script, texte: Paragraphe,
    variete: z.enum(VARIETES).optional(), masque: Masque, copieDe: CopieDe }).strict()).min(1).max(9) }).strict();

/** contenu/site/partages/livraison.json — l'en-tête et les trois étapes (accueil, particuliers). */
export const Livraison = z.object({ schema: z.literal(1), type: z.literal("livraison"), nom: Libelle, ...entete,
  forme: Forme.optional(),
  accroche: Libelle,
  etapes: z.array(z.object({ id: Id, titre: Libelle, texte: Phrase, picto: Picto, masque: Masque }).strict()).length(3) }).strict();

/** contenu/site/partages/grille-livraison.json — retrait, tournée, France (accueil, particuliers, pros). Le tarif : publiques.json. */
export const GrilleLivraison = z.object({ schema: z.literal(1), type: z.literal("grille-livraison"), nom: Libelle,
  retrait: z.object({ titre: Libelle, adresse: Adresse, horaires: Adresse, pied: Libelle }).strict(),
  tournee: z.object({ titre: Libelle,
    villes: z.array(z.object({ id: Id, titre: Libelle, texte: Adresse }).strict()).min(1).max(4) }).strict(),
  france: z.object({ titre: Libelle, sousTitre: Libelle, paragraphes: paragraphes(Phrase),
    pied: z.object({ texte: Libelle, lien: Lien }).strict() }).strict(),
}).strict();

/** contenu/site/partages/envie-de-gouter.json — accueil, contact, myconautes, particuliers. */
export const Appel = z.object({ schema: z.literal(1), type: z.literal("appel"), nom: Libelle,
  forme: Forme.optional(),
  titre: Titre, description: Phrase, image: Image, boutons: z.array(BoutonId).length(2) }).strict();

/* ── 5. Le lot L3 : le bloc contact et la page /contact ─────────── */

/** contenu/site/partages/contact.json — accueil, pros, myconautes, contact. L'intro est dans le fichier de chaque page. */
export const Contact = z.object({ schema: z.literal(1), type: z.literal("contact"), nom: Libelle, ...entete,
  forme: Forme.optional(),
  // Les libellés du formulaire (R4) : leur texte seul. Les champs, leur nom, leur ordre restent dans le code.
  formulaire: z.object({ nom: Libelle, email: Libelle, telephone: Libelle, codePostal: Libelle,
    aideCodePostal: Phrase, message: Libelle }).strict(),
  image: Image }).strict();

/** contenu/site/pages/contact.json — l'intro du contact ; le consentement plus long reste dans la page (R3). */
export const PageContact = z.object({ schema: z.literal(1), type: z.literal("page-contact"), page: z.literal("/contact"),
  nom: Libelle, meta: Meta, ...reglagesPage, contact: IntroContact }).strict();

/* ── 6. Le lot L4 : la page particuliers ───────────────────────── */

/** Un bouton à id dont le lien ne s'édite pas ; une carte titre + texte + image. */
const CarteOffre = z.object({ id: Id, titre: Libelle, texte: Phrase, image: Image,
  boutons: z.array(BoutonId).min(1).max(2), masque: Masque }).strict();
/** Un conseil : titre, texte, picto. */
const Conseil = z.object({ id: Id, titre: Libelle, texte: Phrase, picto: Picto, masque: Masque, copieDe: CopieDe }).strict();

/** contenu/site/pages/particuliers.json — haut de page, l'offre, la culture maison. */
export const PageParticuliers = z.object({ schema: z.literal(1), type: z.literal("page-particuliers"),
  page: z.literal("/particuliers"), nom: Libelle, meta: Meta, ...reglagesPage,
  haut: z.object({ titre: Titre, bandeau: Image, paragraphes: paragraphes(Paragraphe),
    boutons: z.array(BoutonId).length(2), ...formeBloc }).strict(),
  offre: z.object({ ...entete, cartes: z.array(CarteOffre).length(3), ...formeBloc }).strict(),
  culture: z.object({ titre: Titre, texte: Paragraphe, image: Image, conseils: z.array(Conseil).min(1).max(6),
    ...formeBloc }).strict(),
}).strict();

/* ── 7. Le lot L5 : les pages pros et myconautes ───────────────── */

/** Une liste à pictos (avantages, conseils) : titre, texte, picto (pas 5, I5). */
const ListePictos = (max: number) => z.object({ ...entete,
  elements: z.array(z.object({ id: Id, titre: Libelle, texte: Phrase, picto: Picto, masque: Masque, copieDe: CopieDe }).strict())
    .min(1).max(max), ...formeBloc }).strict();
/** « Envie de goûter ? » propre à une page (ses mots diffèrent du fichier partagé) : même forme que Appel. */
const AppelPage = z.object({ titre: Titre, description: Phrase, image: Image, boutons: z.array(BoutonId).length(2),
  ...formeBloc }).strict();

/** contenu/site/pages/pros.json — haut, avantages, conseils, intro du contact, son « Envie de goûter ? ». */
export const PagePros = z.object({ schema: z.literal(1), type: z.literal("page-pros"), page: z.literal("/pros"),
  nom: Libelle, meta: Meta, ...reglagesPage,
  haut: z.object({ titre: Titre, bandeau: Image, paragraphes: paragraphes(Paragraphe),
    boutons: z.array(BoutonId).length(2), ...formeBloc }).strict(),
  avantages: ListePictos(9),
  conseils: ListePictos(6),
  contact: IntroContact,
  envieDeGouter: AppelPage,
}).strict();

/** contenu/site/pages/myconautes.json — haut, l'aventure, les valeurs, intro du contact. Le certificat : dans le code (R3). */
export const PageMyconautes = z.object({ schema: z.literal(1), type: z.literal("page-myconautes"), page: z.literal("/myconautes"),
  nom: Libelle, meta: Meta, ...reglagesPage,
  haut: z.object({ titre: Titre, bandeau: Image, ...formeBloc }).strict(),
  aventure: z.object({ ...entete, image: Image, paragraphes: paragraphes(Paragraphe),
    boutons: z.array(BoutonId).length(2), ...formeBloc }).strict(),
  valeurs: z.object({ ...entete, texte: Paragraphe,
    elements: z.array(z.object({ id: Id, titre: Libelle, texte: Phrase, picto: Picto, masque: Masque, copieDe: CopieDe }).strict())
      .min(1).max(8), ...formeBloc }).strict(),
  contact: IntroContact,
}).strict();

/* ── 8. Le lot L6 : la page agriculteurs, et les mots du calculateur de devis ──────── */

/** Une espèce du catalogue substrat : couleur et code de variété restent dans le code (par id) ; la photo, ici (pas 5). */
const Espece = z.object({ id: Id, nom: Libelle, latin: Libelle, texte: Phrase,
  reperes: z.array(z.object({ id: Id, texte: Libelle }).strict()).length(3), etiquette: Libelle.optional(),
  image: Image, masque: Masque, copieDe: CopieDe }).strict();
/** Une formule (commande d'essai, programme, au long cours) : titre, poids, texte, photo. */
const Formule = z.object({ id: Id, titre: Libelle, poids: Libelle, texte: Phrase, image: Image, bouton: Bouton,
  masque: Masque }).strict();
/** Les libellés du formulaire de devis (R4) : « Envoyer », le consentement et les messages restent dans le code. */
const FormulaireDevis = z.object({ nom: Libelle, email: Libelle, telephone: Libelle, aideTelephone: Phrase,
  codePostal: Libelle, aideCodePostal: Phrase, especes: Libelle, volume: Libelle, message: Libelle }).strict();

/** contenu/site/pages/agriculteurs.json — haut, pourquoi nous, espèces, étapes, fiches, formules, devis, « Une question ? ». */
export const PageAgriculteurs = z.object({ schema: z.literal(1), type: z.literal("page-agriculteurs"),
  page: z.literal("/agriculteurs"), nom: Libelle, meta: Meta, ...reglagesPage,
  haut: z.object({ titre: Titre, bandeau: Image, ...formeBloc }).strict(),
  pourquoi: z.object({ ...entete, paragraphes: paragraphes(Paragraphe), boutons: z.array(BoutonId).length(2),
    ...formeBloc }).strict(),
  especes: z.object({ ...entete, texte: Paragraphe, elements: z.array(Espece).min(1).max(9), ...formeBloc }).strict(),
  etapes: z.object({ ...entete, image: Image,
    elements: z.array(z.object({ id: Id, titre: Libelle, texte: Phrase, masque: Masque, copieDe: CopieDe }).strict())
      .min(1).max(6), ...formeBloc }).strict(),
  fiches: z.object({ ...entete, texte: Paragraphe,
    elements: z.array(z.object({ id: Id, titre: Libelle, texte: Phrase, lienTexte: Libelle, lien: Lien, masque: Masque,
      copieDe: CopieDe }).strict()).min(1).max(8), ...formeBloc }).strict(),
  formules: z.object({ ...entete, elements: z.array(Formule).length(3), ...formeBloc }).strict(),
  devis: z.object({ ...entete, intro: Paragraphe, formulaire: FormulaireDevis, ...formeBloc }).strict(),
  question: AppelPage,
}).strict();

/**
 * Pas 9 (brief rendu/19 § 4.1) : les phrases que le navigateur écrit, clés fermées (devis.ts), variables contrôlées
 * (R20), aucune donnée (R18). Texte simple : le script les pose par textContent.
 */
const MessagesDevis = z.object(Object.fromEntries(Object.entries(VARIABLES_DEVIS).map(([section, cles]) =>
  [section, z.object(Object.fromEntries(Object.keys(cles).map((c) => [c, z.string().min(1).max(MAX_MESSAGE)]))).strict()],
))).strict().superRefine((m, ctx) => {
  for (const e of verifierMessagesDevis(m)) ctx.addIssue({ code: "custom", message: e });
});

/**
 * contenu/site/partages/devis.json — les mots du gabarit du calculateur (éteint) : sans fiche d'édition tant qu'il
 * est éteint (rien ne s'y constaterait en ligne). Ses lignes de fiche arrivent avec son ouverture.
 * `confirmationAppel` : le message après l'envoi des deux formulaires de demande (devis, grille), verrouillé (R4).
 */
export const Devis = z.object({ schema: z.literal(1), type: z.literal("devis"), nom: Libelle,
  intro: Paragraphe, chargement: Libelle, repli: Phrase, confirmationAppel: Phrase,
  demande: z.object({ varietes: Libelle, livraison: Libelle, domicile: Libelle, codePostal: Libelle, retrait: Libelle,
    rythme: Libelle, rythmes: z.array(z.object({ id: Id, texte: Libelle }).strict()).min(1).max(12),
    coordonnees: Libelle, nom: Libelle, structure: Libelle, facultatif: Libelle, email: Libelle, aideEmail: Phrase,
    telephone: Libelle, aideTelephone: Phrase, message: Libelle, envoyer: Libelle }).strict(),
  code: z.object({ titre: Libelle, libelle: Libelle, confirmer: Libelle, pasRecu: Phrase, renvoyer: Libelle,
    dernier: Phrase, corriger: Libelle }).strict(),
  messages: MessagesDevis,
}).strict();

/* ── 9. Le lot L7 : l'en-tête et le pied, sur les 15 pages ────────── */

/** Un lien de menu ou de pied : son texte s'édite ; son adresse, non (verrouillée, R57). */
const LienMenu = z.object({ id: Id, texte: Libelle, lien: Lien }).strict();
/** Le texte lu par un lecteur d'écran (aria-label) : dans contenu/, hors fiche (comme les textes alternatifs, pas 5). */
const Aria = texte(REGLES.alt);

/** contenu/site/partages/entete.json — le haut de page des 15 pages. Le menu mobile relit les mêmes mots. */
export const Entete = z.object({ schema: z.literal(1), type: z.literal("entete"), nom: Libelle,
  logo: z.object({ alt: Alt, lienAccueil: Aria }).strict(),
  menu: z.array(LienMenu).min(1).max(6),
  commander: Bouton,
  mobile: z.object({ ouvrir: Aria, fermer: Aria }).strict(),
}).strict();

/** Une colonne du pied : un titre et ses liens. La classe des liens vient du composant (par colonne). */
const ColonnePied = z.object({ titre: Libelle, liens: z.array(LienMenu).min(1).max(6) }).strict();
/** contenu/site/partages/pied.json — le bas de page des 15 pages. « © année … SCEA … » reste dans le code (R3). */
export const Pied = z.object({ schema: z.literal(1), type: z.literal("pied"), nom: Libelle,
  logo: ImageAlt,
  texte: Paragraphe,
  jeSuis: ColonnePied, jeCommande: ColonnePied, jExplore: ColonnePied,
  // Les liens vers les pages légales : leur texte dans contenu/, sans fiche (pages verrouillées, R3).
  legal: z.array(LienMenu).length(4),
}).strict();

/**
 * contenu/site/partages/aide-europe.json — la mention obligatoire de l'aide FEADER : la bande au-dessus du bas de page et
 * la section des mentions légales. Sans fiche (obligation de publicité) : elle se change par une session.
 */
export const AideEurope = z.object({ schema: z.literal(1), type: z.literal("aide-europe"), nom: Libelle,
  logos: ImageAlt, resume: Phrase, lien: Libelle, titre: Libelle,
  paragraphes: z.array(z.object({ id: Id, texte: Phrase }).strict()).min(1).max(4) }).strict();

/* ── 10. Le lot L8 (pas 11) : la 404 et les pages substrat ─────────── */

/** Un bouton dont l'adresse reste dans le code, rangée par id (404 : avec la barre finale d'aujourd'hui). */
const BoutonTexte = z.object({ id: Id, texte: Libelle }).strict();

/**
 * contenu/site/pages/404.json — la page introuvable. Son titre et sa description pour Google sont ici sans fiche
 * (`noindex` : personne ne la trouve dans Google). Les adresses des boutons et des cartes restent dans la page.
 */
export const Page404 = z.object({ schema: z.literal(1), type: z.literal("page-404"), page: z.literal("/404"), nom: Libelle,
  meta: Meta,
  haut: z.object({ etiquette: Libelle, titre: Titre, phrase: Phrase,
    boutons: z.array(BoutonTexte).length(2),
    cartes: z.array(z.object({ id: Id, etiquette: Libelle, texte: Libelle }).strict()).length(3) }).strict(),
}).strict();

/*
 * Les types de blocs longs (brief 21 § 4.1) : des briques, réutilisées par les quatre pages substrat. Le balisage (classes,
 * ordre) reste dans la page ; chaque mot vient d'ici, par un chemin d'id (03 § 9). Aucun réglage de forme, aucun masque,
 * aucune liste qui bouge au pas 11 (06 § 5). Les données structurées de produit restent dans le code (R63) ; la FAQ, ici,
 * est lue par la page ET par ses données structurées (R62).
 */
const Long = texte(REGLES.long);
const Cellule = texte(REGLES.cellule);
const TitreLong = texte(REGLES.titreLong);
/** Un paragraphe long à id ; `accroche` : les mots en gras du début, dans leur propre balise (« Un exemple concret — »). */
const ParaLong = z.object({ id: Id, accroche: Cellule.optional(), texte: Long }).strict();
const parasLongs = (max = 6) => z.array(ParaLong).min(1).max(max);
/** L'en-tête d'une section : l'étiquette en capitales, le titre (son italique se met en valeur). */
const enteteLong = { etiquette: Libelle, titre: TitreLong };
/** Un tableau à deux colonnes : en-têtes, lignes nom / valeur. */
const Tableau = z.object({ entetes: z.object({ nom: Cellule, valeur: Cellule }).strict(),
  lignes: z.array(z.object({ id: Id, nom: Cellule, valeur: Cellule }).strict()).min(1).max(16) }).strict();
/** Un chiffre mis en avant : étiquette, valeur, une ligne. */
const Chiffre = z.object({ id: Id, etiquette: Libelle, valeur: Libelle, texte: Cellule }).strict();
/** Une question de la FAQ d'une page : la question, une citation facultative, les paragraphes de la réponse. */
const QuestionPage = z.object({ id: Id, question: texte(REGLES.question), citation: Long.optional(),
  paragraphes: parasLongs(4) }).strict();
/** La FAQ d'une page substrat (R62 : la page et ses données structurées la lisent toutes deux). */
const FaqPage = z.object({ ...enteteLong, questions: z.array(QuestionPage).min(1).max(12) }).strict();
/** Le haut d'une page longue (ancienne charte) : étiquette, titre, description, deux boutons (adresses dans la page). */
const BoutonLong = z.object({ id: Id, texte: Libelle, texteDevis: Libelle.optional() }).strict();
const HautLong = z.object({ etiquette: Libelle, titre: TitreLong, description: Paragraphe,
  boutons: z.array(BoutonLong).min(1).max(2) }).strict();
/** L'appel du bas (CTASection) : titre, description, deux boutons (adresses dans la page). */
const AppelLong = z.object({ titre: TitreLong, description: Phrase, boutons: z.array(BoutonTexte).length(2) }).strict();
/** Le titre et la description pour Google d'une page longue ; `descriptionDevis` : celle du calculateur allumé (sans fiche). */
const MetaLong = z.object({ titre: texte(REGLES.titrePage), description: texte(REGLES.descriptionPage),
  descriptionDevis: texte(REGLES.descriptionPage).optional() }).strict();
const entetePageLong = (type: string, page: string) => ({ schema: z.literal(1), type: z.literal(type), page: z.literal(page),
  nom: Libelle, meta: MetaLong, haut: HautLong });

/**
 * contenu/site/pages/substrat-pleurote-pro.json — la page qui vend le plus (brief 21 § 2 n° 4). Les mots des deux états du
 * calculateur (`DEVIS_ACTIF`) : ceux de l'état allumé (`…Devis`, `grilleDevis`) sont sans fiche tant qu'il est éteint.
 */
export const PageSubstratPleurote = z.object({ ...entetePageLong("page-substrat-pleurote", "/substrat-pleurote-pro"),
  ballot: z.object({ ...enteteLong, paragraphes: parasLongs() }).strict(),
  positionnement: z.object({ ...enteteLong, citation: Long, paragraphes: parasLongs() }).strict(),
  process: z.object({ ...enteteLong, paragraphes: parasLongs(),
    encadre: z.object({ titre: TitreLong, paragraphes: parasLongs() }).strict() }).strict(),
  phase: z.object({ ...enteteLong, citation: Long, paragraphes: parasLongs(), citationFin: Long }).strict(),
  rendement: z.object({ ...enteteLong, paragraphes: parasLongs(), tableau: Tableau }).strict(),
  varietes: z.object({ ...enteteLong,
    gris: z.object({ titre: TitreLong, paragraphes: parasLongs() }).strict(),
    hybride: z.object({ titre: TitreLong, texte: Long }).strict(),
    encadre: z.object({ etiquette: Libelle, texte: Long }).strict(),
    hericium: Long }).strict(),
  profils: z.object({ ...enteteLong, cartes: z.array(z.object({ id: Id, etiquette: Libelle, titre: TitreLong, texte: Long,
    conseil: z.object({ titre: Cellule, citation: Long }).strict().optional() }).strict()).length(3) }).strict(),
  circuit: z.object({ ...enteteLong, paragraphes: parasLongs() }).strict(),
  cycle: z.object({ ...enteteLong, paragraphes: parasLongs() }).strict(),
  commande: z.object({ ...enteteLong, chiffres: z.array(Chiffre).length(3), paragraphes: parasLongs(),
    gros: z.object({ texte: Long, texteDevis: Long }).strict(), cgv: Long }).strict(),
  grille: z.object({ ...enteteLong, paragraphes: parasLongs(),
    formulaire: z.object({ nom: Libelle, email: Libelle, telephone: Libelle, aideTelephone: Phrase, varietes: Libelle,
      volume: Libelle, codePostal: Libelle, aideCodePostal: Phrase }).strict() }).strict(),
  grilleDevis: z.object({ ...enteteLong, texte: Long }).strict(),
  certification: z.object({ ...enteteLong, citation: Long, paragraphes: parasLongs() }).strict(),
  faq: FaqPage,
  devis: z.object({ ...enteteLong, texte: Long, texteDevis: Long, boutons: z.array(BoutonTexte).length(2) }).strict(),
  appel: AppelLong,
}).strict();

/** contenu/site/pages/substrat-eryngii-panicaut.json — la deuxième page substrat (brief 21 § 2 n° 4). */
export const PageSubstratEryngii = z.object({ ...entetePageLong("page-substrat-eryngii", "/substrat-eryngii-panicaut"),
  presentation: z.object({ ...enteteLong, citation: Long, intro: Long,
    noms: z.object({ etiquette: Libelle, texte: Long }).strict(), paragraphes: parasLongs() }).strict(),
  choix: z.object({ ...enteteLong, citation: Long, paragraphes: parasLongs() }).strict(),
  caracteristiques: z.object({ ...enteteLong, citation: Long, paragraphes: parasLongs(), chiffres: z.array(Chiffre).length(4),
    commande: Long }).strict(),
  rendement: z.object({ ...enteteLong, citation: Long, paragraphes: parasLongs(), tableau: Tableau, densite: Long }).strict(),
  hygiene: z.object({ ...enteteLong,
    moucherons: z.object({ titre: TitreLong, paragraphes: parasLongs() }).strict(),
    erreurs: z.object({ titre: TitreLong, liste: parasLongs(10) }).strict() }).strict(),
  profils: z.object({ ...enteteLong, cartes: z.array(z.object({ id: Id, titre: TitreLong, texte: Long }).strict()).length(2),
    approche: Long, citation: Long, essai: Long, bonus: z.object({ accroche: Cellule, texte: Long }).strict() }).strict(),
  commande: z.object({ ...enteteLong, paragraphes: parasLongs(), cgv: Long }).strict(),
  faq: FaqPage,
  devis: z.object({ ...enteteLong, texte: Long, boutons: z.array(BoutonTexte).length(2) }).strict(),
  appel: AppelLong,
}).strict();

/** contenu/site/pages/substrat-hericium-pro.json — la troisième page substrat (brief 21 § 2 n° 4). */
const ChiffreCourt = z.object({ id: Id, etiquette: Libelle, valeur: Libelle }).strict();
export const PageSubstratHericium = z.object({ ...entetePageLong("page-substrat-hericium", "/substrat-hericium-pro"),
  dispo: z.object({ texte: Long, question: Long }).strict(),
  presentation: z.object({ ...enteteLong, citation: Long, bref: Long, intro: Long,
    noms: z.object({ etiquette: Libelle, texte: Long }).strict(), choix: Long, citationFrais: Long, precision: Long }).strict(),
  methode: z.object({ ...enteteLong, citation: Long, paragraphes: parasLongs(),
    cartes: z.array(z.object({ id: Id, titre: TitreLong, texte: Long }).strict()).length(2),
    encadre: z.object({ accroche: Cellule, texte: Long }).strict(),
    gravite: z.object({ titre: TitreLong, paragraphes: parasLongs() }).strict() }).strict(),
  caracteristiques: z.object({ ...enteteLong, paragraphes: parasLongs(), chiffres: z.array(ChiffreCourt).length(4),
    aspect: z.object({ titre: TitreLong, texte: Long }).strict() }).strict(),
  rendement: z.object({ ...enteteLong, paragraphes: parasLongs(), tableau: Tableau, fenetre: Long }).strict(),
  forme: z.object({ ...enteteLong, paragraphes: parasLongs() }).strict(),
  cas: z.object({ ...enteteLong, citation: Long, paragraphes: parasLongs() }).strict(),
  saison: z.object({ ...enteteLong, paragraphes: parasLongs() }).strict(),
  livraison: z.object({ ...enteteLong, paragraphes: parasLongs(), cgv: Long }).strict(),
  faq: FaqPage,
  interet: z.object({ ...enteteLong, texte: Long, boutons: z.array(BoutonTexte).length(2) }).strict(),
  appel: AppelLong,
}).strict();

/**
 * contenu/site/pages/substrat-incube-pret-fructifier.json — la page de pédagogie (brief 21 § 2 n° 4). Pas de FAQ ; un seul
 * bouton en haut et en bas.
 */
export const PageSubstratIncube = z.object({ ...entetePageLong("page-substrat-incube", "/substrat-incube-pret-fructifier"),
  raccourci: z.object({ titre: TitreLong, texte: Long, liste: parasLongs(), suite: Long }).strict(),
  phases: z.object({ ...enteteLong, texte: Long,
    liste: z.array(z.object({ id: Id, etiquette: Libelle, texte: Long }).strict()).length(3), concretement: Long }).strict(),
  choc: z.object({ ...enteteLong, citation: Long, paragraphes: parasLongs() }).strict(),
  gain: z.object({ ...enteteLong, texte: Long, liste: parasLongs(8), retour: Long }).strict(),
  variantes: z.object({ ...enteteLong, texte: Long,
    cartes: z.array(z.object({ id: Id, etiquette: Libelle, titre: TitreLong, texte: Long, lien: Libelle }).strict()).length(3) }).strict(),
  appel: z.object({ titre: TitreLong, description: Phrase, boutons: z.array(BoutonTexte).length(1) }).strict(),
}).strict();

/** Les mentions permises sur une carte de gamme : une liste fermée, la même qu'en base (pas 8). */
export const MENTIONS_FRAIS = ["Bientôt de retour !"] as const;
/**
 * contenu/donnees/publiques.json — copie de la base (R98, pas 8) : le tarif de tournée et les mentions des variétés
 * vivent en base ; seule la publication de la copie par l'atelier écrit ce fichier (`verrou: "base"`).
 */
const Prix = z.string().regex(/^[0-9]+,[0-9]{2}€$/);
export const Publiques = z.object({ schema: z.literal(1), verrou: z.literal("base"),
  tournee: z.object({ particuliers: Prix, pros: Prix }).strict(),
  mentions: z.object({ frais: z.partialRecord(z.enum(VARIETES), z.enum(MENTIONS_FRAIS)) }).strict(),
}).strict();

export type Liens = z.infer<typeof Liens>;
export type PageAccueil = z.infer<typeof PageAccueil>;
export type Gamme = z.infer<typeof Gamme>;
export type Livraison = z.infer<typeof Livraison>;
export type GrilleLivraison = z.infer<typeof GrilleLivraison>;
export type Appel = z.infer<typeof Appel>;
export type Publiques = z.infer<typeof Publiques>;
export type Faq = z.infer<typeof Faq>;
export type Contact = z.infer<typeof Contact>;
export type PageContact = z.infer<typeof PageContact>;
export type PageParticuliers = z.infer<typeof PageParticuliers>;
export type PagePros = z.infer<typeof PagePros>;
export type PageMyconautes = z.infer<typeof PageMyconautes>;
export type AppelPage = z.infer<typeof AppelPage>;
export type PageAgriculteurs = z.infer<typeof PageAgriculteurs>;
export type Devis = z.infer<typeof Devis>;
export type Entete = z.infer<typeof Entete>;
export type Pied = z.infer<typeof Pied>;
export type AideEurope = z.infer<typeof AideEurope>;
export type Page404 = z.infer<typeof Page404>;
export type PageSubstratPleurote = z.infer<typeof PageSubstratPleurote>;
export type PageSubstratEryngii = z.infer<typeof PageSubstratEryngii>;
export type PageSubstratHericium = z.infer<typeof PageSubstratHericium>;
export type PageSubstratIncube = z.infer<typeof PageSubstratIncube>;

/** Chaque fichier de contenu/ et son schéma. Un fichier absent de cette liste est refusé. */
export const FICHIERS = {
  "site/partages/liens.json": Liens,
  "site/partages/faq.json": Faq,
  "site/pages/accueil.json": PageAccueil,
  "site/partages/gamme.json": Gamme,
  "site/partages/livraison.json": Livraison,
  "site/partages/grille-livraison.json": GrilleLivraison,
  "site/partages/envie-de-gouter.json": Appel,
  "site/partages/contact.json": Contact,
  "site/pages/contact.json": PageContact,
  "site/pages/particuliers.json": PageParticuliers,
  "site/pages/pros.json": PagePros,
  "site/pages/myconautes.json": PageMyconautes,
  "site/pages/agriculteurs.json": PageAgriculteurs,
  "site/partages/devis.json": Devis,
  "site/partages/entete.json": Entete,
  "site/partages/pied.json": Pied,
  "site/partages/aide-europe.json": AideEurope,
  "site/pages/404.json": Page404,
  "site/pages/substrat-pleurote-pro.json": PageSubstratPleurote,
  "site/pages/substrat-eryngii-panicaut.json": PageSubstratEryngii,
  "site/pages/substrat-hericium-pro.json": PageSubstratHericium,
  "site/pages/substrat-incube-pret-fructifier.json": PageSubstratIncube,
  "donnees/publiques.json": Publiques,
} as const;

/** Les messages d'erreur, en français. */
export const enFrancais = z.locales.fr().localeError;
