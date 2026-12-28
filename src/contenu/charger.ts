/**
 * Le chargeur du contenu : lit, valide, résout (projet 08, lot L0).
 *
 * - Lit les fichiers JSON de contenu/ (à la racine du dépôt).
 * - Les valide par le schéma. Une erreur arrête la construction, avec le fichier
 *   et le champ en clair : « contenu/site/partages/faq.json, champ rubriques[0].titre : … ».
 * - Résout : donne aux composants le contexte du moteur de texte (liens externes).
 *
 * Il tourne à la construction (Node), jamais dans le navigateur.
 */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type { z } from "astro/zod";
import { FICHIERS, enFrancais, type Appel, type Faq, type Gamme, type GrilleLivraison, type Liens, type Livraison,
         type PageAccueil, type Publiques, type Contact, type PageContact, type PageParticuliers, type PagePros, type PageMyconautes, type PageAgriculteurs, type Devis, type Entete, type Pied, type AideEurope, type Page404, type PageSubstratPleurote, type PageSubstratEryngii, type PageSubstratHericium, type PageSubstratIncube } from "./schema.ts";
import type { Contexte } from "./texte.ts";
import { ancresDansLeCode, fautesDeForme } from "./regles-forme.ts";

/** La racine de contenu/. La construction part toujours de la racine du dépôt. */
export const RACINE_CONTENU = join(process.cwd(), "contenu");

type Chemin = keyof typeof FICHIERS;

export class ErreurContenu extends Error {
  fichier: string;
  details: string[];
  constructor(fichier: string, details: string[]) {
    super(`Contenu invalide — contenu/${fichier}\n${details.map((d) => `  • ${d}`).join("\n")}`);
    this.name = "ErreurContenu";
    this.fichier = fichier;
    this.details = details;
  }
}

const champ = (chemin: readonly PropertyKey[]) =>
  chemin.reduce<string>((s, k) => (typeof k === "number" ? `${s}[${k}]` : s ? `${s}.${String(k)}` : String(k)), "") || "(racine)";

/** Chaque liste d'objets à `id` a des id uniques (règle R93 : un id ne se réutilise pas). */
function idsEnDouble(v: unknown, chemin = ""): string[] {
  const out: string[] = [];
  if (Array.isArray(v)) {
    const vus = new Set<string>();
    v.forEach((x, i) => {
      const id = (x as { id?: unknown })?.id;
      if (typeof id === "string") {
        if (vus.has(id)) out.push(`champ ${chemin}[${i}].id : « ${id} » est déjà pris dans cette liste`);
        vus.add(id);
      }
      out.push(...idsEnDouble(x, `${chemin}[${i}]`));
    });
  } else if (v && typeof v === "object") {
    for (const [k, x] of Object.entries(v)) out.push(...idsEnDouble(x, chemin ? `${chemin}.${k}` : k));
  }
  return out;
}

/**
 * Brief 15 § 4.7 (temps de l'aperçu) : un fichier lu et validé est gardé le temps d'une construction, repéré par sa date
 * et sa taille. En mode dev, un fichier changé change de date : il se relit et se revalide. On rend toujours une copie :
 * un composant qui modifierait ce qu'il reçoit ne toucherait pas les autres.
 */
const LUS = new Map<string, { date: number; taille: number; donnees: unknown }>();

/** Lit et valide un fichier. Lève ErreurContenu au moindre écart. */
export function lireFichier<C extends Chemin>(chemin: C): z.infer<(typeof FICHIERS)[C]> {
  const complet = join(RACINE_CONTENU, chemin);
  if (!existsSync(complet)) throw new ErreurContenu(chemin, ["fichier absent"]);
  const etat = statSync(complet);
  const connu = LUS.get(chemin);
  if (connu && connu.date === etat.mtimeMs && connu.taille === etat.size) return structuredClone(connu.donnees) as never;
  const donnees = lireEtValider(chemin, complet);
  LUS.set(chemin, { date: etat.mtimeMs, taille: etat.size, donnees });
  return structuredClone(donnees) as never;
}

function lireEtValider<C extends Chemin>(chemin: C, complet: string): z.infer<(typeof FICHIERS)[C]> {
  let brut: unknown;
  try {
    brut = JSON.parse(readFileSync(complet, "utf8"));
  } catch (e) {
    throw new ErreurContenu(chemin, [`JSON illisible : ${(e as Error).message}`]);
  }
  const r = FICHIERS[chemin].safeParse(brut, { error: enFrancais });
  // Toutes les fautes d'un coup : celles du schéma, puis les id en double.
  const fautes = r.success ? [] : r.error.issues.map((i) => `champ ${champ(i.path)} : ${i.message}`);
  fautes.push(...idsEnDouble(brut));
  if (fautes.length || !r.success) throw new ErreurContenu(chemin, fautes);
  return r.data as never;
}

