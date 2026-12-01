/**
 * Pas 6 (brief 17 § 4.4 à § 4.9) : la forme de chaque bloc, et ce qu'on peut faire de ses listes.
 *
 * Une seule table, lue par trois lecteurs :
 *   - le composant du bloc (`formeDe`, src/contenu/forme.ts) : la classe de chaque réglage ;
 *   - la fiche d'édition (`formes`, edition.ts) : les réglages offerts, leur liste, le cran « actuel » ;
 *   - scripts/champ.mjs : un geste « regler », « origine », « deplacer », « ajouter » n'est permis que là.
 *
 * `defaut` est la classe que le composant écrivait avant le pas 6, au caractère près (la forme absente est la forme
 * d'aujourd'hui). `actuel` est le cran qui rend la même chose (absent si aucun cran ne la rend : titre du contact).
 * Un bloc partagé dont une page passait ses classes (K15) a ses défauts page par page (`parPage`).
 * Chaque classe est écrite en toutes lettres (R95) : Tailwind lit ce fichier.
 */
import type { Fond, Reglage } from "./formes.ts";

export type DeclReglage = { defaut: string; actuel?: string };
export type DeclListe = {
  /** Le nom de la liste pour Aline (« Cartes »), et celui d'un élément (« carte »). */
  libelle: string;
  element: string;
  /** Le champ qui nomme un élément dans le panneau (« texte », « question »). */
  champ: string;
  /** Un élément se masque (R51), sauf le dernier visible. */
  masque?: true;
  /** Un élément se duplique, dans les bornes du schéma (R52). */
  ajouter?: true;
  /** Le nombre de colonnes de la grille : un nombre d'éléments visibles qui n'en est pas un multiple est signalé (R58). */
  grille?: number;
};
export type DeclBloc = {
  /** Le fichier de contenu/, et le chemin du bloc dans ce fichier ("" : le fichier entier, un bloc partagé). */
  fichier: string;
  chemin: string;
  /** Le composant (src/components/) ou la page (src/pages/) qui le rend : `npm run verifier` y cherche chaque réglage. */
  composant: string;
  /** Les pages qui le montrent (chemins). */
  pages: string[];
  /** Le fond sous le titre (R31). */
  fond: Fond;
  /** R50 : le premier bloc de ces pages (il porte le titre principal) ne se masque pas. */
  premier?: string[];
  /** R3 : le bloc porte la certification bio (logos, numéro), verrouillée : il ne se masque pas (lot F1b). */
  verrou?: true;
  /** R59 : un formulaire. Le masquer demande une confirmation ; il ne se duplique pas. */
  formulaire?: true;
  /** R30 : le titre garde sa couleur, quel que soit l'accent (contact : cacao ; appel : violet). */
  sansAccent?: true;
  /** Un bloc partagé : il se règle partout, ou seulement sur une page (`ici.<nom>` du fichier de la page, R54). */
  partage?: true;
  /** L'ancre (id) du bloc, page par page : un lien qui la vise empêche de le masquer (R56). */
  ancres?: Record<string, string>;
  reglages: Partial<Record<Reglage, DeclReglage>>;
  parPage?: Record<string, Partial<Record<Reglage, DeclReglage>>>;
  /** Ses listes, par clé de fiche (« univers.cartes », « rubriques[].questions ») : leur ordre se change toujours. */
  listes?: Record<string, DeclListe>;
};

/* Les classes d'aujourd'hui qui reviennent souvent. */
const ESP_NORMAL = { defaut: "py-14 md:py-20", actuel: "normal" };
const TITRE_L = { defaut: "text-[clamp(2.2rem,5vw,4.2rem)]", actuel: "l" };
const TITRE_M = { defaut: "text-[clamp(2rem,5vw,4rem)]", actuel: "m" };
const SOUS_S = { defaut: "text-[clamp(1.6rem,3vw,2.2rem)]", actuel: "s" };
const VIOLET = { defaut: "text-violet" };
const CACAO = { defaut: "text-cacao" };
const GAUCHE_VIDE = { defaut: "", actuel: "gauche" };
const PLEINE_VIDE = { defaut: "", actuel: "pleine" };
const COLONNE = { defaut: "max-w-md", actuel: "colonne" };
const LARGE = { defaut: "max-w-3xl", actuel: "large" };
const ANIS = { defaut: "text-anis" };
const TITRE_XXL = { defaut: "text-[clamp(2.4rem,6.5vw,5.5rem)]", actuel: "xxl" };
const CENTRE = { defaut: "justify-center", actuel: "centre" };
/** Les paragraphes d'un bloc : leur ordre seul (ils ne se masquent pas, § 4.11 n° 6). */
const PARAGRAPHES: DeclListe = { libelle: "Paragraphes", element: "paragraphe", champ: "texte" };
/** « Envie de goûter ? » (le partagé, et ceux de /pros et /agriculteurs) : texte à gauche depuis le patch du 25/07. */
const APPEL: Partial<Record<Reglage, DeclReglage>> = {
  "titre.taille": { defaut: "text-[clamp(2.4rem,5.5vw,4.5rem)]", actuel: "xl" },
  "titre.couleur": VIOLET,
  "texte.alignement": { defaut: "md:text-left", actuel: "gauche" },
  "texte.largeur": COLONNE,
  "boutons.alignement": { defaut: "md:justify-start", actuel: "gauche" },
};

