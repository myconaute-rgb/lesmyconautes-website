#!/usr/bin/env node
/**
 * L'essai de scripts/image.mjs (projet 08, pas 5 ; brief rendu/16 § 4.5 et § 7). Deux parties :
 *
 * 1. « Égale le script » : rejoue les fichiers des vagues v5 et v6 d'Aline (docs/da/) et compare au fichier que
 *    prep_assets_v5.py / v6.py avait produit dans src/assets : mêmes dimensions, écart moyen sous 1 % (Pillow et
 *    sharp ne rééchantillonnent pas à l'identique) ; pour un picto, le canal alpha.
 * 2. Les refus et les signalements : SVG renommé, GIF, faux PNG, image trop petite, picto opaque, détouré sur un
 *    autre aplat, métadonnées (un JPEG portant un GPS et un auteur ressort sans EXIF, XMP, IPTC ni ICC).
 *
 *   node scripts/image-essai.mjs        sortie : une ligne par essai, puis VERT ou ROUGE (code 0 ou 1)
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { traiter } from "./image.mjs";

const V5 = "docs/da/v5-2026-07-29", V6 = "docs/da/v6-2026-09-09", A = "src/assets";
const tmp = mkdtempSync(join(tmpdir(), "image-essai-"));
let rouge = 0;
const noter = (ok, nom, vu = "") => {
  if (!ok) rouge++;
  console.log(`${ok ? "✓" : "✗"} ${nom}${vu ? ` — ${vu}` : ""}`);
};

/** Écart moyen, en % de 255, entre deux images de même taille (canaux RGB, ou alpha). */
async function ecartMoyen(a, b, alpha = false) {
  const lire = (f) => (alpha ? sharp(f).ensureAlpha().extractChannel("alpha") : sharp(f).removeAlpha()).raw().toBuffer({ resolveWithObject: true });
  const [x, y] = await Promise.all([lire(a), lire(b)]);
  if (x.info.width !== y.info.width || x.info.height !== y.info.height) return { taille: `${x.info.width}x${x.info.height} / ${y.info.width}x${y.info.height}` };
  let s = 0;
  for (let i = 0; i < x.data.length; i++) s += Math.abs(x.data[i] - y.data[i]);
  return { pct: (100 * s) / x.data.length / 255 };
}

const VAGUES = [
  [`${V5}/Les Myconautes picto champignon.png`, "picto", "icons/culture/substrat.png"],
  [`${V5}/Les Myconautes picto humidite.png`, "picto", "icons/culture/humidite.png"],
  [`${V5}/Les Myconautes picto air.png`, "picto", "icons/culture/air-frais.png"],
  [`${V5}/Les Myconautes picto tempo.png`, "picto", "icons/culture/patience.png"],
  [`${V5}/Les Myconautes picto temperature.png`, "picto", "icons/aline/temperature.png"],
  [`${V5}/Les Myconautes picto congelation.png`, "picto", "icons/aline/congelation.png"],
  [`${V5}/Les Myconautes WEB cagette.png`, "detoure-large", "photos/cagette-eryngii.jpg"],
  [`${V5}/Les Myconautes WEB substrat eryngii FV.png`, "detoure-large", "photos/substrat-eryngii-fructification.jpg"],
  [`${V5}/Les Myconautes WEB barquette eryngii.png`, "detoure-carre", "photos/barquette-eryngii.jpg"],
  [`${V5}/Les Myconautes WEB bocal pickles eryngii.png`, "detoure-carre", "photos/bocal-pickles-eryngii.jpg"],
  [`${V5}/Les Myconautes WEB sac substrat eryngii.png`, "detoure-carre", "photos/sac-substrat-eryngii.jpg"],
  [`${V6}/Les Myconautes WEB substrat charriots.jpg`, "demi-page", "photos/incubation-charriots.jpg"],
  [`${V6}/Les Myconautes WEB substrat culture Florestan GRANGE.jpg`, "demi-page", "photos/culture-florestan.jpg"],
];

