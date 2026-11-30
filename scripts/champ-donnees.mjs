/**
 * Le geste « donnees » de scripts/champ.mjs (projet 08, pas 8 ; brief rendu/18 § 4.4 et § 4.6).
 *
 * L'app lit la copie fabriquée par la base (fn_site_publiques) et la donne à l'atelier, qui la fait juger ici, par le
 * schéma du main qu'il vient de lire, avant de l'écrire dans contenu/donnees/publiques.json. Personne ne « tape » une
 * donnée : le geste porte l'objet entier.
 *
 *   geste : { geste: "donnees", fichier: "donnees/publiques.json", apres: { schema, verrou, tournee, mentions } }
 *   arbre : le fichier tel que l'atelier le connaît (dernier main)
 *
 * Sortie :
 *   { etat: "ok", donnees: true, apres, texte, cles, pages, remplacer, blocs, resume, nomBloc }
 *     apres     l'objet, clés rangées comme le fichier d'aujourd'hui (schema, verrou, tournee, mentions ; variétés dans
 *               l'ordre de VARIETES) : un tarif changé ne touche qu'une ligne du fichier ;
 *     texte     le fichier à écrire (forme machine, R97) ;
 *     cles      les données qui changent (« tournee.particuliers », « mentions.frais.pleurote ») ;
 *     pages     les pages qui les montrent (src/contenu/donnees.ts) : le seul périmètre permis, et où constater ;
 *     remplacer pour le périmètre (« 4,20€=>4,30€ ») : un tarif ne change que son chiffre ;
 *     blocs     pour le périmètre : « gamme » si une mention change (la pastille paraît ou disparaît dans ce bloc) ;
 *     resume    pour l'historique : « Tarif de la tournée, particuliers : 4,20€ → 4,30€ ».
 *   { etat: "refuse", regle, raison }   regle : « fichier », « schema », « verrou », « rien »
 */
import { join } from "node:path";

export async function gesteDonnees(geste, arbre, { racine }) {
  const { FICHIERS, VARIETES, enFrancais } = await import(join(racine, "src/contenu/schema.ts"));
  const { DONNEES } = await import(join(racine, "src/contenu/donnees.ts"));
  const refuser = (regle, raison) => ({ etat: "refuse", regle, raison });

  if (geste.fichier !== "donnees/publiques.json") return refuser("fichier", "Une donnée affichée vit dans donnees/publiques.json");
  const apres = geste.apres;
  if (!apres || typeof apres !== "object" || Array.isArray(apres)) return refuser("schema", "La copie n'est pas un objet");
  const r = FICHIERS["donnees/publiques.json"].safeParse(apres, { error: enFrancais });
  if (!r.success) return refuser("schema", [...new Set(r.error.issues.map((i) => `${i.path.join(".")} : ${i.message}`))].join(" ; "));
  if (apres.verrou !== "base") return refuser("verrou", "La copie vient de la base (verrou « base »)");

  // L'objet rangé comme le fichier : schema, verrou, tournee (particuliers, pros), mentions.frais (ordre de VARIETES).
  const frais = {};
  for (const v of VARIETES) if (apres.mentions.frais[v] !== undefined) frais[v] = apres.mentions.frais[v];
  const range = {
    schema: apres.schema,
    verrou: apres.verrou,
    tournee: { particuliers: apres.tournee.particuliers, pros: apres.tournee.pros },
    mentions: { frais },
  };

  const avant = arbre && typeof arbre === "object" ? arbre : {};
  const cles = [];
  const remplacer = [];
  const resume = [];
  for (const p of ["particuliers", "pros"]) {
    const a = avant.tournee?.[p], b = range.tournee[p];
    if (a === b) continue;
    cles.push(`tournee.${p}`);
    if (typeof a === "string") remplacer.push(`${a}=>${b}`);
    resume.push(`${DONNEES[`tournee.${p}`].nom} : ${a ?? "rien"} → ${b}`);
  }
  for (const v of VARIETES) {
    const a = avant.mentions?.frais?.[v], b = range.mentions.frais[v];
    if (a === b) continue;
    cles.push(`mentions.frais.${v}`);
    resume.push(`${DONNEES[`mentions.frais.${v}`].nom} : ${a ? `« ${a} »` : "aucune"} → ${b ? `« ${b} »` : "aucune"}`);
  }
  const verrouChange = avant.verrou !== range.verrou;
  if (!cles.length && !verrouChange) return refuser("rien", "La copie du site est déjà celle de la base");
  // Deux tarifs qui échangent leurs valeurs ne se prouvent pas par remplacement : on refuse, l'un après l'autre.
  const anciens = remplacer.map((x) => x.split("=>")[0]);
  if (remplacer.some((x) => anciens.includes(x.split("=>")[1]))) {
    return refuser("rien", "Deux tarifs qui échangent leur valeur : publie-les l'un après l'autre");
  }

  const pages = [...new Set(cles.flatMap((c) => DONNEES[c].pages))].sort();
  return {
    etat: "ok",
    donnees: true,
    apres: range,
    texte: JSON.stringify(range, null, 2) + "\n",
    cles,
    pages,
    remplacer,
    blocs: cles.some((c) => c.startsWith("mentions.")) ? ["gamme"] : [],
    resume: resume.length ? resume.join(" ; ") : "La copie dit maintenant qu'elle vient de la base",
    nomBloc: "Données affichées",
  };
}