export const BLOCS: Record<string, DeclBloc> = {
  /* ── L'accueil ─────────────────────────────────────────────────── */
  hero: {
    fichier: "site/pages/accueil.json", chemin: "/hero", composant: "Hero.astro", pages: ["/"], fond: "creme",
    premier: ["/"],
    reglages: {
      "titre.taille": { defaut: "text-[clamp(2.6rem,7.5vw,6.5rem)]", actuel: "affiche" },
      "titre.couleur": VIOLET,
      "accroche.casse": { defaut: "uppercase", actuel: "capitales" },
      "texte.taille": { defaut: "text-base md:text-lg", actuel: "grand" },
      "texte.largeur": COLONNE,
      "boutons.alignement": GAUCHE_VIDE,
    },
    listes: { "hero.paragraphes": { libelle: "Paragraphes", element: "paragraphe", champ: "texte" } },
  },
  univers: {
    fichier: "site/pages/accueil.json", chemin: "/univers", composant: "UniversAccueil.astro", pages: ["/"], fond: "creme",
    ancres: { "/": "univers" },
    reglages: {
      "bloc.espacement": ESP_NORMAL,
      "titre.taille": TITRE_L,
      "titre.couleur": VIOLET,
      "sousTitre.taille": SOUS_S,
      "texte.alignement": GAUCHE_VIDE,
      "texte.largeur": PLEINE_VIDE,
      "boutons.alignement": { defaut: "justify-center", actuel: "centre" },
    },
    listes: {
      "univers.paragraphes": { libelle: "Paragraphes", element: "paragraphe", champ: "texte" },
      "univers.cartes": { libelle: "Cartes", element: "carte", champ: "texte", masque: true, grille: 3 },
    },
  },
  explorateurs: {
    fichier: "site/pages/accueil.json", chemin: "/explorateurs", composant: "ExplorateursAccueil.astro", pages: ["/"],
    fond: "creme", ancres: { "/": "about" },
    reglages: {
      "bloc.espacement": ESP_NORMAL,
      "titre.taille": TITRE_L,
      "titre.couleur": VIOLET,
      "texte.alignement": { defaut: "text-right", actuel: "droite" },
      "texte.largeur": COLONNE,
    },
    listes: { "explorateurs.paragraphes": { libelle: "Paragraphes", element: "paragraphe", champ: "texte" } },
  },

  /* ── Les blocs partagés ────────────────────────────────────────── */
  gamme: {
    fichier: "site/partages/gamme.json", chemin: "", composant: "GammeSection.astro", pages: ["/", "/pros", "/myconautes"],
    fond: "creme", partage: true, ancres: { "/": "gamme", "/pros": "gamme" },
    reglages: {
      "bloc.espacement": ESP_NORMAL,
      "titre.taille": TITRE_L,
      "titre.couleur": VIOLET,
      "sousTitre.taille": SOUS_S,
      "texte.alignement": GAUCHE_VIDE,
      "texte.largeur": PLEINE_VIDE,
    },
    parPage: { "/pros": { "titre.couleur": CACAO } },
    listes: { cartes: { libelle: "Cartes", element: "carte", champ: "titre", masque: true, ajouter: true, grille: 3 } },
  },
  livraison: {
    fichier: "site/partages/livraison.json", chemin: "", composant: "LivraisonEtapes.astro", pages: ["/", "/particuliers"],
    fond: "creme", partage: true, ancres: { "/": "livraison" },
    reglages: {
      "bloc.espacement": ESP_NORMAL,
      "titre.taille": TITRE_L,
      "titre.couleur": VIOLET,
      "sousTitre.taille": SOUS_S,
      "accroche.police": { defaut: "font-title", actuel: "titre" },
      "accroche.taille": { defaut: "text-[clamp(1.6rem,3.5vw,2.8rem)]", actuel: "xs" },
      "accroche.alignement": { defaut: "md:text-right" },
    },
    parPage: { "/particuliers": { "bloc.espacement": { defaut: "py-12 md:py-16", actuel: "serre" }, "titre.taille": TITRE_M } },
    listes: { etapes: { libelle: "Étapes", element: "étape", champ: "titre", masque: true, grille: 3 } },
  },
  faq: {
    fichier: "site/partages/faq.json", chemin: "", composant: "FaqCommune.astro",
    pages: ["/", "/particuliers", "/pros", "/myconautes"], fond: "creme", partage: true, ancres: { "/": "faq" },
    reglages: {
      "bloc.espacement": ESP_NORMAL,
      "titre.taille": TITRE_M,
      "titre.couleur": VIOLET,
      "sousTitre.taille": SOUS_S,
    },
    parPage: { "/pros": { "titre.couleur": CACAO } },
    listes: {
      rubriques: { libelle: "Rubriques", element: "rubrique", champ: "titre", masque: true },
      "rubriques[].questions": { libelle: "Questions", element: "question", champ: "question", masque: true, ajouter: true },
    },
  },
  contact: {
    fichier: "site/partages/contact.json", chemin: "", composant: "ContactSection.astro",
    pages: ["/", "/pros", "/myconautes", "/contact"], fond: "creme", partage: true, formulaire: true, sansAccent: true,
    premier: ["/contact"], ancres: { "/": "contact", "/pros": "contact", "/myconautes": "contact", "/contact": "contact" },
    reglages: {
      "bloc.espacement": ESP_NORMAL,
      // La huitième taille de titre (03 § 6) : aucun cran ne la rend, elle reste sa forme d'origine.
      "titre.taille": { defaut: "text-[clamp(2.2rem,5vw,4rem)]" },
      "titre.couleur": CACAO,
      "sousTitre.taille": SOUS_S,
    },
  },
  "envie-de-gouter": {
    fichier: "site/partages/envie-de-gouter.json", chemin: "", composant: "EnvieDeGouter.astro",
    pages: ["/", "/contact", "/myconautes", "/particuliers"], fond: "creme", partage: true, sansAccent: true,
    reglages: APPEL,
  },
  // « Envie de goûter ? » propre à une page (mots différents, même composant).
  "pros-envie-de-gouter": {
    fichier: "site/pages/pros.json", chemin: "/envieDeGouter", composant: "EnvieDeGouter.astro", pages: ["/pros"],
    fond: "creme", sansAccent: true, reglages: APPEL,
  },
  "agriculteurs-question": {
    fichier: "site/pages/agriculteurs.json", chemin: "/question", composant: "EnvieDeGouter.astro", pages: ["/agriculteurs"],
    fond: "creme", sansAccent: true, reglages: APPEL,
  },

  /* ── Lot F1b : les blocs propres aux autres pages, écrits dans leur page .astro ── */
  "particuliers-haut": {
    fichier: "site/pages/particuliers.json", chemin: "/haut", composant: "particuliers.astro", pages: ["/particuliers"],
    fond: "creme", premier: ["/particuliers"],
    reglages: {
      "titre.taille": TITRE_XXL,
      "titre.couleur": VIOLET,
      "texte.alignement": GAUCHE_VIDE,
      "texte.largeur": LARGE,
      "boutons.alignement": CENTRE,
    },
    listes: { "haut.paragraphes": PARAGRAPHES },
  },
  "particuliers-offre": {
    fichier: "site/pages/particuliers.json", chemin: "/offre", composant: "particuliers.astro", pages: ["/particuliers"],
    fond: "creme",
    reglages: {
      "bloc.espacement": { defaut: "py-12 md:py-16", actuel: "serre" },
      "titre.taille": TITRE_M,
      "titre.couleur": VIOLET,
      "sousTitre.taille": SOUS_S,
    },
    // Trois cartes exactement (schéma) : elles se masquent, elles ne se dupliquent pas (R52).
    listes: { "offre.cartes": { libelle: "Cartes", element: "carte", champ: "titre", masque: true, grille: 3 } },
  },
  // Le titre est sur l'aplat anis (R31 : un titre anis ne s'y lit pas). Sa taille est la huitième (celle du contact).
  "particuliers-culture": {
    fichier: "site/pages/particuliers.json", chemin: "/culture", composant: "particuliers.astro", pages: ["/particuliers"],
    fond: "anis", ancres: { "/particuliers": "culture" },
    reglages: {
      "bloc.espacement": ESP_NORMAL,
      "titre.taille": { defaut: "text-[clamp(2.2rem,5vw,4rem)]" },
      "titre.couleur": CACAO,
      "texte.largeur": COLONNE,
    },
    listes: { "culture.conseils": { libelle: "Conseils", element: "conseil", champ: "titre", masque: true, ajouter: true } },
  },

  "pros-haut": {
    fichier: "site/pages/pros.json", chemin: "/haut", composant: "pros.astro", pages: ["/pros"], fond: "creme",
    premier: ["/pros"],
    reglages: {
      "titre.taille": TITRE_XXL,
      "titre.couleur": CACAO,
      "texte.alignement": GAUCHE_VIDE,
      "texte.largeur": LARGE,
      "boutons.alignement": CENTRE,
    },
    listes: { "haut.paragraphes": PARAGRAPHES },
  },
  "pros-avantages": {
    fichier: "site/pages/pros.json", chemin: "/avantages", composant: "pros.astro", pages: ["/pros"], fond: "creme",
    reglages: { "bloc.espacement": ESP_NORMAL, "titre.taille": TITRE_M, "titre.couleur": CACAO, "sousTitre.taille": SOUS_S },
    listes: { "avantages.elements": { libelle: "Avantages", element: "avantage", champ: "titre", masque: true, ajouter: true, grille: 3 } },
  },
  "pros-conseils": {
    fichier: "site/pages/pros.json", chemin: "/conseils", composant: "pros.astro", pages: ["/pros"], fond: "creme",
    reglages: { "bloc.espacement": ESP_NORMAL, "titre.taille": TITRE_M, "titre.couleur": CACAO, "sousTitre.taille": SOUS_S },
    listes: { "conseils.elements": { libelle: "Conseils", element: "conseil", champ: "titre", masque: true, ajouter: true, grille: 2 } },
  },

  "agriculteurs-haut": {
    fichier: "site/pages/agriculteurs.json", chemin: "/haut", composant: "agriculteurs.astro", pages: ["/agriculteurs"],
    fond: "creme", premier: ["/agriculteurs"],
    reglages: { "titre.taille": TITRE_XXL, "titre.couleur": ANIS },
  },
  "agriculteurs-pourquoi": {
    fichier: "site/pages/agriculteurs.json", chemin: "/pourquoi", composant: "agriculteurs.astro", pages: ["/agriculteurs"],
    fond: "creme", verrou: true,
    reglages: {
      "bloc.espacement": ESP_NORMAL,
      "titre.taille": { defaut: "text-[clamp(1.8rem,4vw,3.4rem)]", actuel: "s" },
      "titre.couleur": ANIS,
      "sousTitre.taille": SOUS_S,
      "texte.alignement": GAUCHE_VIDE,
      "texte.largeur": PLEINE_VIDE,
      "boutons.alignement": CENTRE,
    },
    listes: { "pourquoi.paragraphes": PARAGRAPHES },
  },
  "agriculteurs-especes": {
    fichier: "site/pages/agriculteurs.json", chemin: "/especes", composant: "agriculteurs.astro", pages: ["/agriculteurs"],
    fond: "creme", ancres: { "/agriculteurs": "especes" },
    reglages: {
      "bloc.espacement": ESP_NORMAL, "titre.taille": TITRE_M, "titre.couleur": ANIS, "sousTitre.taille": SOUS_S,
      "texte.alignement": GAUCHE_VIDE, "texte.largeur": PLEINE_VIDE,
    },
    listes: { "especes.elements": { libelle: "Espèces", element: "espèce", champ: "nom", masque: true, ajouter: true, grille: 3 } },
  },
  "agriculteurs-etapes": {
    fichier: "site/pages/agriculteurs.json", chemin: "/etapes", composant: "agriculteurs.astro", pages: ["/agriculteurs"],
    fond: "creme",
    reglages: { "bloc.espacement": ESP_NORMAL, "titre.taille": TITRE_M, "titre.couleur": ANIS, "sousTitre.taille": SOUS_S },
    // Le numéro d'une étape suit son rang : il se refait après un ordre, un masque, une copie.
    listes: { "etapes.elements": { libelle: "Étapes", element: "étape", champ: "titre", masque: true, ajouter: true } },
  },
  "agriculteurs-fiches": {
    fichier: "site/pages/agriculteurs.json", chemin: "/fiches", composant: "agriculteurs.astro", pages: ["/agriculteurs"],
    fond: "creme",
    reglages: {
      "bloc.espacement": ESP_NORMAL, "titre.taille": TITRE_M, "titre.couleur": ANIS, "sousTitre.taille": SOUS_S,
      "texte.alignement": GAUCHE_VIDE, "texte.largeur": PLEINE_VIDE,
    },
    listes: { "fiches.elements": { libelle: "Fiches", element: "fiche", champ: "titre", masque: true, ajouter: true, grille: 4 } },
  },
  "agriculteurs-formules": {
    fichier: "site/pages/agriculteurs.json", chemin: "/formules", composant: "agriculteurs.astro", pages: ["/agriculteurs"],
    fond: "creme",
    reglages: { "bloc.espacement": ESP_NORMAL, "titre.taille": TITRE_M, "titre.couleur": ANIS, "sousTitre.taille": SOUS_S },
    // Trois formules exactement (schéma) : elles se masquent, elles ne se dupliquent pas (R52).
    listes: { "formules.elements": { libelle: "Formules", element: "formule", champ: "titre", masque: true, grille: 3 } },
  },
  // Le formulaire de devis (R59) ; comme le bloc contact, aucun réglage du texte (l'intro change avec le calculateur).
  "agriculteurs-devis": {
    fichier: "site/pages/agriculteurs.json", chemin: "/devis", composant: "agriculteurs.astro", pages: ["/agriculteurs"],
    fond: "creme", formulaire: true, ancres: { "/agriculteurs": "contact-agri" },
    reglages: { "bloc.espacement": ESP_NORMAL, "titre.taille": TITRE_M, "titre.couleur": ANIS, "sousTitre.taille": SOUS_S },
  },

  "myconautes-haut": {
    fichier: "site/pages/myconautes.json", chemin: "/haut", composant: "myconautes.astro", pages: ["/myconautes"],
    fond: "creme", premier: ["/myconautes"],
    reglages: { "titre.taille": TITRE_XXL, "titre.couleur": VIOLET },
  },
  "myconautes-aventure": {
    fichier: "site/pages/myconautes.json", chemin: "/aventure", composant: "myconautes.astro", pages: ["/myconautes"],
    fond: "creme",
    reglages: {
      "bloc.espacement": ESP_NORMAL, "titre.taille": TITRE_M, "titre.couleur": VIOLET, "sousTitre.taille": SOUS_S,
      "texte.alignement": { defaut: "text-left", actuel: "gauche" }, "texte.largeur": PLEINE_VIDE,
      "boutons.alignement": CENTRE,
    },
    listes: { "aventure.paragraphes": PARAGRAPHES },
  },
  "myconautes-valeurs": {
    fichier: "site/pages/myconautes.json", chemin: "/valeurs", composant: "myconautes.astro", pages: ["/myconautes"],
    fond: "creme", verrou: true,
    reglages: {
      "bloc.espacement": ESP_NORMAL, "titre.taille": TITRE_M, "titre.couleur": VIOLET, "sousTitre.taille": SOUS_S,
      "texte.alignement": GAUCHE_VIDE, "texte.largeur": PLEINE_VIDE,
    },
    listes: { "valeurs.elements": { libelle: "Valeurs", element: "valeur", champ: "titre", masque: true, ajouter: true, grille: 5 } },
  },
};

