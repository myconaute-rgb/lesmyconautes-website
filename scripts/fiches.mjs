#!/usr/bin/env node
/**
 * Les fiches d'édition, en JSON, pour l'atelier (projet 08, pas 2 ; rendu/11 § 6.1).
 *
 *   node scripts/fiches.mjs [<construction-d-apercu>]
 *
 * Sans argument : { fichiers, fiches, cadres } — les fichiers de contenu/ connus du schéma, ce que
 * l'éditeur montre pour chacun (src/contenu/edition.ts), et les cadres d'image (src/contenu/cadres.ts, pas 5).
 * Pas 6 : chaque fiche porte `formes` (réglages, crans, cran actuel, listes), plus `accents`, `sansCouleur`, `fichiersDePage`.
 * Pas 8 : `donnees` (src/contenu/donnees.ts : chaque donnée affichée, son nom, ses pages, sa note) et `mentionsPermises`.
 * Avec une construction d'aperçu (APERCU_BASE) : en plus, `pages` — chaque page, ses blocs
 * (data-bloc, data-repere) et ses champs (data-champ). C'est la carte que l'atelier lit pour savoir
 * quelles pages montrent un bloc partagé, sans rien supposer.
 *
 * Garde (pas 7, lot L3) : un nom de bloc n'appartient qu'à un fichier, sur tout le site. L'atelier passe au
 * contrôle du périmètre des NOMS de blocs : deux fichiers sous le même nom feraient chercher un texte changé sur une
 * page qui ne l'a pas. Une carte qui le viole sort en code 3, sans JSON : la publication s'arrête au périmètre.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parse } from "parse5";

const RACINE = process.cwd();
const { FICHIERS } = await import(join(RACINE, "src/contenu/schema.ts"));
const { FICHES } = await import(join(RACINE, "src/contenu/edition.ts"));

const { CADRES, NETTETE_SIGNALE } = await import(join(RACINE, "src/contenu/cadres.ts"));

const { NOMS_ACCENT, NOM_SANS_COULEUR } = await import(join(RACINE, "src/contenu/formes.ts"));
const { FICHIER_DE_PAGE } = await import(join(RACINE, "src/contenu/blocs.ts"));
const { DONNEES, MENTIONS_PERMISES } = await import(join(RACINE, "src/contenu/donnees.ts"));

// Pas 6 : les accents de page (R30) et le fichier de chaque page ; les formes de chaque bloc sont dans sa fiche (`formes`).
const sortie = { fichiers: Object.keys(FICHIERS), fiches: FICHES, cadres: CADRES, nettete: NETTETE_SIGNALE,
  accents: Object.entries(NOMS_ACCENT).map(([cle, nom]) => ({ cle, nom })), sansCouleur: NOM_SANS_COULEUR, fichiersDePage: FICHIER_DE_PAGE,
  donnees: DONNEES, mentionsPermises: [...MENTIONS_PERMISES] };

const carte = process.argv[2];
if (carte) {
  if (!existsSync(carte)) {
    console.error(`construction d'aperçu absente : ${carte}`);
    process.exit(2);
  }
  const pages = [];
  const marcher = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) marcher(p);
      else if (n.endsWith(".html")) pages.push(relative(carte, p).split(sep).join("/"));
    }
  };
  marcher(carte);
  const attr = (n, nom) => n.attrs?.find((a) => a.name === nom)?.value;
  sortie.pages = pages.sort().map((f) => {
    const blocs = [];
    const champs = [];
    const voir = (n) => {
      if (n.tagName) {
        const b = attr(n, "data-bloc");
        // Pas 6 : un bloc masqué est un <div hidden> qui garde son repère.
        if (b) blocs.push({ bloc: b, fichier: attr(n, "data-repere") ?? null, ...(n.attrs.some((a) => a.name === "hidden") ? { masque: true } : {}) });
        const c = attr(n, "data-champ");
        if (c) champs.push(c);
      }
      for (const e of (n.content ?? n).childNodes ?? []) voir(e);
    };
    voir(parse(readFileSync(join(carte, f), "utf8")));
    const chemin = "/" + f.replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "");
    const nom = chemin === "/" ? "accueil" : chemin.slice(1);
    return { page: nom, chemin, fichierHtml: f, blocs, champs };
  });
  const fichierDe = new Map();
  const fautes = [];
  for (const p of sortie.pages) {
    for (const b of p.blocs) {
      const deja = fichierDe.get(b.bloc);
      if (deja === undefined) fichierDe.set(b.bloc, b.fichier);
      else if (deja !== b.fichier) fautes.push(`bloc « ${b.bloc} » : ${deja} et ${b.fichier} (page ${p.chemin})`);
    }
  }
  if (fautes.length) {
    console.error(`Un nom de bloc doit n'avoir qu'un fichier :\n${[...new Set(fautes)].map((f) => `  • ${f}`).join("\n")}`);
    process.exit(3);
  }
}

process.stdout.write(JSON.stringify(sortie, null, 2) + "\n");
