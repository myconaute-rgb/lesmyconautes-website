/**
 * Bloc « notre gamme » — la forme des 6 encarts (accueil, /pros, /myconautes).
 *
 * Éditeur du site, lot L2 : les mots vivent dans contenu/site/partages/gamme.json, et la mention
 * « Bientôt de retour ! » dans contenu/donnees/publiques.json (une donnée de variété, R98).
 * Ici ne restent que l'image, son texte alternatif et la couleur de chaque carte, par son id
 * (images : pas 5 ; couleurs : pas 6). Les textes alternatifs des variétés viennent de `varieties.ts`,
 * aligné sur la table DB `public.varieties`.
 */
import type { ImageMetadata } from "astro";
import { VARIETIES } from "./varieties";
import epiceriePicklesPic from "../assets/photos/epicerie-pickles.jpg";
import substratBlocPic from "../assets/photos/substrat-bloc.jpg";

const byCode = Object.fromEntries(VARIETIES.map((v) => [v.varietyCode, v]));

export type TonGamme = "mauve" | "jaune" | "bleu" | "sable" | "orange" | "anis";

export interface FormeCarteGamme {
  image: ImageMetadata;
  imageAlt: string;
  tone: TonGamme;
}

export const FORME_GAMME: Record<string, FormeCarteGamme> = {
  pleurote: { image: byCode.PLEUROTE.image!, imageAlt: byCode.PLEUROTE.imageAlt!, tone: "mauve" },
  eryngii: { image: byCode.ERYNGII.image!, imageAlt: byCode.ERYNGII.imageAlt!, tone: "jaune" },
  "black-pearl": { image: byCode.BLACK_PEARL.image!, imageAlt: byCode.BLACK_PEARL.imageAlt!, tone: "bleu" },
  hericium: { image: byCode.HERICIUM.image!, imageAlt: byCode.HERICIUM.imageAlt!, tone: "sable" },
  epicerie: { image: epiceriePicklesPic, imageAlt: "Pickles d'Eryngii — épicerie fine Les Myconautes", tone: "orange" },
  substrat: { image: substratBlocPic, imageAlt: "Sacs de substrat inoculé prêts à fructifier — Les Myconautes", tone: "anis" },
};
