#!/usr/bin/env node
/**
 * Pas 6 : la preuve que chaque réglage de blocs.ts est lu, et ne change que son bloc (brief 17 § 7).
 *
 *   node scripts/formes-essai.mjs [--garder]
 *
 * Copie le dépôt dans un dossier temporaire (node_modules en lien), construit le site tel quel (« base », public et
 * aperçu), puis, par tours :
 *   1. forme : à chaque tour, chaque bloc reçoit UN réglage (le k-ième qu'il offre), sur un cran autre que l'actuel ;
 *      sur chaque page : seuls les blocs touchés changent (comparateur --perimetre) et la classe du cran y est ;
 *   2. accent : un accent sur chaque page de la charte ; seuls des blocs changent, et chaque titre non exempté porte la
 *      couleur de l'accent ;
 *   3. masques : chaque bloc masquable, et un élément de chaque liste qui se masque ; seuls ces blocs changent ;
 *   4. une copie (gamme) et un ordre (univers) ; seuls ces blocs changent ;
 *   5. (F1b) une copie et un ordre sur chaque autre page ; la copie d'une espèce garde sa couleur.
 * Rouge : code 1, avec ce qui manque. Mutation vue : un composant qui ne lit plus un réglage rend le tour rouge.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { parse } from "parse5";

const RACINE = process.cwd();
const { BLOCS, FICHIER_DE_PAGE, reglagesSur } = await import(join(RACINE, "src/contenu/blocs.ts"));
const { LISTE_DU_REGLAGE, ACCENT, EQUIVALENTS, paireIllisible } = await import(join(RACINE, "src/contenu/formes.ts"));
const { listesDe } = await import(join(RACINE, "src/contenu/regles-forme.ts"));
const garder = process.argv.includes("--garder");

const TMP = mkdtempSync(join(tmpdir(), "formes-essai-"));
const COPIE = join(TMP, "site");
cpSync(RACINE, COPIE, { recursive: true, filter: (s) => !/\/(node_modules|dist|\.git|\.astro)(\/|$)/.test(s.slice(RACINE.length)) });
symlinkSync(join(RACINE, "node_modules"), join(COPIE, "node_modules"));
const ORIGINAL = Object.fromEntries(
  [...new Set(Object.values(BLOCS).map((d) => d.fichier).concat(Object.values(FICHIER_DE_PAGE)))].map((f) => [f, readFileSync(join(COPIE, "contenu", f), "utf8")]),
);
const remettre = () => { for (const [f, t] of Object.entries(ORIGINAL)) writeFileSync(join(COPIE, "contenu", f), t); };
const lireJ = (f) => JSON.parse(readFileSync(join(COPIE, "contenu", f), "utf8"));
const ecrireJ = (f, a) => writeFileSync(join(COPIE, "contenu", f), JSON.stringify(a, null, 2) + "\n");

function construire(sortie, apercu = false) {
  const env = { ...process.env };
  if (apercu) env.APERCU_BASE = "/site/apercu/"; else delete env.APERCU_BASE;
  try {
    execFileSync("npx", ["astro", "build", "--outDir", sortie], { cwd: COPIE, env, stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    throw new Error(`construction en échec (${sortie}) :\n${String(e.stderr ?? e.stdout).slice(-1500)}`);
  }
}
/** Les noms de base des images sous une valeur (pour --anciennes : un masque peut retirer la dernière page qui l'affiche). */
function imagesSous(v, out = new Set()) {
  if (typeof v === "string") { const m = /^(?:photos|icons)\/(?:[a-z0-9-]+\/)*([a-z0-9-]+)\.(?:jpg|png)$/.exec(v); if (m) out.add(m[1]); }
  else if (Array.isArray(v)) v.forEach((x) => imagesSous(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => imagesSous(x, out));
  return out;
}
const anciennes = new Set();
function perimetre(temoin, controle, carte, blocs) {
  const extra = anciennes.size ? ["--anciennes", [...anciennes].join(",")] : [];
  try {
    const s = execFileSync("node", [join(RACINE, "scripts/comparer-html.mjs"), "--perimetre", temoin, controle, "--carte", carte, "--blocs", blocs.join(","), ...extra, "--json"], { encoding: "utf8", maxBuffer: 64e6 });
    return JSON.parse(s);
  } catch (e) {
    try { return JSON.parse(e.stdout); } catch { return { vert: false, differences: [{ lignes: [String(e.stderr).slice(0, 800)] }] }; }
  }
}
const pages = (d) => {
  const out = [];
  const marcher = (x) => { for (const n of readdirSync(x)) { const p = join(x, n); if (statSync(p).isDirectory()) marcher(p); else if (n.endsWith(".html")) out.push(relative(d, p).split(sep).join("/")); } };
  marcher(d);
  return out;
};
const cheminDe = (f) => "/" + f.replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "");
const enfants = (n) => (n.content ?? n).childNodes ?? [];
const attr = (n, k) => n.attrs?.find((a) => a.name === k)?.value;
/** Les classes de chaque élément sous chaque data-bloc, lues dans la construction publique à l'aide de la carte (même arbre). */
function classesParBloc(publique, carte) {
  const out = new Map();
  const marcher = (a, c, bloc) => {
    const b = c?.tagName ? attr(c, "data-bloc") ?? bloc : bloc;
    if (b && a.tagName) { if (!out.has(b)) out.set(b, []); out.get(b).push(attr(a, "class") ?? ""); }
    const ka = enfants(a), kc = c ? enfants(c).filter((x) => !(x.tagName === "script" && !attr(x, "src") && !attr(x, "type"))) : [];
    for (let i = 0; i < ka.length; i++) marcher(ka[i], kc[i], b);
  };
  marcher(parse(publique), parse(carte), null);
  return out;
}

