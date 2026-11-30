/**
 * Le mode aperçu de l'éditeur du site (projet 08, pas 2 et 3 ; rendu/04 § 4.2).
 *
 * L'atelier construit l'aperçu avec APERCU_BASE=/site/apercu/ : même `astro build`, même arbre,
 * plus des repères d'édition et le script d'édition. Sans cette variable (Cloudflare, sessions),
 * tout ce fichier ne rend rien : la construction publique est celle de main, à l'octet.
 *
 * Trois attributs, et seulement ceux-là (le comparateur, mode --apercu, les ignore) :
 *   data-bloc="faq"                      sur l'élément qui porte un bloc ;
 *   data-repere="site/partages/faq.json" sur ce même élément : le fichier de contenu/ du bloc ;
 *   data-champ="/rubriques/@conservation/questions/@congeler/reponse" sur chaque texte éditable.
 *
 * Le script d'édition (pas 3) est un seul <script> en ligne, en bas de page. Il porte, dans cet ordre :
 *   1. le moteur de texte du site (texte.ts), compilé pour le navigateur : la MÊME fonction que la construction ;
 *   2. les données de l'édition : la source de chaque fichier éditable (ce que l'atelier connaît : main + brouillon),
 *      les règles de chaque champ (signes permis, limite) et les liens externes ;
 *   3. src/contenu/apercu/edition.js.
 * Rien de tout cela ne passe par public/ ni par _astro/ : il partirait sur le site public.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { z } from "astro/zod";
import { FICHIERS, REGLES_DU_TEXTE } from "./schema.ts";
import { FICHES } from "./edition.ts";
import { BLOCS, FICHIER_DE_PAGE } from "./blocs.ts";
import { chargerLiens, lireFichier } from "./charger.ts";
import type { Regles } from "./texte.ts";

/** La base de l'aperçu, ou rien. Une seule façon de construire l'aperçu : la variable seule le déclenche. */
const BASE = process.env.APERCU_BASE?.trim() || "";

export const APERCU = BASE !== "";

type Attributs = Record<string, string>;

/** Le repère d'un champ éditable : `{ "data-champ": chemin }` en aperçu, rien sinon. */
export function repere(chemin: string): Attributs {
  return APERCU ? { "data-champ": chemin } : {};
}

/** Le repère d'un bloc : son nom et son fichier de contenu/, en aperçu seulement. */
export function repereBloc(nom: string, fichier: string): Attributs {
  return APERCU ? { "data-bloc": nom, "data-repere": fichier } : {};
}

/**
 * Pas 8 : la pastille d'une donnée affichée (tarif de tournée, mention d'une variété) : `{ "data-donnee": cle }` en
 * aperçu, rien sinon. Un clic dessus ne choisit aucun texte : l'app dit « C'est une donnée, pas un texte ».
 */
export function repereDonnee(cle: string): Attributs {
  return APERCU ? { "data-donnee": cle } : {};
}

/* ── Les règles d'un champ, lues dans le schéma ─────────────────── */

type Zod = z.ZodType & { def?: { type?: string }; unwrap?: () => Zod; shape?: Record<string, Zod>; element?: Zod };

/** Le schéma d'un champ de fiche (« rubriques[].questions[].reponse »), en descendant objets, listes, facultatifs. */
function schemaDeCle(racine: Zod, cle: string): Zod | null {
  let s: Zod | undefined = racine;
  const deballer = () => { while (s?.def?.type === "optional" && s.unwrap) s = s.unwrap(); };
  for (const morceau of cle.split(".")) {
    deballer();
    const liste = morceau.endsWith("[]");
    s = s?.shape?.[liste ? morceau.slice(0, -2) : morceau];
    if (liste) { deballer(); s = s?.element; }
  }
  deballer();
  return s ?? null;
}

/** Les règles de chaque champ éditable, par fichier puis par clé de fiche. Un champ sans règles connues arrête la construction. */
export function reglesDesChamps(): Record<string, Record<string, Regles & { max: number }>> {
  const out: Record<string, Record<string, Regles & { max: number }>> = {};
  for (const fiche of Object.values(FICHES)) {
    const schema = FICHIERS[fiche.fichier as keyof typeof FICHIERS] as unknown as Zod;
    out[fiche.fichier] = {};
    for (const cle of Object.keys(fiche.champs)) {
      const feuille = schemaDeCle(schema, cle);
      const regles = feuille && REGLES_DU_TEXTE.get(feuille);
      if (!regles) throw new Error(`aperçu : le champ « ${cle} » de ${fiche.fichier} n'a pas de règles de texte dans le schéma`);
      out[fiche.fichier][cle] = regles;
    }
  }
  return out;
}

/* ── Le script d'édition ─────────────────────────────────────────── */

/** texte.ts compilé pour le navigateur, par l'esbuild de Vite (lu à l'exécution : jamais mis dans un paquet). */
function moteurDeTexte(): string {
  const exiger = createRequire(createRequire(join(process.cwd(), "package.json")).resolve("vite"));
  const { transformSync } = exiger("esbuild") as typeof import("esbuild");
  const source = readFileSync(join(process.cwd(), "src/contenu/texte.ts"), "utf8");
  return transformSync(source, { loader: "ts", format: "iife", globalName: "texteSite", target: "es2019", charset: "utf8" }).code;
}

/** Du JSON sûr dans un <script> en ligne : ni « </script », ni « <!-- », ni séparateurs de ligne JavaScript. */
const jsonEnLigne = (v: unknown) =>
  JSON.stringify(v)
    .replace(/</g, "\\u003c")
    .split(String.fromCharCode(0x2028)).join("\\u2028")
    .split(String.fromCharCode(0x2029)).join("\\u2029");

/** Les données de l'édition : une ligne reconnaissable, que le script relit dans une page rechargée. */
export const MARQUE_DONNEES = "var donneesEdition = ";

/**
 * Le script d'édition, assemblé à la construction et posé en ligne en bas de page (aperçu seulement).
 * Il ne passe jamais par public/ ni par un fichier de _astro/ : il partirait sur le site public.
 */
let enCache: { code: string; base: string } | null = null;

export function scriptEdition(): { code: string; base: string } | null {
  if (!APERCU) return null;
  if (enCache) return enCache;
  const sources: Record<string, unknown> = {};
  for (const fiche of Object.values(FICHES)) sources[fiche.fichier] = lireFichier(fiche.fichier as keyof typeof FICHIERS);
  const liens = Object.fromEntries(
    Object.entries(chargerLiens()).filter(([, v]) => v && typeof v === "object").map(([k, v]) => [k, { adresse: (v as { adresse: string }).adresse }]),
  );
  // Pas 6 : où vit chaque bloc réglable (le message « bloc » du script envoie son état au module), et le fichier de
  // chaque page (accent, « seulement ici »).
  const blocs = Object.fromEntries(Object.entries(BLOCS).map(([n, d]) => [n, { fichier: d.fichier, chemin: d.chemin, partage: !!d.partage }]));
  const donnees = { sources, regles: reglesDesChamps(), liens, blocs, pages: FICHIER_DE_PAGE };
  const script = readFileSync(join(process.cwd(), "src/contenu/apercu/edition.js"), "utf8");
  const code = `(function () {\n${moteurDeTexte()}\n${MARQUE_DONNEES}${jsonEnLigne(donnees)};\n${script}\n})();`;
  enCache = { code, base: BASE };
  return enCache;
}