/** Le fichier de contenu/ de chaque page de la charte (les autres pages n'ont ni accent ni réglage « ici »). */
export const FICHIER_DE_PAGE: Record<string, string> = {
  "/": "site/pages/accueil.json",
  "/particuliers": "site/pages/particuliers.json",
  "/pros": "site/pages/pros.json",
  "/agriculteurs": "site/pages/agriculteurs.json",
  "/myconautes": "site/pages/myconautes.json",
  "/contact": "site/pages/contact.json",
  "/404": "site/pages/404.json",
  "/substrat-pleurote-pro": "site/pages/substrat-pleurote-pro.json",
  "/substrat-eryngii-panicaut": "site/pages/substrat-eryngii-panicaut.json",
  "/substrat-hericium-pro": "site/pages/substrat-hericium-pro.json",
  "/substrat-incube-pret-fructifier": "site/pages/substrat-incube-pret-fructifier.json",
};

/** Les réglages d'un bloc sur une page : ceux du bloc, corrigés par ceux de la page (K15). */
export function reglagesSur(nom: string, page: string): Partial<Record<Reglage, DeclReglage>> {
  const d = BLOCS[nom];
  if (!d) throw new Error(`forme : bloc inconnu « ${nom} » (src/contenu/blocs.ts)`);
  return { ...d.reglages, ...(d.parPage?.[page] ?? {}) };
}