console.log("── 1. Égale le script des vagues v5 et v6");
const mesures = [];
for (const [src, cadre, attendu] of VAGUES) {
  const r = await traiter({ entree: src, sortie: tmp, cadre, nom: "essai" });
  if (r.etat !== "ok") { noter(false, attendu, JSON.stringify(r)); continue; }
  const e = await ecartMoyen(join(tmp, r.fichier), join(A, attendu), cadre === "picto");
  mesures.push({ attendu, sorte: cadre, nettete: r.nettete });
  noter(e.pct !== undefined && e.pct < 1, attendu, e.taille ?? `${r.largeur}×${r.hauteur}, écart ${e.pct.toFixed(2)} %, netteté ${r.nettete}, ${r.signalements.map((s) => s.regle).join(" ") || "aucun signalement"}`);
}

console.log("── 2. Refus, signalements, métadonnées");
const ecrire = (nom, octets) => { const f = join(tmp, nom); writeFileSync(f, octets); return f; };
const essai = async (nom, args, attente) => {
  const r = await traiter({ sortie: tmp, nom: "essai", ...args });
  noter(attente(r), nom, r.etat === "refuse" ? `${r.regle} « ${r.raison} »` : r.signalements.map((s) => `${s.regle} « ${s.message} »`).join(" ; ") || r.fichier);
  return r;
};
await essai("SVG renommé en .jpg : refusé (R34)", { entree: ecrire("faux.jpg", '<svg xmlns="http://www.w3.org/2000/svg"/>'), cadre: "carre" }, (r) => r.regle === "R34");
await essai("GIF : refusé (R34, R35)", { entree: ecrire("a.gif", await sharp({ create: { width: 900, height: 900, channels: 3, background: "#fff" } }).gif().toBuffer()), cadre: "carre" }, (r) => r.regle === "R34");
await essai("en-tête PNG, contenu illisible : refusé", { entree: ecrire("casse.png", Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 7)])), cadre: "carre" }, (r) => r.etat === "refuse");
const photo = (w, h) => sharp({ create: { width: w, height: h, channels: 3, background: "#7a5c3e" } }).composite([{ input: { create: { width: Math.round(w / 3), height: Math.round(h / 3), channels: 3, background: "#e8d9b0" } }, left: Math.round(w / 3), top: Math.round(h / 3) }]).jpeg().toBuffer();
await essai("carré de 300 px : refusé (R39, sous 400)", { entree: ecrire("p300.jpg", await photo(300, 300)), cadre: "carre" }, (r) => r.regle === "R39");
await essai("carré de 600 px : signalé (R39, entre 400 et 800)", { entree: ecrire("p600.jpg", await photo(600, 600)), cadre: "carre" }, (r) => r.etat === "ok" && r.signalements.some((s) => s.regle === "R39"));
await essai("photo de 4 000 px : réduite à 1 200 (R38)", { entree: ecrire("p4000.jpg", await photo(4000, 3000)), cadre: "carre", point: { x: 0.9, y: 0.5 } }, (r) => r.etat === "ok" && r.largeur === 1200 && r.hauteur === 1200);
await essai("picto opaque : refusé (R43)", { entree: ecrire("opaque.png", await sharp({ create: { width: 800, height: 800, channels: 3, background: "#000" } }).png().toBuffer()), cadre: "picto" }, (r) => r.regle === "R43");
// Un PNG opaque qui porte un canal alpha (export courant) : opaque pour R41 et R43 (stats() lit l'entrée, pas un canal extrait).
const opaqueAlpha = (fond) => sharp({ create: { width: 1600, height: 1000, channels: 4, background: fond } })
  .composite([{ input: { create: { width: 800, height: 500, channels: 4, background: "#7a5c3e" } }, left: 400, top: 250 }]).png().toBuffer();