const fautes = [];
const t0 = Date.now();
const BASE = join(TMP, "base"), CARTE = join(TMP, "base-apercu");
console.log(`copie : ${COPIE}`);
construire(BASE);
construire(CARTE, true);
console.log(`base construite (${((Date.now() - t0) / 1000).toFixed(1)} s)`);

/** Écrit une forme sur un bloc (partout : son fichier ; un bloc de page : sous son chemin). */
function poserForme(nom, r, cran) {
  const d = BLOCS[nom];
  const a = lireJ(d.fichier);
  const objet = d.chemin ? a[d.chemin.slice(1)] : a;
  const [g, k] = r.split(".");
  objet.forme ??= {};
  objet.forme[g] = { ...(objet.forme[g] ?? {}), [k]: cran };
  ecrireJ(d.fichier, a);
}
/** Un cran qui rend autre chose que la classe d'aujourd'hui, sur toutes les pages du bloc. */
function autreCran(nom, r) {
  const liste = LISTE_DU_REGLAGE[r];
  for (const cran of Object.keys(liste)) {
    const ok = BLOCS[nom].pages.every((p) => {
      const decl = reglagesSur(nom, p)[r];
      if (!decl || decl.actuel === cran) return false;
      const cls = liste[cran];
      return cls !== decl.defaut && !(EQUIVALENTS[r]?.[cran] ?? []).includes(decl.defaut) && cls !== "";
    });
    if (ok) return cran;
  }
  return null;
}
function tour(nomTour, pose, attendus) {
  remettre();
  const touches = pose();
  if (!touches.length) return false;
  const sortie = join(TMP, nomTour);
  construire(sortie);
  const carte = attendus.carte ? (construire(`${sortie}-apercu`, true), `${sortie}-apercu`) : CARTE;
  const rapport = perimetre(BASE, sortie, carte, touches);
  if (!rapport.vert) fautes.push(`${nomTour} : hors des blocs touchés (${touches.join(", ")}) :\n${JSON.stringify(rapport.differences ?? rapport, null, 1).slice(0, 1500)}`);
  if (attendus.classes) {
    for (const f of pages(sortie)) {
      const page = cheminDe(f);
      const vus = classesParBloc(readFileSync(join(sortie, f), "utf8"), readFileSync(join(carte, f), "utf8"));
      for (const [nom, cls] of attendus.classes(page)) {
        const toutes = (vus.get(nom) ?? []).map((c) => ` ${c} `);
        if (!toutes.some((c) => cls.split(" ").every((x) => c.includes(` ${x} `)))) fautes.push(`${nomTour} : page ${page}, bloc « ${nom} » : classe « ${cls} » absente`);
      }
    }
  }
  console.log(`${nomTour} : ${touches.length} blocs touchés, ${rapport.vert ? "périmètre vert" : "PÉRIMÈTRE ROUGE"}`);
  return true;
}

/* 1. Les réglages, un par bloc et par tour. */
for (let k = 0; ; k++) {
  const poses = [];
  const ok = tour(`forme-${k}`, () => {
    for (const [nom, d] of Object.entries(BLOCS)) {
      const r = Object.keys(reglagesSur(nom, d.pages[0])).filter((x) => x !== "titre.couleur" || true)[k];
      if (!r) continue;
      const cran = autreCran(nom, r);
      if (!cran) { console.log(`  (bloc « ${nom} » : « ${r} » n'a aucun autre cran visible)`); continue; }
      poserForme(nom, r, cran);
      poses.push([nom, r, cran]);
    }
    return [...new Set(poses.map(([n]) => n))];
  }, {
    classes: (page) => poses.filter(([n]) => BLOCS[n].pages.includes(page)).map(([n, r, c]) => [n, LISTE_DU_REGLAGE[r][c]]),
  });
  if (!ok) break;
}

/* 2. L'accent (sauf sur une page où il rendrait un titre illisible : R31 le refuse, champ.mjs le dit). */
const accentIllisible = (accent, page) => Object.values(BLOCS).some((d) => d.pages.includes(page) && !d.sansAccent
  && paireIllisible(ACCENT[accent].titre.replace(/^text-/, ""), d.fond));
