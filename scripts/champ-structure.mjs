/**
 * Pas 6 : les gestes de forme et de structure, vérifiés pour l'atelier (brief 17 § 4.6 à § 4.9). Appelé par champ.mjs.
 *
 *   regler    sur : /<bloc>/forme/<groupe>/<nom>, /forme/… (partagé, partout), /ici/<bloc>/forme/… (partagé, ici),
 *                   /<bloc>/masque, /ici/<bloc>/masque, /<liste>/@<id>/masque, /accent
 *             avant → apres : la valeur d'aujourd'hui (null : absente) → un cran, true (masque), une paire (accent), null
 *   origine   sur : le chemin d'une forme (/univers/forme, /forme, /ici/gamme/forme) ou /accent ; avant : l'objet ; apres : null
 *   deplacer  sur : le chemin d'une liste ; avant : les id dans l'ordre ; apres : les mêmes id, autre ordre
 *   ajouter   sur : le chemin d'une liste ; copieDe : l'id à copier ; avant : les id ; l'id neuf est tiré ici (R93)
 *
 * Rend { etat: "ok", apres, structure: true, resume, confirmer?, pages, … } | { etat: "refuse", regle, raison } |
 * { etat: "introuvable" } (la valeur a changé sous le geste : l'atelier en fait un conflit).
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export async function gesteStructure(geste, arbre, { racine, idsVus = [] }) {
  const { FICHIERS, enFrancais } = await import(join(racine, "src/contenu/schema.ts"));
  const { FICHES } = await import(join(racine, "src/contenu/edition.ts"));
  const { BLOCS, FICHIER_DE_PAGE, reglagesSur } = await import(join(racine, "src/contenu/blocs.ts"));
  const F = await import(join(racine, "src/contenu/formes.ts"));
  const { fautesDeForme, ancresDansLeCode, lireChemin } = await import(join(racine, "src/contenu/regles-forme.ts"));

  const refuser = (regle, raison) => ({ etat: "refuse", regle, raison });
  const { fichier, sur } = geste;
  if (typeof fichier !== "string" || !Object.hasOwn(FICHIERS, fichier) || fichier.split("/").includes("..")) {
    return refuser("fichier", "Ce fichier n'est pas un fichier de contenu du site");
  }
  const fiche = Object.values(FICHES).find((f) => f.fichier === fichier);
  if (!fiche) return refuser("R1", "Ce fichier ne se change pas dans l'éditeur");
  const segs = decouper(sur);
  if (!segs) return refuser("R1", "Ce réglage n'existe pas");
  const pageDuFichier = Object.entries(FICHIER_DE_PAGE).find(([, f]) => f === fichier)?.[0] ?? null;

  /* ── Le bloc visé ── */
  let nom = null, page = null, base = "";
  if (segs[0]?.cle === "ici") {
    nom = segs[1]?.cle;
    if (!pageDuFichier || !BLOCS[nom]?.partage || !BLOCS[nom].pages.includes(pageDuFichier)) return refuser("R54", "Ce bloc n'est pas sur cette page");
    page = pageDuFichier;
    base = `/ici/${nom}`;
  } else if (!(segs.length === 1 && segs[0].cle === "accent")) {
    for (const [n, d] of Object.entries(BLOCS)) {
      if (d.fichier !== fichier) continue;
      if (d.chemin === "" || sur === d.chemin || sur.startsWith(`${d.chemin}/`)) { nom = n; base = d.chemin; break; }
    }
    if (!nom) return refuser("R1", "Ce bloc ne se règle pas dans l'éditeur");
    page = BLOCS[nom].partage ? null : BLOCS[nom].pages[0];
  }
  const d = nom ? BLOCS[nom] : null;
  const pages = d ? (page ? [page] : d.pages) : [pageDuFichier];
  const nomFiche = (n) => {
    const f = Object.values(FICHES).find((x) => x.fichier === BLOCS[n].fichier);
    return f?.blocs?.[n] ?? f?.nom ?? n;
  };
  const nomBloc = d ? nomFiche(nom) + (segs[0]?.cle === "ici" ? " (sur cette page)" : "") : fiche.nom;
  const relatif = sur.slice(base.length); // « /forme/titre/taille », « /masque », « /cartes/@x/masque »…
  const actuelDe = (r, v) => {
    if (v !== null && v !== undefined) return F.NOMS_DES_CRANS[r][v] ?? v;
    const a = pages.map((p) => reglagesSur(nom, p)[r]?.actuel).find(Boolean);
    return a ? F.NOMS_DES_CRANS[r][a] : "d'origine";
  };

  /* ── Le geste, sur une copie de l'arbre ── */
  let apres, resume, confirmer, idNouveau = null, suite = null, images = [];
  const signalements = [];
  const valeur = lire(arbre, segs);
  const g = geste.geste;

  if (g === "regler") {
    if (!(geste.apres === null || typeof geste.apres === "string" || geste.apres === true)) return refuser("R29", "Ce réglage se choisit dans la liste");
    if (!egal(valeur ?? null, geste.avant ?? null)) return { etat: "introuvable" };
    apres = geste.apres;
    const m = /^\/forme\/([a-zA-Z]+)\/([a-zA-Z]+)$/.exec(relatif);
    if (sur === "/accent") {
      if (!pageDuFichier) return refuser("R30", "L'accent se règle sur une page");
      if (apres !== null && !Object.hasOwn(F.ACCENT, apres)) return refuser("R29", "Cet accent n'est pas dans la liste");
      confirmer = "Toute la page change.";
      const n = (v) => (v ? F.NOMS_ACCENT[v] : "celui d'aujourd'hui");
      resume = `Accent de la page : ${n(valeur)} → ${n(apres)}`;
    } else if (m) {
      const r = `${m[1]}.${m[2]}`;
      if (!Object.hasOwn(F.LISTE_DU_REGLAGE, r)) return refuser("R29", "Ce réglage n'existe pas");
      if (!pages.some((p) => reglagesSur(nom, p)[r])) return refuser("R29", "Ce bloc n'offre pas ce réglage");
      if (apres !== null && (typeof apres !== "string" || !Object.hasOwn(F.LISTE_DU_REGLAGE[r], apres))) return refuser("R29", "Ce réglage se choisit dans la liste");
      const nomCouleur = (v) => (v === null || v === undefined ? F.NOM_SANS_COULEUR : F.NOMS_DES_CRANS[r][v]);
      resume = r === "titre.couleur"
        ? `${F.NOM_DU_REGLAGE[r]} du bloc « ${nomBloc} » : ${nomCouleur(valeur)} → ${nomCouleur(apres)}`
        : `${F.NOM_DU_REGLAGE[r]} du bloc « ${nomBloc} » : ${actuelDe(r, valeur)} → ${actuelDe(r, apres)}`;
    } else if (relatif === "/masque") {
      if (apres !== null && apres !== true) return refuser("R51", "Un bloc est masqué ou montré");
      if (d.partage && segs[0]?.cle !== "ici") return refuser("R54", "Un bloc commun se masque page par page : choisis « seulement ici »");
      if (apres === true && pages.some((p) => d.premier?.includes(p))) return refuser("R50", "Le premier bloc de la page porte son titre : il ne se masque pas");
      if (apres === true && d.formulaire) confirmer = "Les visiteurs ne pourront plus écrire depuis cette page";
      // Les images du bloc : si plus rien ne les affiche, leurs fichiers d'Astro disparaissent (le périmètre les admet).
      images = imagesSous(segs[0]?.cle === "ici" ? disqueDe(racine, d.fichier) : lire(arbre, segs.slice(0, -1)));
      resume = `Bloc « ${nomBloc} » ${apres ? "masqué" : "montré"}`;
    } else {
      const mm = /^(.*)\/@([a-z0-9-]+)\/masque$/.exec(relatif);
      if (!mm) return refuser("R1", "Ce réglage n'existe pas");
      const cleListe = cleFiche(decouper(sur.replace(/\/@[a-z0-9-]+\/masque$/, "")));
      const dl = d.listes?.[cleListe];
      if (!dl?.masque) return refuser("R51", "Les éléments de cette liste ne se masquent pas");
      if (apres !== null && apres !== true) return refuser("R51", "Un élément est masqué ou montré");
      const el = lire(arbre, segs.slice(0, -1));
      if (!el) return { etat: "introuvable" };
      images = imagesSous(el);
      resume = `${capitale(dl.element)} « ${court(el[dl.champ])} » du bloc « ${nomBloc} » ${accord(dl, apres ? "masqué" : "montré")}`;
    }
    suite = poser(arbre, segs, apres);
  } else if (g === "origine") {
    if (!(sur === "/accent" || relatif === "/forme")) return refuser("R32", "La forme d'origine se reprend sur un bloc");
    if (geste.apres !== null) return refuser("R32", "La forme d'origine retire la forme du bloc");
    if (valeur === undefined) return { etat: "introuvable" };
    if (!egal(valeur, geste.avant)) return { etat: "introuvable" };
    apres = null;
    resume = sur === "/accent" ? "Accent de la page : celui d'aujourd'hui" : `Bloc « ${nomBloc} » : forme d'origine`;
    suite = poser(arbre, segs, null);
  } else {
    // deplacer, ajouter : une liste déclarée du bloc.
    const cleListe = cleFiche(segs);
    const dl = d?.listes?.[cleListe];
    if (!dl) return refuser("R1", "Cette liste ne se change pas dans l'éditeur");
    if (!Array.isArray(valeur)) return { etat: "introuvable" };
    const ids = valeur.map((x) => x?.id);
    if (!Array.isArray(geste.avant) || !egal(ids, geste.avant)) return { etat: "introuvable" };
    if (g === "deplacer") {
      const voulu = geste.apres;
      if (!Array.isArray(voulu) || voulu.length !== ids.length || [...voulu].sort().join(",") !== [...ids].sort().join(",")) {
        return refuser("ordre", "Le nouvel ordre doit garder les mêmes éléments");
      }
      apres = voulu;
      const parId = new Map(valeur.map((x) => [x.id, x]));
      suite = poser(arbre, segs, voulu.map((id) => parId.get(id)));
      resume = `Ordre des ${dl.libelle.toLowerCase()} du bloc « ${nomBloc} » changé`;
    } else {
      if (!dl.ajouter) return refuser("R52", `Les ${dl.libelle.toLowerCase()} de ce bloc ne se dupliquent pas`);
      if (d.formulaire) return refuser("R59", "Un bloc à formulaire ne se duplique pas");
      const origine = valeur.find((x) => x.id === geste.copieDe);
      if (!origine) return { etat: "introuvable" };
      const id = idNeuf(geste.copieDe, new Set([...ids, ...idsVus.filter((x) => typeof x === "string")]), racine, fichier);
      if (!id) return refuser("R93", "Plus d'identifiant libre pour cette copie");
      const copie = structuredClone(origine);
      copie.id = id;
      copie.copieDe = origine.copieDe ?? origine.id;
      delete copie.masque;
      const liste = [...valeur];
      liste.splice(liste.indexOf(origine) + 1, 0, copie);
      apres = liste.map((x) => x.id);
      suite = poser(arbre, segs, liste);
      resume = `${capitale(dl.element)} « ${court(origine[dl.champ])} » du bloc « ${nomBloc} » ${accord(dl, "dupliqué")}`;
      const visibles = liste.filter((x) => x.masque !== true).length;
      if (dl.grille && visibles % dl.grille !== 0) {
        signalements.push({ regle: "R58", message: `${visibles} ${dl.libelle.toLowerCase()} sur une grille de ${dl.grille} : la dernière ligne sera incomplète` });
      }
      idNouveau = id;
    }
  }

  /* ── Le schéma, puis les règles entre fichiers (fautes nouvelles seulement) ── */
  const r = FICHIERS[fichier].safeParse(suite, { error: enFrancais });
  if (!r.success) {
    const tropGrand = r.error.issues.find((i) => i.code === "too_big");
    if (g === "ajouter" && tropGrand) return refuser("R52", `Ce bloc a déjà le plus grand nombre de ${d.listes[cleFiche(segs)].libelle.toLowerCase()} permis (${tropGrand.maximum})`);
    return refuser("schema", [...new Set(r.error.issues.map((i) => i.message))].join(" ; "));
  }
  const fichiers = Object.keys(FICHIERS);
  const disque = (f) => {
    const p = join(racine, "contenu", f);
    return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
  };
  const ancres = ancresDuCode(racine, ancresDansLeCode);
  const avantFautes = new Set(fautesDeForme(fichiers, (f) => (f === fichier ? arbre : disque(f)), ancres));
  const nouvelles = fautesDeForme(fichiers, (f) => (f === fichier ? suite : disque(f)), ancres).filter((x) => !avantFautes.has(x));
  if (nouvelles.length) {
    const f0 = nouvelles[0];
    const regle = /\((R\d+)\)$/.exec(f0)?.[1] ?? "forme";
    if (regle === "R31") return refuser("R31", F.PAIRES_ILLISIBLES.find((p) => f0.includes(p.phrase))?.phrase ?? f0);
    if (regle === "R56") {
      const bouton = boutonVers(f0, fichiers, disque, lireChemin);
      return refuser("R56", bouton ? `Le bouton « ${bouton} » mène ici. Change-le d'abord.` : "Un lien mène ici. Change-le d'abord.");
    }
    if (regle === "R51") return refuser("R51", "Il reste au moins un élément visible : masque plutôt le bloc");
    return refuser(regle, f0.replace(/^.*?: /, ""));
  }

  return {
    etat: "ok",
    apres,
    ...(idNouveau ? { id: idNouveau } : {}),
    structure: true,
    corrections: [],
    signalements,
    cle: cleFiche(segs),
    bloc: fiche.type,
    nomBloc,
    blocCarte: nom,
    libelle: resume,
    resume,
    ...(confirmer ? { confirmer } : {}),
    // Les noms de base des images d'un bloc ou d'un élément masqué (« univers-chef ») : --anciennes du périmètre.
    imagesMasquees: apres === true ? images : [],
    // Montré de nouveau : ses images reviennent (leurs fichiers d'Astro réapparaissent : --images du périmètre).
    imagesMontrees: apres === null ? images : [],
    pages,
    visibleAvant: [],
    visibleApres: [],
  };
}

