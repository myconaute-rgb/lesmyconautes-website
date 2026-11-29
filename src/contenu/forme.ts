/**
 * Pas 6 : ce qu'un composant lit de la forme de son bloc (brief 17 § 4.4).
 *
 *   const f = formeDe("univers", Astro.url);
 *   f.masque                        le bloc est masqué sur cette page (il rend un <div hidden> avec son repère) ;
 *   f.classe("titre.taille")        la classe du réglage : celle d'aujourd'hui tant que rien n'est choisi ;
 *   f.sousTitre("text-anis")        la couleur du petit titre : celle de l'accent de la page, sinon celle d'aujourd'hui ;
 *   f.visibles(liste)               les éléments non masqués.
 */
import { ACCENT, LISTE_DU_REGLAGE, classe, type Reglage } from "./formes.ts";
import { BLOCS, reglagesSur } from "./blocs.ts";
import { formeEffective, valeurDe } from "./regles-forme.ts";
import { lireFichier } from "./charger.ts";

/** La page d'une adresse de construction : « / », « /pros » (sans la base de l'aperçu, sans « / » final). */
export function pageDe(url: URL): string {
  const base = process.env.APERCU_BASE?.trim() || "/";
  let p = url.pathname;
  if (p.startsWith(base)) p = "/" + p.slice(base.length);
  p = p.replace(/index\.html$/, "").replace(/\.html$/, "").replace(/(.)\/$/, "$1");
  return p || "/";
}

const lire = (f: string) => {
  try {
    return lireFichier(f as never) as Record<string, unknown>;
  } catch {
    return null;
  }
};

export function formeDe(nom: string, url: URL) {
  const d = BLOCS[nom];
  if (!d) throw new Error(`forme : bloc inconnu « ${nom} » (src/contenu/blocs.ts)`);
  const page = pageDe(url);
  const { forme, masque, accent } = formeEffective(nom, page, lire);
  const offerts = reglagesSur(nom, page);
  return {
    page,
    masque,
    classe(r: Reglage): string {
      const decl = offerts[r];
      if (!decl) throw new Error(`forme : le bloc « ${nom} » n'offre pas « ${r} » (src/contenu/blocs.ts)`);
      const v = valeurDe(forme, r);
      if (r === "titre.couleur" && v === undefined && accent && !d.sansAccent) return ACCENT[accent].titre;
      return classe(v, LISTE_DU_REGLAGE[r], decl.defaut, decl.actuel);
    },
    sousTitre(defaut: string): string {
      return accent ? ACCENT[accent].sousTitre : defaut;
    },
    visibles<T extends { masque?: boolean }>(liste: T[]): T[] {
      return liste.filter((x) => x.masque !== true);
    },
  };
}
