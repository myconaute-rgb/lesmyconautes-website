/**
 * Les fiches d'édition : ce que l'éditeur montre à Aline pour chaque fichier de contenu/
 * (projet 08, rendu/03 § 7). L'app ne connaît pas les types de blocs : elle lit ces fiches.
 *
 * Règle R96 : un nouveau type de bloc arrive avec son schéma, sa fiche d'édition et son exemple.
 * Lot L0 : le type seul. Les fiches arrivent avec leur lot (L1 : la FAQ commune ; L2 : le reste de l'accueil ;
 * L3 : le bloc contact et la page contact).
 * Ce qui n'a pas de ligne ici ne s'édite pas : les liens, les textes alternatifs (pas 5, avec les images),
 * les données de contenu/donnees/ (pas 8). Le titre et la description des pages (`meta`) s'éditent depuis le lot T,
 * dans le panneau « Pour Google » de l'app (ils ne se voient pas dans la page).
 */

import type { NomCadre } from "./cadres.ts";
import { BLOCS, reglagesSur, type DeclListe } from "./blocs.ts";
import { LISTE_DU_REGLAGE, NOMS_DES_CRANS, NOM_DU_REGLAGE, type Reglage } from "./formes.ts";

/** Un champ tel qu'Aline le voit. */
export type ChampEdition = {
  /** Le libellé à l'écran, en français simple. */
  libelle: string;
  /** Une phrase d'aide, facultative. */
  aide?: string;
  /** Limite de confort : au-delà, l'éditeur prévient (le schéma, lui, bloque à sa propre limite). */
  confort?: number;
  /** Pas 5 : un texte qui ne se lit pas dans la page mais dans un attribut (le texte d'une image, R45). Le constat le
   * cherche dans les attributs `alt`, pas dans le texte. */
  attribut?: "alt";
};

/** La fiche d'un fichier de contenu/. Les clés de `champs` suivent le chemin du champ (« rubriques[].titre »). */
export type FicheEdition = {
  /** Le fichier, depuis contenu/ (« site/partages/faq.json »). */
  fichier: string;
  /** Le type, tel que le schéma le connaît (« faq »). */
  type: string;
  /** Le nom du bloc pour Aline (« Questions fréquentes »). */
  nom: string;
  /** Le nom de chaque bloc du fichier, quand un fichier en porte plusieurs (data-bloc → nom pour Aline). */
  blocs?: Record<string, string>;
  champs: Record<string, ChampEdition>;
  /** Pas 5 : les images du fichier, par chemin de fiche (« univers.cartes[].image.fichier »). */
  images?: Record<string, ImageEdition>;
  /** Pas 6 : la forme et les listes de chaque bloc du fichier (data-bloc → ce qu'on y règle), tirées de blocs.ts. */
  formes?: Record<string, FormeEdition>;
};

/** Pas 6 : un réglage tel qu'Aline le voit. `actuel` : le cran d'aujourd'hui, page par page (absent : aucun cran). */
export type ReglageEdition = { nom: string; crans: { cle: string; nom: string }[]; actuel: Record<string, string> };
/** Pas 6 : ce qu'on fait d'un bloc (brief 17 § 4.4 à § 4.9). */
export type FormeEdition = {
  /** Le chemin du bloc dans son fichier ("" : le fichier entier, un bloc partagé). La forme est sous `<chemin>/forme`. */
  chemin: string;
  pages: string[];
  /** Un bloc partagé : « partout » (le fichier partagé) ou « seulement ici » (`/ici/<bloc>` du fichier de la page). */
  partage: boolean;
  /** R50 : premier bloc de ces pages (ni masqué). R59 : un formulaire (masquer demande une confirmation). */
  premier: string[];
  formulaire: boolean;
  /** R30 : le titre garde sa couleur quel que soit l'accent. */
  sansAccent: boolean;
  /** Un bloc de page se masque (`<chemin>/masque`) ; un bloc partagé, seulement ici (`/ici/<bloc>/masque`). */
  masquable: boolean;
  reglages: Record<string, ReglageEdition>;
  /** Les listes (clé de fiche → ce qu'on en fait). Leur ordre se change toujours. */
  listes: Record<string, DeclListe>;
};