/* ── Les chemins (une clé peut porter des tirets après « ici » : /ici/envie-de-gouter/forme) ── */
const RE_CLE = /^[A-Za-z][A-Za-z0-9-]*$/;
const RE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
function decouper(sur) {
  if (typeof sur !== "string" || !sur.startsWith("/") || sur.length > 300) return null;
  const out = [];
  for (const m of sur.slice(1).split("/")) {
    if (m.startsWith("@")) {
      if (!RE_ID.test(m.slice(1)) || !out.length || out.at(-1).id !== undefined) return null;
      out.push({ id: m.slice(1) });
    } else if (RE_CLE.test(m)) out.push({ cle: m });
    else return null;
  }
  return out.length && out.at(-1).cle ? out : null;
}
const cleFiche = (segs) => segs.map((s) => s.cle ?? "[]").join(".").replace(/\.\[\]/g, "[]");
function lire(arbre, segs) {
  let v = arbre;
  for (const s of segs) {
    if (s.cle !== undefined) {
      if (!v || typeof v !== "object" || Array.isArray(v) || !Object.hasOwn(v, s.cle)) return undefined;
      v = v[s.cle];
    } else {
      if (!Array.isArray(v)) return undefined;
      v = v.find((x) => x && x.id === s.id);
    }
  }
  return v;
}
/** Pose une valeur (null : retire la clé, et les objets restés vides au-dessus d'elle). */
function poser(arbre, segs, valeur) {
  const copie = structuredClone(arbre);
  const pile = [];
  let v = copie;
  segs.forEach((s, i) => {
    const dernier = i === segs.length - 1;
    if (s.cle !== undefined) {
      if (dernier) {
        if (valeur === null) delete v[s.cle];
        else v[s.cle] = valeur;
      } else {
        if (!v[s.cle] || typeof v[s.cle] !== "object") v[s.cle] = {};
        pile.push([v, s.cle]);
        v = v[s.cle];
      }
    } else {
      pile.push([null, null]);
      v = v.find((x) => x.id === s.id);
    }
  });
  if (valeur === null) {
    for (let i = pile.length - 1; i >= 0; i--) {
      const [parent, cle] = pile[i];
      if (!parent) break;
      const o = parent[cle];
      if (o && typeof o === "object" && !Array.isArray(o) && !Object.keys(o).length) delete parent[cle];
      else break;
    }
  }
  return copie;
}
/** Les noms de base des images (fichier « photos/x.jpg » → « x ») sous une valeur. */
function imagesSous(v, out = new Set()) {
  if (typeof v === "string") {
    const m = /^(?:photos|icons)\/(?:[a-z0-9-]+\/)*([a-z0-9-]+)\.(?:jpg|png)$/.exec(v);
    if (m) out.add(m[1]);
  } else if (Array.isArray(v)) v.forEach((x) => imagesSous(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => imagesSous(x, out));
  return [...out];
}
const disqueDe = (racine, f) => JSON.parse(readFileSync(join(racine, "contenu", f), "utf8"));
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const FEMININS = new Set(["carte", "question", "rubrique", "étape"]);
const accord = (dl, mot) => (FEMININS.has(dl.element) ? `${mot}e` : mot);
const capitale = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const court = (t) => {
  const s = String(t ?? "").replace(/[*_\[\]]|\(\w+:[^)]*\)/g, "").replace(/\s+/g, " ").trim();
  return s.length > 40 ? `${s.slice(0, 39)}…` : s;
};

