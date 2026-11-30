/**
 * Pas 6 : les règles de la forme et de la structure, sur tout contenu/ (brief 17 § 4.5 à § 4.9).
 *
 * Fonctions pures : elles reçoivent `lire(fichier)` (l'arbre d'un fichier de contenu/, ou null). Le chargeur les joue à
 * chaque construction (une faute arrête le site, comme le schéma) ; scripts/champ.mjs les joue sur l'arbre d'après le
 * geste, pour refuser avec la phrase.
 *
 *   R29  un réglage non offert par le bloc (blocs.ts) ;
 *   R30  l'accent d'une page s'applique aux titres de ses blocs, sauf `sansAccent` ;
 *   R31  une couleur de titre sur un fond qui ne la laisse pas lire (PAIRES_ILLISIBLES) ;
 *   R3   un bloc qui porte la certification bio masqué (lot F1b) ;
 *   R50  le premier bloc d'une page masqué ;
 *   R51  le dernier élément visible d'une liste masqué (on masque le bloc) ; un masque là où la liste n'en offre pas ;
 *   R54  un réglage « ici » pour un bloc que la page ne montre pas ;
 *   R56  un bloc masqué que vise un lien (contenu/ ou code des pages).
 */
import { ACCENT, LISTE_DU_REGLAGE, paireIllisible, type Reglage } from "./formes.ts";
import { BLOCS, FICHIER_DE_PAGE, reglagesSur } from "./blocs.ts";
import { analyserTexte, type Noeud } from "./texte.ts";

type Arbre = Record<string, unknown>;
export type Lire = (fichier: string) => Arbre | null;
type Element = { id?: string; masque?: boolean };

/** La valeur au bout d'un chemin « /univers » ou « /rubriques/@x/questions » ("" : l'arbre). */
export function lireChemin(arbre: unknown, chemin: string): unknown {
  let v: unknown = arbre;
  for (const m of chemin.split("/").filter(Boolean)) {
    if (m.startsWith("@")) v = Array.isArray(v) ? v.find((x) => (x as Element)?.id === m.slice(1)) : undefined;
    else v = v && typeof v === "object" && !Array.isArray(v) ? (v as Arbre)[m] : undefined;
    if (v === undefined) return undefined;
  }
  return v;
}

/** La valeur d'un réglage (« titre.taille ») dans un objet forme. */
export const valeurDe = (forme: unknown, r: Reglage): string | undefined => {
  const [groupe, nom] = r.split(".");
  const v = (forme as Record<string, Record<string, unknown>> | undefined)?.[groupe]?.[nom];
  return typeof v === "string" ? v : undefined;
};

/** Deux formes, la seconde l'emportant réglage par réglage (« seulement ici », R54). */
export function fusionner(a: unknown, b: unknown): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const f of [a, b]) {
    if (!f || typeof f !== "object") continue;
    for (const [g, o] of Object.entries(f as Record<string, Record<string, string>>)) out[g] = { ...(out[g] ?? {}), ...o };
  }
  return out;
}

/**
 * La forme d'un bloc sur une page : celle du bloc, puis (bloc partagé) celle de la page sous `ici.<nom>` ; son masque ;
 * l'accent de la page.
 */
export function formeEffective(nom: string, page: string, lire: Lire) {
  const d = BLOCS[nom];
  if (!d) throw new Error(`forme : bloc inconnu « ${nom} »`);
  const arbre = lire(d.fichier);
  const objet = (arbre ? lireChemin(arbre, d.chemin) : undefined) as { forme?: unknown; masque?: boolean } | undefined;
  const fichierPage = FICHIER_DE_PAGE[page];
  const arbrePage = fichierPage ? lire(fichierPage) : null;
  const ici = d.partage ? (lireChemin(arbrePage, `/ici/${nom}`) as { forme?: unknown; masque?: boolean } | undefined) : undefined;
  const accent = (arbrePage?.accent as keyof typeof ACCENT | undefined) ?? undefined;
  return {
    forme: fusionner(objet?.forme, ici?.forme),
    masque: d.partage ? ici?.masque === true : objet?.masque === true,
    accent,
  };
}

/** La couleur du titre d'un bloc sur une page (nom de couleur), ou null : celle d'aujourd'hui. */
export function couleurDuTitre(nom: string, page: string, lire: Lire): string | null {
  const { forme, accent } = formeEffective(nom, page, lire);
  const propre = valeurDe(forme, "titre.couleur");
  if (propre) return propre;
  if (accent && !BLOCS[nom].sansAccent) return ACCENT[accent].titre.replace(/^text-/, "");
  return null;
}

/** Les listes d'un bloc qui répondent à une clé de fiche (« rubriques[].questions » : une par rubrique). */
export function listesDe(objet: unknown, cle: string, chemin = ""): { chemin: string; liste: Element[] }[] {
  const [tete, ...reste] = cle.split(".");
  const liste = tete.endsWith("[]");
  const nomCle = liste ? tete.slice(0, -2) : tete;
  const v = objet && typeof objet === "object" ? (objet as Arbre)[nomCle] : undefined;
  if (!reste.length) return Array.isArray(v) ? [{ chemin: `${chemin}/${nomCle}`, liste: v as Element[] }] : [];
  if (liste) {
    if (!Array.isArray(v)) return [];
    return v.flatMap((x) => listesDe(x, reste.join("."), `${chemin}/${nomCle}/@${(x as Element).id}`));
  }
  return listesDe(v, reste.join("."), `${chemin}/${nomCle}`);
}

