/**
 * Bloc « notre gamme » — la forme des 6 encarts (accueil, /pros, /myconautes).
 *
 * Éditeur du site, lot L2 : les mots vivent dans contenu/site/partages/gamme.json, et la mention
 * « Bientôt de retour ! » dans contenu/donnees/publiques.json (une donnée de variété, R98).
 * Pas 5 (lot I4) : l'image et son texte alternatif aussi (gamme.json). Ici ne reste que la couleur de
 * chaque carte, par son id (pas 6).
 */
export type TonGamme = "mauve" | "jaune" | "bleu" | "sable" | "orange" | "anis";

export interface FormeCarteGamme {
  tone: TonGamme;
}

export const FORME_GAMME: Record<string, FormeCarteGamme> = {
  pleurote: { tone: "mauve" },
  eryngii: { tone: "jaune" },
  "black-pearl": { tone: "bleu" },
  hericium: { tone: "sable" },
  epicerie: { tone: "orange" },
  substrat: { tone: "anis" },
};