await essai("détouré en PNG opaque avec canal alpha, sur la crème : accepté, sans signalement d'aplat", { entree: ecrire("creme-alpha.png", await opaqueAlpha("#fffaf1")), cadre: "detoure-large" },
  (r) => r.etat === "ok" && !r.signalements.some((s) => s.regle === "R42"));
await essai("picto en PNG opaque avec canal alpha : refusé (R43)", { entree: ecrire("opaque-alpha.png", await opaqueAlpha("#000000")), cadre: "picto" }, (r) => r.regle === "R43");
await essai("détouré sur un fond blanc : signalé avec les deux couleurs (R42)", {
  // sharp applique le collage en fin de chaîne : on aplatit dans un second passage (sinon il reste un alpha partiel).
  entree: ecrire("blanc.png", await sharp(await sharp({ create: { width: 1600, height: 1600, channels: 3, background: "#ffffff" } }).composite([{ input: { create: { width: 800, height: 800, channels: 3, background: "#7a5c3e" } }, left: 400, top: 400 }]).png().toBuffer()).flatten({ background: "#ffffff" }).png().toBuffer()),
  cadre: "detoure-carre",
}, (r) => r.etat === "ok" && r.signalements.some((s) => s.regle === "R42" && s.message.includes("#ffffff") && s.message.includes("#fffaf1")));
await essai("détouré crème posé sur l'emplacement anis : signalé avec les deux couleurs (R42, aplat de la fiche)", {
  entree: ecrire("creme.png", await sharp(await sharp({ create: { width: 1600, height: 1600, channels: 3, background: "#fffaf1" } }).composite([{ input: { create: { width: 800, height: 800, channels: 3, background: "#7a5c3e" } }, left: 400, top: 400 }]).png().toBuffer()).flatten({ background: "#fffaf1" }).png().toBuffer()),
  cadre: "detoure-carre", aplat: "#87b800",
}, (r) => r.etat === "ok" && r.signalements.some((s) => s.regle === "R42" && s.message.includes("#fffaf1") && s.message.includes("anis #87b800")));
const bavard = await sharp(await photo(1600, 1600))
  .withExif({ IFD0: { Artist: "Prenom Nom", Copyright: "Prenom Nom" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "45/1 31/1 0/1" } })
  .withIccProfile("p3").jpeg().toBuffer();
const avant = await sharp(bavard).metadata();
const r = await essai("JPEG avec auteur, GPS et profil couleur : accepté", { entree: ecrire("bavard.jpg", bavard), cadre: "carre" }, (x) => x.etat === "ok");
const sortie = readFileSync(join(tmp, r.fichier));
const apres = await sharp(sortie).metadata();
const texte = sortie.toString("latin1");
noter(Boolean(avant.exif) && !apres.exif && !apres.xmp && !apres.iptc && !apres.icc && !texte.includes("Prenom") && !texte.includes("Exif\0") && !texte.includes("ICC_PROFILE"),
  "… et ressort sans EXIF, XMP, IPTC ni ICC (octets lus)", `avant : exif ${Boolean(avant.exif)}, icc ${Boolean(avant.icc)} ; après : rien`);
noter(!r.fichier.includes("bavard") && /^photos\/essai-[0-9a-f]{8}\.jpg$/.test(r.fichier), "le nom vient du champ et de l'empreinte, jamais du fichier déposé (R47)", r.fichier);

const parSorte = {};
for (const x of mesures) (parSorte[x.sorte.split("-")[0]] ??= []).push(x.nettete);
console.log("netteté la plus faible, par sorte :", JSON.stringify(Object.fromEntries(Object.entries(parSorte).map(([k, v]) => [k, Math.min(...v)]))));
rmSync(tmp, { recursive: true, force: true });
console.log(rouge ? `\nROUGE (${rouge})` : "\nVERT");
process.exit(rouge ? 1 : 0);
