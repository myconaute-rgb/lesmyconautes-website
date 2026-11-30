/**
 * Les données affichées par le site (projet 08, pas 8 ; brief rendu/18 § 4.5 à 4.7).
 *
 * Le tarif de la tournée et les mentions des variétés de la gamme vivent en base (décision D de Florestan). Le site en
 * porte une copie, contenu/donnees/publiques.json, que seule une publication de l'atelier écrit (R98) : l'écran
 * « Données affichées » du module « Le site » change la base, puis demande à l'atelier de publier la copie.
 *
 * Cette table dit, pour chaque donnée : son nom pour Aline, les pages de la charte qui la montrent, et une note. La
 * fiche d'édition la rend (`donnees`, scripts/fiches.mjs) ; l'atelier y lit le périmètre d'une publication (seules ces
 * pages peuvent bouger) et où constater ; `npm run verifier` contrôle sur la construction que chaque page citée montre
 * bien la valeur. /cgv n'est pas dans la charte (verrouillée, hors éditeur) mais lit le tarif (réponse 2 de Florestan).
 */
import { MENTIONS_FRAIS, VARIETES } from "./schema.ts";

export type CleDonnee = `tournee.${"particuliers" | "pros"}` | `mentions.frais.${(typeof VARIETES)[number]}`;

export type Donnee = {
  /** Le nom de la donnée à l'écran. */
  nom: string;
  /** Les pages qui la montrent (chemins du site). */
  pages: string[];
  /** Une phrase que l'écran montre avant de publier, ou rien. */
  note?: string;
};

/** Les pages qui montrent la gamme du frais (GammeSection). */
const PAGES_GAMME = ["/", "/pros", "/myconautes"];

const NOM_VARIETE: Record<(typeof VARIETES)[number], string> = {
  pleurote: "Pleurote",
  eryngii: "Eryngii",
  "black-pearl": "Black Pearl",
  hericium: "Hericium",
};

export const DONNEES: Record<CleDonnee, Donnee> = {
  "tournee.particuliers": {
    nom: "Tarif de la tournée, particuliers",
    pages: ["/", "/particuliers", "/cgv"],
    note: "Les CGV affichent aussi ce tarif.",
  },
  "tournee.pros": {
    nom: "Tarif de la tournée, pros",
    pages: ["/pros", "/cgv"],
    note: "Les CGV affichent aussi ce tarif.",
  },
  ...(Object.fromEntries(
    VARIETES.map((v) => [`mentions.frais.${v}`, { nom: `Mention de la carte ${NOM_VARIETE[v]} (gamme)`, pages: PAGES_GAMME }]),
  ) as Record<`mentions.frais.${(typeof VARIETES)[number]}`, Donnee>),
};

/** Les mentions permises sur une carte de gamme (liste fermée, la même qu'en base). */
export const MENTIONS_PERMISES = MENTIONS_FRAIS;

/** « 4,20€ » (la copie, sans espace) → « 4,20 € » (les CGV, une espace avant le symbole). Le chiffre ne change pas. */
export function prixEnTexte(prix: string): string {
  return prix.replace(/€$/, " €");
}