/** Les fichiers partagés, par leur nom (« faq » → contenu/site/partages/faq.json). */
const PARTAGES = {
  faq: "site/partages/faq.json",
  gamme: "site/partages/gamme.json",
  livraison: "site/partages/livraison.json",
  "grille-livraison": "site/partages/grille-livraison.json",
  "envie-de-gouter": "site/partages/envie-de-gouter.json",
  contact: "site/partages/contact.json",
  devis: "site/partages/devis.json",
  entete: "site/partages/entete.json",
  pied: "site/partages/pied.json",
  "aide-europe": "site/partages/aide-europe.json",
} as const satisfies Record<string, Chemin>;

export function chargerPartage(nom: "faq"): Faq;
export function chargerPartage(nom: "gamme"): Gamme;
export function chargerPartage(nom: "livraison"): Livraison;
export function chargerPartage(nom: "grille-livraison"): GrilleLivraison;
export function chargerPartage(nom: "envie-de-gouter"): Appel;
export function chargerPartage(nom: "contact"): Contact;
export function chargerPartage(nom: "devis"): Devis;
export function chargerPartage(nom: "entete"): Entete;
export function chargerPartage(nom: "pied"): Pied;
export function chargerPartage(nom: "aide-europe"): AideEurope;
export function chargerPartage(nom: keyof typeof PARTAGES) {
  return lireFichier(PARTAGES[nom]);
}

/** Le fichier d'une page migrée (L2 : l'accueil ; L3 : contact ; L4 : particuliers ; L5 : pros, myconautes ; L6 : agriculteurs ; L8 : 404). */
export function chargerPage(nom: "accueil"): PageAccueil;
export function chargerPage(nom: "contact"): PageContact;
export function chargerPage(nom: "particuliers"): PageParticuliers;
export function chargerPage(nom: "pros"): PagePros;
export function chargerPage(nom: "myconautes"): PageMyconautes;
export function chargerPage(nom: "agriculteurs"): PageAgriculteurs;
export function chargerPage(nom: "404"): Page404;
export function chargerPage(nom: "substrat-pleurote-pro"): PageSubstratPleurote;
export function chargerPage(nom: "substrat-eryngii-panicaut"): PageSubstratEryngii;
export function chargerPage(nom: "substrat-hericium-pro"): PageSubstratHericium;
export function chargerPage(nom: "substrat-incube-pret-fructifier"): PageSubstratIncube;
export function chargerPage(nom: "accueil" | "contact" | "particuliers" | "pros" | "myconautes" | "agriculteurs" | "404"
  | "substrat-pleurote-pro" | "substrat-eryngii-panicaut" | "substrat-hericium-pro"
  | "substrat-incube-pret-fructifier") {
  return lireFichier(`site/pages/${nom}.json`);
}

/** Les données publiques (tarif, mentions) : une copie de données métier, jamais éditée comme un texte (R98). */
export function chargerDonnees(): Publiques {
  return lireFichier("donnees/publiques.json");
}

export function chargerLiens(): Liens {
  return lireFichier("site/partages/liens.json");
}

/** Le contexte du moteur de texte. La classe des liens vient du composant, jamais du contenu. */
export function contexteTexte(options: Omit<Contexte, "liens"> = {}): Contexte {
  return { ...options, liens: chargerLiens() };
}

/**
 * Valide TOUT contenu/ : chaque fichier présent doit être connu du schéma et valide.
 * Rend la liste des erreurs (vide = tout va bien). Appelée au début de chaque construction
 * (integration.ts) et par `npm run verifier`.
 */
export function verifierTout(): string[] {
  const erreurs: string[] = [];
  if (!existsSync(RACINE_CONTENU)) return ["dossier contenu/ absent"];
  const presents: string[] = [];
  const marcher = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) marcher(p);
      else presents.push(relative(RACINE_CONTENU, p).split(sep).join("/"));
    }
  };
  marcher(RACINE_CONTENU);
  for (const f of presents.sort()) {
    if (!(f in FICHIERS)) {
      erreurs.push(`contenu/${f} : fichier inconnu du schéma (src/contenu/schema.ts, FICHIERS)`);
      continue;
    }
    try {
      lireFichier(f as Chemin);
    } catch (e) {
      erreurs.push((e as Error).message);
    }
  }
  // Pas 6 : la forme et la structure, entre fichiers (R29 à R31, R50, R51, R54, R56). Seulement sur un contenu valide.
  if (!erreurs.length) erreurs.push(...fautesDeForme(Object.keys(FICHIERS), (f) => lireFichier(f as Chemin), ancresDuCodeDuSite()));
  return erreurs;
}

/** Les liens à ancre écrits dans les pages et composants (R56) : une page vise ses propres ancres, un composant toutes. */
export function ancresDuCodeDuSite() {
  const sources: { nom: string; texte: string; page: string | null }[] = [];
  for (const [dossier, pages] of [["src/pages", true], ["src/components", false]] as const) {
    const d = join(process.cwd(), dossier);
    for (const n of readdirSync(d)) {
      if (!n.endsWith(".astro")) continue;
      const page = pages ? (n === "index.astro" ? "/" : `/${n.replace(/\.astro$/, "")}`) : null;
      sources.push({ nom: `${dossier}/${n}`, texte: readFileSync(join(d, n), "utf8"), page });
    }
  }
  return ancresDansLeCode(sources);
}
