/**
 * L'adresse d'un lien du contenu (projet 08, lot L2) : une page, une ancre, ou un lien externe nommé.
 * Les liens ne s'éditent pas (verrouillés) ; l'adresse d'un externe vit dans contenu/site/partages/liens.json.
 */
import { chargerLiens } from "./charger.ts";

type Lien = { page: string; ancre?: string } | { ancre: string } | { externe: string };

export function adresse(lien: Lien): string {
  if ("externe" in lien) {
    const l = (chargerLiens() as Record<string, unknown>)[lien.externe] as { adresse: string } | undefined;
    if (!l) throw new Error(`lien externe inconnu : « ${lien.externe} »`);
    return l.adresse;
  }
  if ("page" in lien) return lien.ancre ? `${lien.page}#${lien.ancre}` : lien.page;
  return `#${lien.ancre}`;
}

/** target et rel d'un lien qui sort du site, comme avant la migration (« href.startsWith("http") »). */
export const sortant = (href: string) =>
  href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {};