/** La section `formes` d'une fiche : chaque bloc de blocs.ts qui vit dans ce fichier. */
export function formesDuFichier(fichier: string): Record<string, FormeEdition> | undefined {
  const out: Record<string, FormeEdition> = {};
  for (const [nom, d] of Object.entries(BLOCS)) {
    if (d.fichier !== fichier) continue;
    const reglages: Record<string, ReglageEdition> = {};
    for (const page of d.pages) {
      for (const [r, decl] of Object.entries(reglagesSur(nom, page)) as [Reglage, { actuel?: string }][]) {
        const e = (reglages[r] ??= {
          nom: NOM_DU_REGLAGE[r],
          crans: Object.keys(LISTE_DU_REGLAGE[r]).map((cle) => ({ cle, nom: NOMS_DES_CRANS[r][cle] })),
          actuel: {},
        });
        if (decl.actuel) e.actuel[page] = decl.actuel;
      }
    }
    out[nom] = {
      chemin: d.chemin, pages: d.pages, partage: !!d.partage, premier: d.premier ?? [], formulaire: !!d.formulaire,
      sansAccent: !!d.sansAccent, masquable: !d.verrou && d.pages.some((p) => !d.premier?.includes(p)), reglages, listes: d.listes ?? {},
    };
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * Les bandeaux de haut de page, relevés dans le site construit le 29/11/2026 (accueil, particuliers, pros, agriculteurs,
 * myconautes) : 1 440 × 384 en vue ordinateur (1 440 × 900), 390 × 256 en vue téléphone (390 × 844).
 * À relever de nouveau si la hauteur d'un bandeau change dans un composant.
 */
export const FENETRES_BANDEAU = { ordinateur: 1440 / 384, telephone: 390 / 256 } as const;

/** Une image telle qu'Aline la voit : son cadre dit ce que l'atelier en fait (src/contenu/cadres.ts). */
export type ImageEdition = {
  libelle: string;
  cadre: NomCadre;
  aide?: string;
  /** R48 : image commune à plusieurs pages (confirmation avec la liste des pages, qui vient de la carte). */
  commune?: boolean;
  /** R49 : l'image contient du texte (adresse, horaires) : le dire à cet endroit. */
  texteDansImage?: boolean;
  /** Pas 6 (brief 17 § 4.3) : les rapports largeur / hauteur affichés à 1 440 et 390 px (object-cover), pour les deux fenêtres du panneau. */
  fenetres?: { ordinateur: number; telephone: number };
  /** Le format (largeur / hauteur) d'un cadre « demi-page » : celui de l'image d'aujourd'hui (brief 16 § 4.3). */
  format?: number;
  /** L'aplat d'un visuel détouré à cet endroit (R42 : un autre fond est signalé, avec les deux couleurs). */
  aplat?: "#fffaf1" | "#87b800";
};

const BOUTON = "Le texte du bouton. Le lien, lui, ne change pas ici.";
const INTRO_CONTACT = "Propre à cette page : les autres pages gardent la leur.";
const LIBELLE = "Le nom affiché au-dessus de la case. La case elle-même ne change pas ici.";
// Pas 5 : le texte d'une image (R45).
const ALT = "Pour qui ne voit pas l'image, et pour Google. Décris ce qu'on voit.";
// Pas 5 (I5) : pictos et visuels détourés (R41 à R44, brief 16 § 4.5).
const PICTO = "Un PNG à fond transparent : le dessin devient blanc, centré dans un carré. Il est décoratif : pas de texte.";
const DETOURE = "Exporté sur l'aplat du site (crème #fffaf1 ou anis #87b800) : il est montré entier, l'aplat autour est rogné.";
// Lot T : le titre et la description que Google montre. Ils ne se voient pas dans la page (panneau « Pour Google »).
const META_TITRE = "Le titre bleu dans Google et le nom de l'onglet. Google en montre environ 60 signes.";
const META_DESCRIPTION = "Les deux lignes sous le titre, dans Google. Google en montre environ 155 signes.";
/* Pas 11 (lot L8) : les pages substrat, longues. */
const TITRE_LONG = "L'italique se met en valeur en couleur.";
const CITATION = "Une parole de Florestan, mise en avant : à garder telle qu'il l'a dite.";
const CHIFFRE = "Un chiffre de culture ou de rendement ne se change pas ici : demande à Florestan.";
const FAQ_GOOGLE = "Google lit aussi cette réponse, mot pour mot : elle change en même temps sur la page et pour Google.";
/** L'étiquette et le titre d'une section longue. */
const enteteLong = (cle: string): Record<string, ChampEdition> => ({
  [`${cle}.etiquette`]: { libelle: "Petit mot au-dessus du titre", confort: 24 },
  [`${cle}.titre`]: { libelle: "Titre de la section", aide: TITRE_LONG, confort: 80 },
});
/** Les paragraphes à id d'une section longue. */
const parasLongs = (cle: string): Record<string, ChampEdition> => ({
  [`${cle}.paragraphes[].texte`]: { libelle: "Texte", confort: 700 },
});

// Limites de confort : au-dessus des textes d'aujourd'hui (titre 33 signes, question 48,
// réponse 315), bien en dessous des limites du schéma (120, 120, 900).
export const FICHES: Record<string, FicheEdition> = {
  faq: {
    fichier: "site/partages/faq.json",
    type: "faq",
    nom: "Questions fréquentes",
    champs: {
      titre: {
        libelle: "Titre du bloc",
        aide: "Le mot en italique se met en valeur. Affiché sur l'accueil, particuliers, pros et myconautes.",
        confort: 50,
      },
      sousTitre: { libelle: "Petit titre manuscrit", confort: 30 },
      "rubriques[].titre": { libelle: "Nom de la rubrique", aide: "Un emoji au début, comme aujourd'hui.", confort: 30 },
      "rubriques[].questions[].question": { libelle: "Question", confort: 70 },
      "rubriques[].questions[].reponse": {
        libelle: "Réponse",
        aide: "Italique, gras et liens permis. Un lien vers la boutique ou une page du site se choisit dans la liste.",
        confort: 400,
      },
    },
  },

  // Lot L2. Limites de confort : au-dessus des textes d'aujourd'hui, bien en dessous du schéma.
  accueil: {
    fichier: "site/pages/accueil.json",
    type: "page-accueil",
    nom: "Accueil",
    blocs: { "accueil-meta": "Pour Google", hero: "Haut de l'accueil", univers: "Nos univers", explorateurs: "Explorateurs du champignon",
      "accueil-contact": "Contact : introduction" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "hero.titre": { libelle: "Grand titre", aide: "C'est le titre que lit Google. Le mot en italique se met en valeur.", confort: 45 },
      "hero.accroche": { libelle: "Ligne manuscrite", confort: 30 },
      "hero.paragraphes[].texte": { libelle: "Texte du volet violet", confort: 130 },
      "hero.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
      "univers.titre": { libelle: "Titre du bloc", aide: "Le mot en italique se met en valeur.", confort: 55 },
      "univers.sousTitre": { libelle: "Petit titre manuscrit", confort: 30 },
      "univers.paragraphes[].texte": { libelle: "Texte", aide: "Italique et gras permis.", confort: 220 },
      "univers.cartes[].texte": { libelle: "Texte de la carte", confort: 140 },
      "univers.cartes[].bouton.texte": { libelle: "Bouton de la carte", aide: BOUTON, confort: 18 },
      "univers.cartes[].image.alt": { libelle: "Texte de l'image", aide: ALT, confort: 120, attribut: "alt" },
      "explorateurs.titre": { libelle: "Titre du bloc", aide: "Le mot en italique se met en valeur.", confort: 50 },
      "explorateurs.paragraphes[].texte": { libelle: "Texte du volet lilas", confort: 220 },
      "explorateurs.bouton.texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
      "contact.intro": { libelle: "Introduction du contact", aide: INTRO_CONTACT, confort: 260 },
      "hero.bandeau.alt": { libelle: "Texte du bandeau", aide: ALT, confort: 120, attribut: "alt" },
      "explorateurs.image.alt": { libelle: "Texte de la photo", aide: ALT, confort: 120, attribut: "alt" },
      "hero.visuel.alt": { libelle: "Texte du visuel", aide: ALT, confort: 120, attribut: "alt" },
    },
    images: {
      "univers.cartes[].image.fichier": { libelle: "Photo de la carte", cadre: "carre" },
      "hero.bandeau.fichier": { libelle: "Bandeau photo", cadre: "bandeau", fenetres: FENETRES_BANDEAU },
      "explorateurs.image.fichier": { libelle: "Photo du bloc", cadre: "demi-page", format: 1440 / 1600 },
      "hero.visuel.fichier": { libelle: "Visuel détouré (cagette)", cadre: "detoure-large", aide: DETOURE, aplat: "#fffaf1" },
    },
  },
  gamme: {
    fichier: "site/partages/gamme.json",
    type: "gamme",
    nom: "Notre gamme",
    champs: {
      titre: { libelle: "Titre du bloc", aide: "Affiché sur l'accueil, pros et myconautes.", confort: 50 },
      sousTitre: { libelle: "Petit titre manuscrit", confort: 30 },
      intro: { libelle: "Introduction", confort: 300 },
      "cartes[].titre": { libelle: "Nom de la carte", confort: 20 },
      "cartes[].sous": { libelle: "Ligne manuscrite", aide: "Le nom latin, ou une petite phrase.", confort: 40 },
      "cartes[].texte": {
        libelle: "Description",
        aide: "La mention « Bientôt de retour ! » n'est pas un texte : elle se changera dans « Données affichées ».",
        confort: 300,
      },
      "cartes[].image.alt": { libelle: "Texte de la photo", aide: ALT, confort: 120, attribut: "alt" },
    },
    images: {
      "cartes[].image.fichier": { libelle: "Photo de la carte", cadre: "carre", commune: true },
    },
  },
  livraison: {
    fichier: "site/partages/livraison.json",
    type: "livraison",
    nom: "Livraison & retrait",
    champs: {
      titre: { libelle: "Titre du bloc", aide: "Affiché sur l'accueil et particuliers.", confort: 45 },
      sousTitre: { libelle: "Petit titre manuscrit", confort: 30 },
      accroche: { libelle: "Accroche", confort: 30 },
      "etapes[].titre": { libelle: "Titre de l'étape", confort: 30 },
      "etapes[].texte": { libelle: "Texte de l'étape", confort: 130 },
    },
    images: {
      "etapes[].picto.fichier": { libelle: "Picto de l'étape", cadre: "picto", aide: PICTO, commune: true },
    },
  },
  "grille-livraison": {
    fichier: "site/partages/grille-livraison.json",
    type: "grille-livraison",
    nom: "Retrait et livraison",
    champs: {
      "retrait.titre": { libelle: "Titre (retrait)", aide: "Affiché sur l'accueil, particuliers et pros.", confort: 30 },
      "retrait.adresse": { libelle: "Adresse", aide: "Un retour à la ligne entre les deux lignes.", confort: 60 },
      "retrait.horaires": { libelle: "Horaires", aide: "Un retour à la ligne entre les deux lignes.", confort: 50 },
      "retrait.pied": { libelle: "Prix du retrait", aide: "Un mot, comme « Gratuit ». Un prix en euros ne s'écrit pas ici.", confort: 15 },
      "tournee.titre": { libelle: "Titre (tournée)", aide: "Le tarif de la tournée est une donnée : il se changera dans « Données affichées ».", confort: 35 },
      "tournee.villes[].titre": { libelle: "Ville", confort: 25 },
      "tournee.villes[].texte": { libelle: "Jour et heures", aide: "Un retour à la ligne entre les deux lignes.", confort: 50 },
      "france.titre": { libelle: "Titre (France)", confort: 30 },
      "france.sousTitre": { libelle: "Sous-titre", confort: 25 },
      "france.paragraphes[].texte": { libelle: "Texte", confort: 130 },
      "france.pied.texte": { libelle: "Lien vers les tarifs", aide: BOUTON, confort: 25 },
    },
  },
  "envie-de-gouter": {
    fichier: "site/partages/envie-de-gouter.json",
    type: "appel",
    nom: "Envie de goûter ?",
    champs: {
      titre: {
        libelle: "Titre",
        aide: "Affiché sur l'accueil, contact, myconautes et particuliers. Un retour à la ligne et l'italique se gardent.",
        confort: 30,
      },
      description: { libelle: "Texte", confort: 120 },
      "boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 24 },
      "image.alt": { libelle: "Texte de la photo", aide: ALT, confort: 120, attribut: "alt" },
    },
    images: {
      "image.fichier": { libelle: "Photo", cadre: "demi-page", format: 1800 / 1260, commune: true },
    },
  },

  // Lot L3. Les libellés du formulaire s'ouvrent (R4) ; le bouton « Envoyer », le consentement et les messages restent
  // dans le code. Limites de confort au-dessus des textes d'aujourd'hui (intro 205 signes, aide 51).
  contact: {
    fichier: "site/partages/contact.json",
    type: "contact",
    nom: "Contact",
    champs: {
      titre: {
        libelle: "Titre du bloc",
        aide: "Le mot en italique se met en valeur. Affiché sur l'accueil, pros, myconautes et contact.",
        confort: 40,
      },
      sousTitre: { libelle: "Petit titre manuscrit", confort: 30 },
      "formulaire.nom": { libelle: "Libellé « nom »", aide: LIBELLE, confort: 20 },
      "formulaire.email": { libelle: "Libellé « adresse mail »", aide: LIBELLE, confort: 20 },
      "formulaire.telephone": { libelle: "Libellé « téléphone »", aide: LIBELLE, confort: 20 },
      "formulaire.codePostal": { libelle: "Libellé « code postal »", aide: LIBELLE, confort: 20 },
      "formulaire.aideCodePostal": { libelle: "Aide sous le code postal", confort: 80 },
      "formulaire.message": { libelle: "Libellé « message »", aide: LIBELLE, confort: 20 },
      "image.alt": { libelle: "Texte de l'image", aide: ALT, confort: 180, attribut: "alt" },
    },
    images: {
      "image.fichier": { libelle: "Image du contact (adresse et horaires)", cadre: "demi-page", format: 1600 / 1778, commune: true, texteDansImage: true },
    },
  },
  "page-contact": {
    fichier: "site/pages/contact.json",
    type: "page-contact",
    nom: "Page contact",
    blocs: { "contact-meta": "Pour Google", "contact-contact": "Contact : introduction" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "contact.intro": { libelle: "Introduction du contact", aide: INTRO_CONTACT, confort: 260 },
    },
  },

  // Lot L4. Limites de confort au-dessus des textes d'aujourd'hui (paragraphe de bienvenue 433 signes).
  particuliers: {
    fichier: "site/pages/particuliers.json",
    type: "page-particuliers",
    nom: "Particuliers",
    blocs: { "particuliers-meta": "Pour Google", "particuliers-haut": "Haut de la page", "particuliers-offre": "Tout un monde à explorer",
      "particuliers-culture": "La culture maison" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "haut.titre": { libelle: "Grand titre", aide: "C'est le titre que lit Google. Le mot en italique se met en valeur.", confort: 70 },
      "haut.paragraphes[].texte": { libelle: "Texte", confort: 520 },
      "haut.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 28 },
      "offre.titre": { libelle: "Titre du bloc", aide: "Le mot en italique se met en valeur.", confort: 40 },
      "offre.sousTitre": { libelle: "Petit titre manuscrit", confort: 40 },
      "offre.cartes[].titre": { libelle: "Titre de la carte", confort: 22 },
      "offre.cartes[].texte": { libelle: "Texte de la carte", confort: 110 },
      "offre.cartes[].boutons[].texte": { libelle: "Bouton de la carte", aide: BOUTON, confort: 18 },
      "culture.titre": { libelle: "Titre du bloc", aide: "Le mot en italique se met en valeur.", confort: 50 },
      "culture.texte": { libelle: "Texte du volet vert", confort: 280 },
      "culture.conseils[].titre": { libelle: "Titre du conseil", confort: 32 },
      "culture.conseils[].texte": { libelle: "Texte du conseil", confort: 170 },
      "haut.bandeau.alt": { libelle: "Texte du bandeau", aide: ALT, confort: 120, attribut: "alt" },
      "offre.cartes[].image.alt": { libelle: "Texte du visuel", aide: ALT, confort: 120, attribut: "alt" },
      "culture.image.alt": { libelle: "Texte du visuel", aide: ALT, confort: 120, attribut: "alt" },
    },
    images: {
      "haut.bandeau.fichier": { libelle: "Bandeau photo", cadre: "bandeau", fenetres: FENETRES_BANDEAU },
      "offre.cartes[].image.fichier": { libelle: "Visuel détouré de la carte", cadre: "detoure-carre", aide: DETOURE, aplat: "#fffaf1" },
      "culture.image.fichier": { libelle: "Visuel détouré de la culture", cadre: "detoure-carre", aide: DETOURE, aplat: "#87b800" },
      "culture.conseils[].picto.fichier": { libelle: "Picto du conseil", cadre: "picto", aide: PICTO },
    },
  },

  // Lot L5. Limites de confort au-dessus des textes d'aujourd'hui.
  pros: {
    fichier: "site/pages/pros.json",
    type: "page-pros",
    nom: "Pros",
    blocs: { "pros-meta": "Pour Google", "pros-haut": "Haut de la page", "pros-avantages": "Pourquoi nous choisir ?",
      "pros-conseils": "Conseils pro", "pros-contact": "Contact : introduction",
      "pros-envie-de-gouter": "Envie de goûter ? (pros)" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "haut.titre": { libelle: "Grand titre", aide: "C'est le titre que lit Google. Le mot en italique se met en valeur.", confort: 50 },
      "haut.paragraphes[].texte": { libelle: "Texte", confort: 260 },
      "haut.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
      "avantages.titre": { libelle: "Titre du bloc", aide: "Le mot en italique se met en valeur.", confort: 65 },
      "avantages.sousTitre": { libelle: "Petit titre manuscrit", confort: 30 },
      "avantages.elements[].titre": { libelle: "Titre de l'avantage", confort: 26 },
      "avantages.elements[].texte": { libelle: "Texte de l'avantage", confort: 130 },
      "conseils.titre": { libelle: "Titre du bloc", confort: 40 },
      "conseils.sousTitre": { libelle: "Petit titre manuscrit", confort: 30 },
      "conseils.elements[].titre": { libelle: "Titre du conseil", confort: 26 },
      "conseils.elements[].texte": { libelle: "Texte du conseil", confort: 150 },
      "contact.intro": { libelle: "Introduction du contact", aide: INTRO_CONTACT, confort: 260 },
      "envieDeGouter.titre": { libelle: "Titre", aide: "Propre à pros. Un retour à la ligne et l'italique se gardent.", confort: 30 },
      "envieDeGouter.description": { libelle: "Texte", confort: 120 },
      "envieDeGouter.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 24 },
      "haut.bandeau.alt": { libelle: "Texte du bandeau", aide: ALT, confort: 120, attribut: "alt" },
      "envieDeGouter.image.alt": { libelle: "Texte de la photo", aide: ALT, confort: 120, attribut: "alt" },
    },
    images: {
      "haut.bandeau.fichier": { libelle: "Bandeau photo", cadre: "bandeau", fenetres: FENETRES_BANDEAU },
      "envieDeGouter.image.fichier": { libelle: "Photo de « Envie de goûter ? »", cadre: "demi-page", format: 1800 / 1260 },
      "avantages.elements[].picto.fichier": { libelle: "Picto de l'avantage", cadre: "picto", aide: PICTO },
      "conseils.elements[].picto.fichier": { libelle: "Picto du conseil", cadre: "picto", aide: PICTO },
    },
  },
  agriculteurs: {
    fichier: "site/pages/agriculteurs.json",
    type: "page-agriculteurs",
    nom: "Agriculteurs",
    blocs: { "agriculteurs-meta": "Pour Google", "agriculteurs-haut": "Haut de la page", "agriculteurs-pourquoi": "Pourquoi nous choisir ?",
      "agriculteurs-especes": "Nos substrats", "agriculteurs-etapes": "Du substrat à la récolte",
      "agriculteurs-fiches": "Fiches techniques", "agriculteurs-formules": "Conditionnements",
      "agriculteurs-devis": "Devis : texte et formulaire", "agriculteurs-question": "Une question ?" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "haut.titre": { libelle: "Grand titre", aide: "C'est le titre que lit Google. Après le retour à la ligne, la suite est décalée.", confort: 50 },
      "pourquoi.titre": { libelle: "Titre du bloc", aide: "Un retour à la ligne et l'italique se gardent.", confort: 70 },
      "pourquoi.sousTitre": { libelle: "Petit titre manuscrit", confort: 30 },
      "pourquoi.paragraphes[].texte": { libelle: "Texte", aide: "Le début en gras se met en valeur.", confort: 200 },
      "pourquoi.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
      "especes.titre": { libelle: "Titre du bloc", confort: 40 },
      "especes.sousTitre": { libelle: "Petit titre manuscrit", confort: 30 },
      "especes.texte": { libelle: "Texte", confort: 160 },
      "especes.elements[].nom": { libelle: "Nom de l'espèce", confort: 24 },
      "especes.elements[].latin": { libelle: "Nom latin", confort: 40 },
      "especes.elements[].texte": { libelle: "Description", confort: 170 },
      "etapes.titre": { libelle: "Titre du bloc", confort: 40 },
      "etapes.sousTitre": { libelle: "Petit titre manuscrit", confort: 30 },
      "etapes.elements[].titre": { libelle: "Titre de l'étape", confort: 22 },
      "etapes.elements[].texte": { libelle: "Texte de l'étape", confort: 130 },
      "fiches.titre": { libelle: "Titre du bloc", confort: 40 },
      "fiches.sousTitre": { libelle: "Petit titre manuscrit", confort: 30 },
      "fiches.texte": { libelle: "Texte", confort: 200 },
      "fiches.elements[].titre": { libelle: "Titre de la fiche", confort: 34 },
      "fiches.elements[].texte": { libelle: "Texte de la fiche", confort: 60 },
      "fiches.elements[].lienTexte": { libelle: "Lien de la carte", aide: BOUTON, confort: 20 },
      "formules.titre": { libelle: "Titre du bloc", confort: 50 },
      "formules.sousTitre": { libelle: "Petit titre manuscrit", confort: 34 },
      "formules.elements[].titre": { libelle: "Nom de la formule", confort: 22 },
      "formules.elements[].poids": { libelle: "Quantité", confort: 26 },
      "formules.elements[].texte": { libelle: "Texte de la formule", confort: 90 },
      "formules.elements[].bouton.texte": { libelle: "Bouton", aide: BOUTON, confort: 24 },
      "devis.titre": { libelle: "Titre du bloc", confort: 40 },
      "devis.sousTitre": { libelle: "Petit titre manuscrit", confort: 34 },
      "devis.intro": { libelle: "Texte", aide: "Le lien vers les conditions de vente se garde.", confort: 420 },
      "devis.formulaire.nom": { libelle: "Libellé « Nom »", aide: LIBELLE, confort: 24 },
      "devis.formulaire.email": { libelle: "Libellé « Email »", aide: LIBELLE, confort: 24 },
      "devis.formulaire.telephone": { libelle: "Libellé « Téléphone »", aide: LIBELLE, confort: 24 },
      "devis.formulaire.aideTelephone": { libelle: "Aide sous le téléphone", confort: 70 },
      "devis.formulaire.codePostal": { libelle: "Libellé « Code postal »", aide: LIBELLE, confort: 24 },
      "devis.formulaire.aideCodePostal": { libelle: "Aide sous le code postal", confort: 70 },
      "devis.formulaire.especes": { libelle: "Libellé « Espèces »", aide: LIBELLE, confort: 24 },
      "devis.formulaire.volume": { libelle: "Libellé « Volume »", aide: LIBELLE, confort: 24 },
      "devis.formulaire.message": { libelle: "Libellé « Détails »", aide: LIBELLE, confort: 24 },
      "question.titre": { libelle: "Titre", aide: "Un retour à la ligne et l'italique se gardent.", confort: 30 },
      "question.description": { libelle: "Texte", confort: 120 },
      "question.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 24 },
      "haut.bandeau.alt": { libelle: "Texte du bandeau", aide: ALT, confort: 120, attribut: "alt" },
      "especes.elements[].image.alt": { libelle: "Texte de la photo", aide: ALT, confort: 120, attribut: "alt" },
      "etapes.image.alt": { libelle: "Texte de la photo", aide: ALT, confort: 120, attribut: "alt" },
      "formules.elements[].image.alt": { libelle: "Texte de la photo", aide: ALT, confort: 120, attribut: "alt" },
      "question.image.alt": { libelle: "Texte de la photo", aide: ALT, confort: 140, attribut: "alt" },
    },
    images: {
      "haut.bandeau.fichier": { libelle: "Bandeau photo", cadre: "bandeau", fenetres: FENETRES_BANDEAU },
      "especes.elements[].image.fichier": { libelle: "Photo de l'espèce", cadre: "espece" },
      "etapes.image.fichier": { libelle: "Photo des étapes", cadre: "demi-page", format: 1280 / 896 },
      "formules.elements[].image.fichier": { libelle: "Photo de la formule", cadre: "carre" },
      "question.image.fichier": { libelle: "Photo de « Une question ? »", cadre: "demi-page", format: 1280 / 896 },
    },
  },
  myconautes: {
    fichier: "site/pages/myconautes.json",
    type: "page-myconautes",
    nom: "Myconautes",
    blocs: { "myconautes-meta": "Pour Google", "myconautes-haut": "Haut de la page", "myconautes-aventure": "L'aventure",
      "myconautes-valeurs": "Nos valeurs", "myconautes-contact": "Contact : introduction" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "haut.titre": { libelle: "Grand titre", aide: "C'est le titre que lit Google. Le mot en italique se met en valeur.", confort: 55 },
      "aventure.titre": { libelle: "Titre du bloc", confort: 90 },
      "aventure.sousTitre": { libelle: "Petit titre manuscrit", confort: 30 },
      "aventure.paragraphes[].texte": { libelle: "Texte du récit", confort: 260 },
      "aventure.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
      "valeurs.titre": { libelle: "Titre du bloc", confort: 40 },
      "valeurs.sousTitre": { libelle: "Petit titre manuscrit", confort: 30 },
      "valeurs.texte": {
        libelle: "Texte",
        aide: "Le numéro du certificat et l'organisme, dessous, ne se changent pas ici.",
        confort: 320,
      },
      "valeurs.elements[].titre": { libelle: "Titre de la valeur", confort: 24 },
      "valeurs.elements[].texte": { libelle: "Texte de la valeur", confort: 80 },
      "contact.intro": { libelle: "Introduction du contact", aide: INTRO_CONTACT, confort: 260 },
      "haut.bandeau.alt": { libelle: "Texte du bandeau", aide: ALT, confort: 120, attribut: "alt" },
      "aventure.image.alt": { libelle: "Texte de la photo", aide: ALT, confort: 120, attribut: "alt" },
    },
    images: {
      "haut.bandeau.fichier": { libelle: "Bandeau photo", cadre: "bandeau", fenetres: FENETRES_BANDEAU },
      "aventure.image.fichier": { libelle: "Photo de l'aventure", cadre: "demi-page", format: 1440 / 1600 },
      "valeurs.elements[].picto.fichier": { libelle: "Picto de la valeur", cadre: "picto", aide: PICTO },
    },
  },

  // Lot L8 (pas 11) : la 404. Son titre et sa description pour Google restent sans fiche (noindex). Les adresses des
  // boutons et des cartes ne changent pas ici.
  "page-404": {
    fichier: "site/pages/404.json",
    type: "page-404",
    nom: "Page introuvable",
    blocs: { "404-haut": "Page introuvable" },
    champs: {
      "haut.etiquette": { libelle: "Petit mot au-dessus du titre", confort: 20 },
      "haut.titre": { libelle: "Grand titre", confort: 50 },
      "haut.phrase": { libelle: "Phrase sous le titre", confort: 160 },
      "haut.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
      "haut.cartes[].etiquette": { libelle: "Nom de la carte", aide: "Le lien de la carte ne change pas ici.", confort: 20 },
      "haut.cartes[].texte": { libelle: "Texte de la carte", confort: 40 },
    },
  },

  // Lot L8 (pas 11) : la page substrat pleurote. Les mots de l'état « calculateur allumé » (`…Devis`, `grilleDevis`) sont
  // sans fiche tant qu'il est éteint. Un chiffre de culture (pourcentage) ne se change pas ici (R26, ecriture.ts).
  "page-substrat-pleurote": {
    fichier: "site/pages/substrat-pleurote-pro.json",
    type: "page-substrat-pleurote",
    nom: "Substrat pleurote pro",
    blocs: { "substrat-pleurote-pro-meta": "Pour Google", "substrat-pleurote-pro-haut": "Haut de la page",
      "substrat-pleurote-pro-ballot": "Le ballot", "substrat-pleurote-pro-positionnement": "Notre positionnement",
      "substrat-pleurote-pro-process": "Notre process", "substrat-pleurote-pro-phase": "Phase IV",
      "substrat-pleurote-pro-rendement": "Rendement", "substrat-pleurote-pro-varietes": "Notre gamme",
      "substrat-pleurote-pro-profils": "Pour qui", "substrat-pleurote-pro-circuit": "Producteur français",
      "substrat-pleurote-pro-cycle": "Cycle court", "substrat-pleurote-pro-commande": "Commande",
      "substrat-pleurote-pro-grille": "Grille tarifaire : texte et formulaire", "substrat-pleurote-pro-certification": "Certification",
      "substrat-pleurote-pro-faq": "Questions fréquentes", "substrat-pleurote-pro-devis": "Devis palette",
      "substrat-pleurote-pro-appel": "Une question ?" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "haut.etiquette": { libelle: "Petit mot au-dessus du titre", confort: 30 },
      "haut.titre": { libelle: "Grand titre", aide: TITRE_LONG, confort: 90 },
      "haut.description": { libelle: "Texte sous le titre", confort: 220 },
      "haut.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 36 },
      ...enteteLong("ballot"), ...parasLongs("ballot"),
      ...enteteLong("positionnement"), "positionnement.citation": { libelle: "Citation", aide: CITATION, confort: 200 },
      ...parasLongs("positionnement"),
      ...enteteLong("process"), ...parasLongs("process"),
      "process.encadre.titre": { libelle: "Titre de l'encadré", confort: 40 },
      "process.encadre.paragraphes[].accroche": { libelle: "Début en gras", confort: 30 },
      "process.encadre.paragraphes[].texte": { libelle: "Texte de l'encadré", confort: 500 },
      ...enteteLong("phase"), "phase.citation": { libelle: "Citation", aide: CITATION, confort: 260 },
      ...parasLongs("phase"), "phase.citationFin": { libelle: "Citation de fin", aide: CITATION, confort: 120 },
      ...enteteLong("rendement"), ...parasLongs("rendement"),
      "rendement.tableau.entetes.nom": { libelle: "Tableau : en-tête de gauche", confort: 40 },
      "rendement.tableau.entetes.valeur": { libelle: "Tableau : en-tête de droite", confort: 40 },
      "rendement.tableau.lignes[].nom": { libelle: "Tableau : paramètre", confort: 40 },
      "rendement.tableau.lignes[].valeur": { libelle: "Tableau : valeur", aide: CHIFFRE, confort: 30 },
      ...enteteLong("varietes"),
      "varietes.gris.titre": { libelle: "Sous-titre", confort: 50 },
      "varietes.gris.paragraphes[].texte": { libelle: "Texte", confort: 400 },
      "varietes.hybride.titre": { libelle: "Sous-titre", confort: 60 },
      "varietes.hybride.texte": { libelle: "Texte", confort: 400 },
      "varietes.encadre.etiquette": { libelle: "Titre de l'encadré", confort: 40 },
      "varietes.encadre.texte": { libelle: "Texte de l'encadré", confort: 300 },
      "varietes.hericium": { libelle: "Phrase vers l'hericium", confort: 260 },
      ...enteteLong("profils"),
      "profils.cartes[].etiquette": { libelle: "Petit mot de la carte", confort: 20 },
      "profils.cartes[].titre": { libelle: "Titre de la carte", confort: 60 },
      "profils.cartes[].texte": { libelle: "Texte de la carte", confort: 320 },
      "profils.cartes[].conseil.titre": { libelle: "Titre du conseil", confort: 50 },
      "profils.cartes[].conseil.citation": { libelle: "Citation du conseil", aide: CITATION, confort: 200 },
      ...enteteLong("circuit"), ...parasLongs("circuit"),
      ...enteteLong("cycle"), ...parasLongs("cycle"),
      ...enteteLong("commande"),
      "commande.chiffres[].etiquette": { libelle: "Petit mot du chiffre", confort: 20 },
      "commande.chiffres[].valeur": { libelle: "Chiffre", aide: CHIFFRE, confort: 24 },
      "commande.chiffres[].texte": { libelle: "Ligne sous le chiffre", confort: 70 },
      ...parasLongs("commande"),
      "commande.gros.texte": { libelle: "Texte « en gros »", confort: 400 },
      "commande.cgv": { libelle: "Phrase des conditions de vente", aide: "Le lien vers les conditions de vente se garde.", confort: 200 },
      ...enteteLong("grille"), ...parasLongs("grille"),
      "grille.formulaire.nom": { libelle: "Libellé « Nom »", aide: LIBELLE, confort: 24 },
      "grille.formulaire.email": { libelle: "Libellé « Email »", aide: LIBELLE, confort: 24 },
      "grille.formulaire.telephone": { libelle: "Libellé « Téléphone »", aide: LIBELLE, confort: 24 },
      "grille.formulaire.aideTelephone": { libelle: "Aide sous le téléphone", confort: 70 },
      "grille.formulaire.varietes": { libelle: "Libellé « Variétés »", aide: LIBELLE, confort: 30 },
      "grille.formulaire.volume": { libelle: "Libellé « Volume »", aide: LIBELLE, confort: 24 },
      "grille.formulaire.codePostal": { libelle: "Libellé « Code postal »", aide: LIBELLE, confort: 24 },
      "grille.formulaire.aideCodePostal": { libelle: "Aide sous le code postal", confort: 70 },
      ...enteteLong("certification"), "certification.citation": { libelle: "Citation", aide: CITATION, confort: 260 },
      ...parasLongs("certification"),
      ...enteteLong("faq"),
      "faq.questions[].question": { libelle: "Question", aide: FAQ_GOOGLE, confort: 90 },
      "faq.questions[].citation": { libelle: "Citation de la réponse", aide: FAQ_GOOGLE, confort: 260 },
      "faq.questions[].paragraphes[].texte": { libelle: "Réponse", aide: FAQ_GOOGLE, confort: 500 },
      ...enteteLong("devis"),
      "devis.texte": { libelle: "Texte", confort: 200 },
      "devis.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 30 },
      "appel.titre": { libelle: "Titre", confort: 50 },
      "appel.description": { libelle: "Texte", confort: 120 },
      "appel.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
    },
  },

  // Lot L8 (pas 11) : la page substrat eryngii. Un chiffre de culture (pourcentage) ne se change pas ici (R26).
  "page-substrat-eryngii": {
    fichier: "site/pages/substrat-eryngii-panicaut.json",
    type: "page-substrat-eryngii",
    nom: "Substrat eryngii",
    blocs: { "substrat-eryngii-panicaut-meta": "Pour Google", "substrat-eryngii-panicaut-haut": "Haut de la page",
      "substrat-eryngii-panicaut-presentation": "Qu'est-ce que c'est", "substrat-eryngii-panicaut-choix": "Notre choix",
      "substrat-eryngii-panicaut-caracteristiques": "Caractéristiques", "substrat-eryngii-panicaut-rendement": "Rendement",
      "substrat-eryngii-panicaut-hygiene": "Hygiène de culture", "substrat-eryngii-panicaut-profils": "Pour qui",
      "substrat-eryngii-panicaut-commande": "Commande et livraison", "substrat-eryngii-panicaut-faq": "Questions fréquentes",
      "substrat-eryngii-panicaut-devis": "Devis", "substrat-eryngii-panicaut-appel": "Une question ?" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "haut.etiquette": { libelle: "Petit mot au-dessus du titre", confort: 30 },
      "haut.titre": { libelle: "Grand titre", aide: TITRE_LONG, confort: 90 },
      "haut.description": { libelle: "Texte sous le titre", confort: 220 },
      "haut.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 30 },
      ...enteteLong("presentation"), "presentation.citation": { libelle: "Citation", aide: CITATION, confort: 200 },
      "presentation.intro": { libelle: "Premier texte", confort: 400 },
      "presentation.noms.etiquette": { libelle: "Titre de l'encadré", confort: 30 },
      "presentation.noms.texte": { libelle: "Texte de l'encadré", confort: 120 },
      ...parasLongs("presentation"),
      ...enteteLong("choix"), "choix.citation": { libelle: "Citation", aide: CITATION, confort: 200 }, ...parasLongs("choix"),
      ...enteteLong("caracteristiques"), "caracteristiques.citation": { libelle: "Citation", aide: CITATION, confort: 120 },
      ...parasLongs("caracteristiques"),
      "caracteristiques.chiffres[].etiquette": { libelle: "Petit mot du chiffre", confort: 30 },
      "caracteristiques.chiffres[].valeur": { libelle: "Chiffre", aide: CHIFFRE, confort: 20 },
      "caracteristiques.chiffres[].texte": { libelle: "Ligne sous le chiffre", confort: 110 },
      "caracteristiques.commande": { libelle: "Phrase de commande", confort: 200 },
      ...enteteLong("rendement"), "rendement.citation": { libelle: "Citation", aide: CITATION, confort: 200 },
      ...parasLongs("rendement"),
      "rendement.tableau.entetes.nom": { libelle: "Tableau : en-tête de gauche", confort: 40 },
      "rendement.tableau.entetes.valeur": { libelle: "Tableau : en-tête de droite", confort: 40 },
      "rendement.tableau.lignes[].nom": { libelle: "Tableau : paramètre", confort: 40 },
      "rendement.tableau.lignes[].valeur": { libelle: "Tableau : valeur", aide: CHIFFRE, confort: 30 },
      "rendement.densite": { libelle: "Texte sous le tableau", confort: 260 },
      ...enteteLong("hygiene"),
      "hygiene.moucherons.titre": { libelle: "Sous-titre", confort: 60 },
      "hygiene.moucherons.paragraphes[].texte": { libelle: "Texte", confort: 400 },
      "hygiene.erreurs.titre": { libelle: "Sous-titre de la liste", confort: 40 },
      "hygiene.erreurs.liste[].texte": { libelle: "Point de la liste", aide: "Le début en gras se met en valeur.", confort: 220 },
      ...enteteLong("profils"),
      "profils.cartes[].titre": { libelle: "Titre de la carte", confort: 50 },
      "profils.cartes[].texte": { libelle: "Texte de la carte", confort: 320 },
      "profils.approche": { libelle: "Phrase en gras", confort: 90 },
      "profils.citation": { libelle: "Citation", aide: CITATION, confort: 220 },
      "profils.essai": { libelle: "Texte sous la citation", confort: 360 },
      "profils.bonus.accroche": { libelle: "Encadré : début en gras", confort: 40 },
      "profils.bonus.texte": { libelle: "Encadré : texte", confort: 260 },
      ...enteteLong("commande"), ...parasLongs("commande"),
      "commande.cgv": { libelle: "Phrase des conditions de vente", aide: "Le lien vers les conditions de vente se garde.", confort: 200 },
      ...enteteLong("faq"),
      "faq.questions[].question": { libelle: "Question", aide: FAQ_GOOGLE, confort: 90 },
      "faq.questions[].citation": { libelle: "Citation de la réponse", aide: FAQ_GOOGLE, confort: 260 },
      "faq.questions[].paragraphes[].texte": { libelle: "Réponse", aide: FAQ_GOOGLE, confort: 500 },
      ...enteteLong("devis"),
      "devis.texte": { libelle: "Texte", confort: 200 },
      "devis.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 30 },
      "appel.titre": { libelle: "Titre", confort: 50 },
      "appel.description": { libelle: "Texte", confort: 120 },
      "appel.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
    },
  },

  // Lot L8 (pas 11) : la page substrat hericium. Un chiffre de culture (pourcentage) ne se change pas ici (R26).
  "page-substrat-hericium": {
    fichier: "site/pages/substrat-hericium-pro.json",
    type: "page-substrat-hericium",
    nom: "Substrat hericium pro",
    blocs: { "substrat-hericium-pro-meta": "Pour Google", "substrat-hericium-pro-haut": "Haut de la page", "substrat-hericium-pro-dispo": "Bandeau : disponibilité",
      "substrat-hericium-pro-presentation": "Pourquoi le hericium est différent", "substrat-hericium-pro-methode": "Notre méthode",
      "substrat-hericium-pro-caracteristiques": "Caractéristiques", "substrat-hericium-pro-rendement": "Rendement", "substrat-hericium-pro-forme": "Bûche ou ballot",
      "substrat-hericium-pro-cas": "Cas client", "substrat-hericium-pro-saison": "Disponibilité", "substrat-hericium-pro-livraison": "Livraison",
      "substrat-hericium-pro-faq": "Questions fréquentes", "substrat-hericium-pro-interet": "Prochaine campagne", "substrat-hericium-pro-appel": "Une question ?" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "haut.etiquette": { libelle: "Petit mot au-dessus du titre", confort: 30 },
      "haut.titre": { libelle: "Grand titre", aide: TITRE_LONG, confort: 90 },
      "haut.description": { libelle: "Texte sous le titre", confort: 260 },
      "haut.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 40 },
      "dispo.texte": { libelle: "Bandeau", aide: "Les liens et le gras se gardent.", confort: 560 },
      "dispo.question": { libelle: "Phrase sous le bandeau", confort: 160 },
      ...enteteLong("presentation"), "presentation.citation": { libelle: "Citation", aide: CITATION, confort: 200 },
      "presentation.bref": { libelle: "Phrase sous la citation", confort: 160 },
      "presentation.intro": { libelle: "Premier texte", confort: 400 },
      "presentation.noms.etiquette": { libelle: "Titre de l'encadré", confort: 30 },
      "presentation.noms.texte": { libelle: "Texte de l'encadré", confort: 120 },
      "presentation.choix": { libelle: "Texte", confort: 400 },
      "presentation.citationFrais": { libelle: "Deuxième citation", aide: CITATION, confort: 160 },
      "presentation.precision": { libelle: "Dernier texte", confort: 300 },
      ...enteteLong("methode"), "methode.citation": { libelle: "Citation", aide: CITATION, confort: 240 }, ...parasLongs("methode"),
      "methode.cartes[].titre": { libelle: "Titre de la carte", confort: 70 },
      "methode.cartes[].texte": { libelle: "Texte de la carte", confort: 260 },
      "methode.encadre.accroche": { libelle: "Encadré : début en gras", confort: 70 },
      "methode.encadre.texte": { libelle: "Encadré : texte", confort: 320 },
      "methode.gravite.titre": { libelle: "Sous-titre", confort: 70 },
      "methode.gravite.paragraphes[].texte": { libelle: "Texte", confort: 320 },
      ...enteteLong("caracteristiques"), ...parasLongs("caracteristiques"),
      "caracteristiques.chiffres[].etiquette": { libelle: "Petit mot du chiffre", confort: 40 },
      "caracteristiques.chiffres[].valeur": { libelle: "Chiffre", aide: CHIFFRE, confort: 20 },
      "caracteristiques.aspect.titre": { libelle: "Titre de l'encadré", confort: 80 },
      "caracteristiques.aspect.texte": { libelle: "Texte de l'encadré", confort: 400 },
      ...enteteLong("rendement"), ...parasLongs("rendement"),
      "rendement.tableau.entetes.nom": { libelle: "Tableau : en-tête de gauche", confort: 40 },
      "rendement.tableau.entetes.valeur": { libelle: "Tableau : en-tête de droite", confort: 40 },
      "rendement.tableau.lignes[].nom": { libelle: "Tableau : paramètre", confort: 40 },
      "rendement.tableau.lignes[].valeur": { libelle: "Tableau : valeur", aide: CHIFFRE, confort: 30 },
      "rendement.fenetre": { libelle: "Texte sous le tableau", confort: 300 },
      ...enteteLong("forme"), ...parasLongs("forme"),
      ...enteteLong("cas"), "cas.citation": { libelle: "Citation", aide: CITATION, confort: 300 }, ...parasLongs("cas"),
      ...enteteLong("saison"), ...parasLongs("saison"),
      ...enteteLong("livraison"), ...parasLongs("livraison"),
      "livraison.cgv": { libelle: "Phrase des conditions de vente", aide: "Le lien vers les conditions de vente se garde.", confort: 200 },
      ...enteteLong("faq"),
      "faq.questions[].question": { libelle: "Question", aide: FAQ_GOOGLE, confort: 90 },
      "faq.questions[].citation": { libelle: "Citation de la réponse", aide: FAQ_GOOGLE, confort: 260 },
      "faq.questions[].paragraphes[].texte": { libelle: "Réponse", aide: FAQ_GOOGLE, confort: 500 },
      ...enteteLong("interet"),
      "interet.texte": { libelle: "Texte", confort: 260 },
      "interet.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 30 },
      "appel.titre": { libelle: "Titre", confort: 50 },
      "appel.description": { libelle: "Texte", confort: 120 },
      "appel.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
    },
  },

  // Lot L8 (pas 11) : la page de pédagogie (phase IV). Un chiffre de culture (pourcentage) ne se change pas ici (R26).
  "page-substrat-incube": {
    fichier: "site/pages/substrat-incube-pret-fructifier.json",
    type: "page-substrat-incube",
    nom: "Substrat incubé prêt à fructifier",
    blocs: { "substrat-incube-pret-fructifier-meta": "Pour Google", "substrat-incube-pret-fructifier-haut": "Haut de la page", "substrat-incube-pret-fructifier-raccourci": "Raccourci vers les substrats",
      "substrat-incube-pret-fructifier-phases": "Phase III vs phase IV", "substrat-incube-pret-fructifier-choc": "Choc thermique", "substrat-incube-pret-fructifier-gain": "Gain de temps",
      "substrat-incube-pret-fructifier-variantes": "Pour quelles variétés", "substrat-incube-pret-fructifier-appel": "Une question ?" },
    champs: {
      "meta.titre": { libelle: "Titre pour Google", aide: META_TITRE, confort: 80 },
      "meta.description": { libelle: "Description pour Google", aide: META_DESCRIPTION, confort: 240 },
      "haut.etiquette": { libelle: "Petit mot au-dessus du titre", confort: 30 },
      "haut.titre": { libelle: "Grand titre", aide: TITRE_LONG, confort: 90 },
      "haut.description": { libelle: "Texte sous le titre", confort: 220 },
      "haut.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 40 },
      "raccourci.titre": { libelle: "Titre de l'encart", confort: 50 },
      "raccourci.texte": { libelle: "Texte de l'encart", confort: 120 },
      "raccourci.liste[].texte": { libelle: "Ligne de la liste", aide: "Le lien du début se garde.", confort: 140 },
      "raccourci.suite": { libelle: "Phrase sous la liste", confort: 100 },
      ...enteteLong("phases"), "phases.texte": { libelle: "Texte", confort: 200 },
      "phases.liste[].etiquette": { libelle: "Nom de la phase", confort: 24 },
      "phases.liste[].texte": { libelle: "Texte de la phase", aide: "Le début en gras se met en valeur.", confort: 320 },
      "phases.concretement": { libelle: "Texte sous la liste", confort: 340 },
      ...enteteLong("choc"), "choc.citation": { libelle: "Citation", aide: CITATION, confort: 260 }, ...parasLongs("choc"),
      ...enteteLong("gain"), "gain.texte": { libelle: "Texte", confort: 160 },
      "gain.liste[].texte": { libelle: "Point de la liste", aide: "Le début en gras se met en valeur.", confort: 200 },
      "gain.retour": { libelle: "Texte sous la liste", confort: 340 },
      ...enteteLong("variantes"), "variantes.texte": { libelle: "Texte", aide: "Le lien vers les conditions de vente se garde.", confort: 260 },
      "variantes.cartes[].etiquette": { libelle: "Petit mot de la carte", confort: 20 },
      "variantes.cartes[].titre": { libelle: "Titre de la carte", confort: 40 },
      "variantes.cartes[].texte": { libelle: "Texte de la carte", confort: 160 },
      "variantes.cartes[].lien": { libelle: "Lien de la carte", aide: "Le lien, lui, ne change pas ici.", confort: 20 },
      "appel.titre": { libelle: "Titre", confort: 50 },
      "appel.description": { libelle: "Texte", confort: 120 },
      "appel.boutons[].texte": { libelle: "Bouton", aide: BOUTON, confort: 26 },
    },
  },

  // Lot L7 : l'en-tête et le pied, sur les 15 pages (l'app ne liste que les 6 pages de la charte). Les liens, les
  // textes pour lecteur d'écran, les liens vers les pages légales et « © … SCEA … » ne s'éditent pas ici.
  entete: {
    fichier: "site/partages/entete.json",
    type: "entete",
    nom: "En-tête",
    // Le menu du téléphone relit les mêmes mots, sans repère (un champ n'est choisi qu'une fois par page) : même nom.
    blocs: { entete: "En-tête", "entete-mobile": "En-tête" },
    champs: {
      "menu[].texte": { libelle: "Onglet du menu", aide: "Sur toutes les pages, et dans le menu du téléphone. Le lien ne change pas ici.", confort: 16 },
      "commander.texte": { libelle: "Bouton Commander", aide: BOUTON, confort: 16 },
    },
  },
  pied: {
    fichier: "site/partages/pied.json",
    type: "pied",
    nom: "Bas de page",
    champs: {
      texte: { libelle: "Présentation", aide: "Sur toutes les pages.", confort: 220 },
      "jeSuis.titre": { libelle: "Titre de colonne", confort: 20 },
      "jeSuis.liens[].texte": { libelle: "Lien", aide: BOUTON, confort: 20 },
      "jeCommande.titre": { libelle: "Titre de colonne", confort: 20 },
      "jeCommande.liens[].texte": { libelle: "Lien", aide: BOUTON, confort: 20 },
      "jExplore.titre": { libelle: "Titre de colonne", confort: 20 },
      "jExplore.liens[].texte": { libelle: "Lien", aide: BOUTON, confort: 20 },
    },
  },
};

// Pas 6 : chaque fiche reçoit la forme de ses blocs (blocs.ts : une seule table pour le composant, la fiche, champ.mjs).
for (const fiche of Object.values(FICHES)) {
  const formes = formesDuFichier(fiche.fichier);
  if (formes) fiche.formes = formes;
}