/** Les cibles de tous les liens de contenu/ : objets Lien ({ page?, ancre }) et liens écrits dans un texte. */
export function liensDuContenu(fichiers: readonly string[], lire: Lire): { page: string | null; ancre: string; fichier: string }[] {
  const out: { page: string | null; ancre: string; fichier: string }[] = [];
  const pageDuFichier = (f: string) => Object.entries(FICHIER_DE_PAGE).find(([, v]) => v === f)?.[0] ?? null;
  const noeuds = (ns: Noeud[], f: string) => {
    for (const n of ns) {
      if (n.t === "lien" && "ancre" in n.cible && n.cible.ancre) {
        out.push({ page: "page" in n.cible ? n.cible.page : pageDuFichier(f), ancre: n.cible.ancre, fichier: f });
      }
      if ("enfants" in n) noeuds(n.enfants, f);
    }
  };
  const marcher = (v: unknown, f: string) => {
    if (typeof v === "string") {
      if (v.includes("](")) noeuds(analyserTexte(v, { liens: true, italique: true, gras: true, lignes: true, jetons: true }).noeuds, f);
    } else if (Array.isArray(v)) v.forEach((x) => marcher(x, f));
    else if (v && typeof v === "object") {
      const o = v as Arbre;
      if (typeof o.ancre === "string" && (o.page === undefined || typeof o.page === "string") && Object.keys(o).every((k) => k === "ancre" || k === "page")) {
        out.push({ page: typeof o.page === "string" ? o.page : pageDuFichier(f), ancre: o.ancre, fichier: f });
      }
      Object.values(o).forEach((x) => marcher(x, f));
    }
  };
  for (const f of fichiers) {
    const a = lire(f);
    if (a) marcher(a, f);
  }
  return out;
}

/**
 * Toutes les fautes de forme et de structure de contenu/. `ancresDuCode` : les liens « #ancre » ou « /page#ancre » écrits
 * dans les pages et composants (pas encore migrés), lus par l'appelant.
 */
export function fautesDeForme(fichiers: readonly string[], lire: Lire, ancresDuCode: { page: string | null; ancre: string; fichier: string }[] = []): string[] {
  const fautes: string[] = [];
  const liens = [...liensDuContenu(fichiers, lire), ...ancresDuCode];
  for (const [nom, d] of Object.entries(BLOCS)) {
    const arbre = lire(d.fichier);
    if (!arbre) continue;
    const objet = lireChemin(arbre, d.chemin) as Arbre | undefined;
    if (!objet) continue;
    for (const page of d.pages) {
      const { forme, masque } = formeEffective(nom, page, lire);
      const offerts = reglagesSur(nom, page);
      for (const [g, o] of Object.entries(forme)) {
        for (const [k, v] of Object.entries(o)) {
          const r = `${g}.${k}` as Reglage;
          if (!offerts[r]) fautes.push(`bloc « ${nom} » (${page}) : le réglage « ${r} » n'est pas offert (R29)`);
          else if (!Object.hasOwn(LISTE_DU_REGLAGE[r], v)) fautes.push(`bloc « ${nom} » (${page}) : « ${v} » n'est pas un cran de « ${r} » (R29)`);
        }
      }
      const couleur = couleurDuTitre(nom, page, lire);
      const paire = couleur ? paireIllisible(couleur, d.fond) : null;
      if (paire) fautes.push(`bloc « ${nom} » (${page}) : ${paire.phrase} (R31)`);
      if (masque && d.premier?.includes(page)) fautes.push(`bloc « ${nom} » (${page}) : le premier bloc d'une page ne se masque pas (R50)`);
      if (masque && d.verrou) fautes.push(`bloc « ${nom} » (${page}) : ce bloc porte la certification bio, verrouillée : il ne se masque pas (R3)`);
      const ancre = d.ancres?.[page];
      if (masque && ancre) {
        for (const l of liens) {
          if (l.ancre === ancre && (l.page ?? page) === page) fautes.push(`bloc « ${nom} » (${page}) : un lien y mène (${l.fichier}, #${ancre}) (R56)`);
        }
      }
    }
    for (const [cle, dl] of Object.entries(d.listes ?? {})) {
      const relative = d.chemin ? cle.split(".").slice(1).join(".") : cle;
      for (const { chemin, liste } of listesDe(objet, relative, d.chemin)) {
        const masques = liste.filter((x) => x.masque === true);
        if (masques.length && !dl.masque) fautes.push(`${d.fichier} ${chemin} : ses éléments ne se masquent pas (R51)`);
        if (liste.length && masques.length === liste.length) fautes.push(`${d.fichier} ${chemin} : il reste au moins un élément visible ; masque le bloc (R51)`);
      }
    }
  }
  // « Seulement ici » : seulement pour un bloc partagé que la page montre.
  for (const [page, f] of Object.entries(FICHIER_DE_PAGE)) {
    const ici = lire(f)?.ici as Arbre | undefined;
    for (const nom of Object.keys(ici ?? {})) {
      if (!BLOCS[nom]?.partage || !BLOCS[nom].pages.includes(page)) fautes.push(`${f} : « ici.${nom} », un bloc partagé que ${page} ne montre pas (R54)`);
    }
  }
  return fautes;
}

/** Les liens à ancre écrits dans le code (href="#x", href="/page#x"), d'une liste de fichiers sources { nom, texte, page }. */
export function ancresDansLeCode(sources: { nom: string; texte: string; page: string | null }[]) {
  const out: { page: string | null; ancre: string; fichier: string }[] = [];
  for (const s of sources) {
    for (const m of s.texte.matchAll(/(?:href|cibleEcrire)=["'{`]+(\/[a-z0-9-]*)?#([a-z0-9-]+)["'}`]/g)) {
      out.push({ page: m[1] ?? s.page, ancre: m[2], fichier: s.nom });
    }
  }
  return out;
}