for (const accent of Object.keys(ACCENT)) {
  const pagesVues = Object.keys(FICHIER_DE_PAGE).filter((p) => !accentIllisible(accent, p));
  for (const p of Object.keys(FICHIER_DE_PAGE)) if (!pagesVues.includes(p)) console.log(`  (accent « ${accent} » sur ${p} : refusé par R31, non posé)`);
  tour(`accent-${accent}`, () => {
    for (const p of pagesVues) { const f = FICHIER_DE_PAGE[p]; const a = lireJ(f); a.accent = accent; ecrireJ(f, a); }
    return Object.keys(BLOCS);
  }, {
    classes: (page) => (pagesVues.includes(page) ? Object.entries(BLOCS).filter(([, d]) => d.pages.includes(page) && !d.sansAccent && FICHIER_DE_PAGE[page]).map(([n]) => [n, ACCENT[accent].titre]) : []),
  });
}

/* 3. Les masques : chaque bloc masquable (seulement ici pour un partagé), un élément de chaque liste masquable. */
tour("masques", () => {
  const touches = new Set();
  for (const [nom, d] of Object.entries(BLOCS)) {
    for (const page of d.pages) {
      if (d.premier?.includes(page) || d.ancres?.[page] || d.verrou) continue; // R50 ; R56 vu par champ.mjs (un lien y mène) ; R3
      imagesSous(d.chemin ? lireJ(d.fichier)[d.chemin.slice(1)] : lireJ(d.fichier), anciennes);
      if (d.partage) {
        const f = FICHIER_DE_PAGE[page];
        const a = lireJ(f);
        a.ici = { ...(a.ici ?? {}), [nom]: { masque: true } };
        ecrireJ(f, a);
      } else {
        const a = lireJ(d.fichier);
        a[d.chemin.slice(1)].masque = true;
        ecrireJ(d.fichier, a);
      }
      touches.add(nom);
    }
    for (const [cle, dl] of Object.entries(d.listes ?? {})) {
      if (!dl.masque) continue;
      const a = lireJ(d.fichier);
      const objet = d.chemin ? a[d.chemin.slice(1)] : a;
      const rel = d.chemin ? cle.split(".").slice(1).join(".") : cle;
      const [premiere] = listesDe(objet, rel);
      if (premiere?.liste.length > 1) { imagesSous(premiere.liste[0], anciennes); premiere.liste[0].masque = true; ecrireJ(d.fichier, a); touches.add(nom); }
    }
  }
  return [...touches];
}, { carte: true });

anciennes.clear();
/* 4. Une copie et un ordre. */
tour("copie-ordre", () => {
  const g = lireJ("site/partages/gamme.json");
  g.cartes.splice(1, 0, { ...structuredClone(g.cartes[0]), id: `${g.cartes[0].id}-2`, copieDe: g.cartes[0].id });
  ecrireJ("site/partages/gamme.json", g);
  const a = lireJ("site/pages/accueil.json");
  a.univers.cartes.reverse();
  ecrireJ("site/pages/accueil.json", a);
  return ["gamme", "univers"];
}, { carte: true });

/* 5. Lot F1b : une copie et un ordre sur chaque autre page ; une copie d'espèce garde la couleur de l'original. */
const copier = (liste, i = 0) => liste.splice(i + 1, 0, { ...structuredClone(liste[i]), id: `${liste[i].id}-2`, copieDe: liste[i].id });
// L'espèce copiée n'est pas lilas (le fond par défaut d'une espèce inconnue) : une copie qui perdrait sa couleur se verrait.
const fondEspece = (dossier) => (readFileSync(join(dossier, "agriculteurs/index.html"), "utf8").match(/p-6 grow bg-jaune text-brun/g) ?? []).length;
tour("copie-ordre-f1b", () => {
  const ag = lireJ("site/pages/agriculteurs.json");
  copier(ag.especes.elements, ag.especes.elements.findIndex((e) => e.id === "eryngii"));
  ag.etapes.elements.reverse();
  ecrireJ("site/pages/agriculteurs.json", ag);
  const pa = lireJ("site/pages/particuliers.json");
  copier(pa.culture.conseils);
  pa.offre.cartes.reverse();
  ecrireJ("site/pages/particuliers.json", pa);
  const pr = lireJ("site/pages/pros.json");
  copier(pr.conseils.elements);
  pr.avantages.elements.reverse();
  ecrireJ("site/pages/pros.json", pr);
  const my = lireJ("site/pages/myconautes.json");
  copier(my.valeurs.elements);
  my.aventure.paragraphes.reverse();
  ecrireJ("site/pages/myconautes.json", my);
  return ["agriculteurs-especes", "agriculteurs-etapes", "particuliers-culture", "particuliers-offre", "pros-conseils",
    "pros-avantages", "myconautes-valeurs", "myconautes-aventure"];
}, { carte: true });
if (fondEspece(join(TMP, "copie-ordre-f1b")) !== fondEspece(BASE) + 1) fautes.push("copie-ordre-f1b : la copie d'espèce n'a pas la couleur de l'original");

remettre();
if (!garder) rmSync(TMP, { recursive: true, force: true });
console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (fautes.length) {
  console.log(`ROUGE (${fautes.length})\n${fautes.map((f) => `  • ${f}`).join("\n")}`);
  process.exit(1);
}
console.log("VERT : chaque réglage est lu, et ne change que son bloc.");
