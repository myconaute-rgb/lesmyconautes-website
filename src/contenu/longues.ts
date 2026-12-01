/**
 * Les pages longues (pages substrat, lot L8, pas 11) : ce que la page ET ses données structurées lisent ensemble.
 *
 * R62 : la FAQ visible et le JSON-LD `FAQPage` viennent du même texte du contenu. La réponse se rend une fois en HTML
 * (`htmlReponse`, même rendu que la page) ; le JSON-LD en garde le texte nu (`stripHtml`, l'ancienne fonction de
 * l'ancien src/data/faqs/_utils.ts, à l'identique).
 */
import { REGLES } from "./schema.ts";
import { rendreTexte, type Contexte } from "./texte.ts";

export type QuestionLongue = { id: string; question: string; citation?: string; paragraphes: { id: string; texte: string }[] };

/**
 * Strip basique du HTML pour générer la version plain text destinée au JSON-LD (venue de l'ancien src/data/faqs/_utils.ts).
 * - Conserve le texte des balises inline (<strong>, <em>, <sup>, <a>)
 * - Conserve le texte des blocs (<p>, <blockquote>) en les séparant par un espace
 * - Décode &nbsp; → espace normal
 * - Collapse les espaces multiples
 */
export function stripHtml(html: string): string {
  return html
    .replace(/<\/(p|blockquote|div)>\s*<(p|blockquote|div)[^>]*>/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** La classe d'un paragraphe de réponse : rien pour le premier élément, « mt-2 » pour ceux qui suivent. */
export const classeParagraphe = (q: QuestionLongue, rang: number) => (rang > 0 || q.citation ? "mt-2" : undefined);

/** Le HTML de la question (texte nu le plus souvent). */
export const htmlQuestion = (q: QuestionLongue, ctx: Contexte) => rendreTexte(q.question, REGLES.question, ctx);

/** Le HTML de la réponse, tel que la page le montre (sans les repères de l'aperçu, qui ne portent pas de texte). */
export function htmlReponse(q: QuestionLongue, ctx: Contexte, classeCitation: string): string {
  const citation = q.citation ? `<blockquote class="${classeCitation}">${rendreTexte(q.citation, REGLES.long, ctx)}</blockquote>` : "";
  const paras = q.paragraphes.map((p, i) => {
    const c = classeParagraphe(q, i);
    return `<p${c ? ` class="${c}"` : ""}>${rendreTexte(p.texte, REGLES.long, ctx)}</p>`;
  });
  return citation + paras.join("");
}

/** Les questions pour FaqLd : la question et la réponse en texte nu, tirées du même rendu que la page. */
export const faqLd = (questions: QuestionLongue[], ctx: Contexte, classeCitation = "") =>
  questions.map((q) => ({ question: stripHtml(htmlQuestion(q, ctx)), answer: stripHtml(htmlReponse(q, ctx, classeCitation)) }));
