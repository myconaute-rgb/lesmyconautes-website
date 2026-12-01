/**
 * Interrupteur du calculateur de devis de substrat (cadrage ops `docs/aide_aline/devis_substrat`).
 *
 * Le calculateur est fusionné dans main ÉTEINT, pour que l'éditeur du site avance par-dessus au lieu de diverger :
 *   - le vrai site (Cloudflare Pages, branche main) garde les pages d'avant, à l'identique (prouvé par
 *     `npm run comparer` entre une construction de main avant la fusion et une après) ;
 *   - toute préversion (une autre branche, dont `devis-substrat`, celle qu'Aline teste) montre le calculateur,
 *     sauf une branche `eteint/…` : elle se construit comme main, pour voir sur sa préversion un changement des
 *     pages d'avant (lot C du brief ops BRIEF-APPEL-AU-CENTRE.md, 01/12/2026) ;
 *   - en local : `DEVIS_APERCU=1 npm run build` pour le voir.
 *
 * Ouvrir aux clients = passer DEVIS_OUVERT à true (avec les gestes côté serveur du cadrage § 7, étape 6 : go de
 * Florestan). Après l'ouverture : retirer l'interrupteur et les blocs « d'avant » qu'il garde.
 * Pages concernées : agriculteurs, substrat-pleurote-pro, politique-confidentialite (cherchez `DEVIS_ACTIF`).
 */
export const DEVIS_OUVERT = false;

const branche = process.env.CF_PAGES_BRANCH ?? "";

export const DEVIS_ACTIF: boolean =
  DEVIS_OUVERT || process.env.DEVIS_APERCU === "1" ||
  (branche !== "" && branche !== "main" && !branche.startsWith("eteint/"));
