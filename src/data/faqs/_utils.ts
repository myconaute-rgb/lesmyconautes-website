/**
 * Utilitaires partagés pour les FAQ.
 *
 * Single source of truth : chaque FAQ stocke `answerHtml` (rendu visible) ET
 * fournit via `toLdItems()` la version plain text pour le JSON-LD `FAQPage`.
 *
 * RÈGLE STRICTE : `answerLd` (texte JSON-LD) doit représenter exactement le
 * même contenu que `answerHtml` rendu — sinon Google sanctionne pour cloaking.
 */

export interface FaqItem {
  question: string;
  /** HTML autorisé : <strong>, <em>, <a>, <sup>, <blockquote>, <p>. */
  answerHtml: string;
}

export interface FaqLdItem {
  question: string;
  answer: string;
}

/** Le texte nu d'un HTML : une seule fonction, partagée avec les pages migrées (src/contenu/longues.ts, R62). */
import { stripHtml } from "../../contenu/longues.ts";
export { stripHtml };

export function toLdItems(items: readonly FaqItem[]): FaqLdItem[] {
  return items.map((it) => ({
    question: it.question,
    answer: stripHtml(it.answerHtml),
  }));
}