/** R93 : « <id>-2 », « <id>-3 »… jamais pris dans la liste, le brouillon, ni l'historique git du fichier. */
function idNeuf(origine, pris, racine, fichier) {
  let histoire = "";
  try {
    histoire = execFileSync("git", ["-C", racine, "log", "-p", "--format=", "--", `contenu/${fichier}`], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  } catch {}
  const vus = new Set([...histoire.matchAll(/"id": "([a-z0-9-]+)"/g)].map((m) => m[1]));
  for (let n = 2; n < 100; n++) {
    const id = `${origine}-${n}`;
    if (id.length > 40) return null;
    if (!pris.has(id) && !vus.has(id)) return id;
  }
  return null;
}

function ancresDuCode(racine, ancresDansLeCode) {
  const sources = [];
  for (const [dossier, pages] of [["src/pages", true], ["src/components", false]]) {
    const d = join(racine, dossier);
    for (const n of readdirSync(d)) {
      if (!n.endsWith(".astro")) continue;
      const page = pages ? (n === "index.astro" ? "/" : `/${n.replace(/\.astro$/, "")}`) : null;
      sources.push({ nom: `${dossier}/${n}`, texte: readFileSync(join(d, n), "utf8"), page });
    }
  }
  return ancresDansLeCode(sources);
}

/** Le texte du bouton (ou du lien) qui vise l'ancre d'une faute R56, pour la phrase. */
function boutonVers(faute, fichiers, disque, lireChemin) {
  const m = /mène \(([^,()]+), #([a-z0-9-]+)\) \(R56\)$/.exec(faute);
  if (!m) return null;
  const [, fichier, ancre] = m;
  if (!fichier.startsWith("site/")) return null;
  const arbre = disque(fichier);
  let trouve = null;
  const marcher = (v) => {
    if (trouve || !v || typeof v !== "object") return;
    if (Array.isArray(v)) return v.forEach(marcher);
    if (v.lien && v.lien.ancre === ancre && typeof v.texte === "string") trouve = v.texte;
    Object.values(v).forEach(marcher);
  };
  marcher(arbre);
  void lireChemin;
  return trouve ? court(trouve) : null;
}
