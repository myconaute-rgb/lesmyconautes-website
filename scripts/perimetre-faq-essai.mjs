#!/usr/bin/env node
/**
 * Preuve de l'exception FAQ du périmètre (pas 11, R62, brief rendu/21 § 4.4) : `comparer-html.mjs --perimetre`
 * laisse changer le JSON-LD FAQPage d'une page seulement si sa FAQ est touchée ET si chaque question et réponse
 * pour Google égale celle de la page. Cinq cas, joués sur de petites pages fabriquées :
 *   vert  — la FAQ touchée, la page et Google changent ensemble ;
 *   rouge — Google change, la page non (FAQ touchée) ;
 *   rouge — la page change, Google garde l'ancienne réponse ;
 *   rouge — autre chose que les textes change dans le JSON-LD (son @id) ;
 *   rouge — Google change alors que la FAQ n'est pas touchée.
 *   node scripts/perimetre-faq-essai.mjs   → code 0 si les cinq verdicts sont les attendus.
 */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const ld = (q, r, id = "https://lesmyconautes.fr/x/#faq") => JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage",
  "@id": id, mainEntity: [{ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } }] });
const page = ({ q, r, ldQ = q, ldR = r, id, carte = false }) => {
  const bloc = carte ? ' data-bloc="x-faq" data-fichier="site/pages/x.json"' : "";
  const champ = (c) => (carte ? ` data-champ="${c}"` : "");
  return `<!DOCTYPE html><html lang="fr"><head><title>X</title></head><body>`
    + `<script type="application/ld+json">${ld(ldQ, ldR, id)}</script>`
    + `<section${bloc}><details class="group"><summary><span${champ("/faq/questions/@a/question")}>${q}</span><span aria-hidden="true">+</span></summary>`
    + `<div class="pb-4"><p${champ("/faq/questions/@a/paragraphes/@reponse/texte")}>${r}</p></div></details></section>`
    + `<section><p>Le reste de la page.</p></section></body></html>`;
};

const AVANT = { q: "Quel rendement ?", r: "Autour de <strong>20 %</strong>, sur 2 à 3 volées." };
const NEUF = { q: "Quel rendement attendre ?", r: "Autour de <strong>20 %</strong> du poids du sac, sur 2 à 3 volées." };
const CAS = [
  { nom: "FAQ touchée, page et Google ensemble", attendu: "vert", blocs: "x-faq",
    controle: { ...NEUF, ldR: "Autour de 20 % du poids du sac, sur 2 à 3 volées." } },
  { nom: "Google change, la page non", attendu: "rouge", blocs: "x-faq",
    controle: { ...AVANT, ldR: "Autour de 20 %, sur 2 à 3 volées, garanti." } },
  { nom: "la page change, Google garde l'ancienne réponse", attendu: "rouge", blocs: "x-faq",
    controle: { ...NEUF, ldQ: AVANT.q, ldR: "Autour de 20 %, sur 2 à 3 volées." } },
  { nom: "le JSON-LD change hors des textes (@id)", attendu: "rouge", blocs: "x-faq",
    controle: { ...NEUF, ldR: "Autour de 20 % du poids du sac, sur 2 à 3 volées.", id: "https://exemple.fr/#faq" } },
  { nom: "Google change, FAQ non touchée", attendu: "rouge", blocs: "x-autre",
    controle: { ...AVANT, ldR: "Autour de 20 % du poids, sur 2 à 3 volées." } },
];

const base = mkdtempSync(join(tmpdir(), "perimetre-faq-"));
let ok = true;
try {
  CAS.forEach((cas, i) => {
    const d = join(base, String(i));
    const ecrire = (dossier, html) => { mkdirSync(join(d, dossier, "x"), { recursive: true }); writeFileSync(join(d, dossier, "x", "index.html"), html); };
    // Le témoin : la page d'avant, son JSON-LD tiré de son texte (stripHtml).
    ecrire("temoin", page({ ...AVANT, ldR: "Autour de 20 %, sur 2 à 3 volées." }));
    ecrire("controle", page(cas.controle));
    ecrire("carte", page({ ...cas.controle, carte: true }));
    const r = spawnSync(process.execPath, [join(import.meta.dirname, "comparer-html.mjs"), "--perimetre", join(d, "temoin"), join(d, "controle"),
      "--carte", join(d, "carte"), "--blocs", cas.blocs], { encoding: "utf8" });
    const verdict = r.status === 0 ? "vert" : "rouge";
    const bon = verdict === cas.attendu;
    ok &&= bon;
    const raison = (r.stdout.split("\n").find((l) => /données structurées|hors des blocs/.test(l)) ?? "").trim();
    console.log(`${bon ? "✓" : "✗"} ${cas.nom} : ${verdict} (attendu ${cas.attendu})${raison ? ` — ${raison}` : ""}`);
  });
} finally {
  rmSync(base, { recursive: true, force: true });
}
console.log(ok ? "\nVERT : les cinq verdicts sont les attendus." : "\nROUGE");
process.exit(ok ? 0 : 1);
