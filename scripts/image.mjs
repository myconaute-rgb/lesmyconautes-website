#!/usr/bin/env node
/**
 * Le traitement d'une image déposée dans l'éditeur du site (projet 08, pas 5 ; brief rendu/16 § 4.3 à 4.5).
 * Lancé par l'atelier (dépôt ops, atelier_site), depuis le main qu'il vient de lire, comme champ.mjs : il ne fait
 * qu'écrire l'image traitée là où on lui dit. Il remplace docs/da/tools/prep_assets_v5.py et v6.py (même résultat).
 *
 *   node scripts/image.mjs --entree <fichier> --sortie <dossier> --cadre <nom> --nom <id du champ>
 *        [--point 0.5,0.5] [--format <largeur/hauteur>]
 *
 * Sortie : une ligne JSON sur stdout.
 *   { etat: "ok", fichier: "photos/univers-chef-3fa9c21b.jpg", largeur, hauteur, poids, nettete, signalements: [] }
 *   { etat: "refuse", regle: "R34", raison: "Je ne sais pas lire ce format. Exporte en JPEG ou en PNG." }
 * Code : 0 (ok ou refus), 2 (usage).
 *
 * JPEG qualité 92, sans sous-échantillonnage, comme prep_assets_v5.py et v6.py (R38 disait 90 : on égale le script).
 * Toujours : lecture des premiers octets avant tout décodage (R34, R35) ; 25 Mo, 12 000 px, 50 Mpx au plus (R36) ;
 * décodé puis réécrit par sharp, orientation appliquée, sRGB, AUCUNE métadonnée (R37 : jamais withMetadata) ; nom
 * fabriqué par le système (R47), jamais celui du fichier déposé ; on n'écrase jamais un fichier existant.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, openSync, readSync, closeSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { CADRES, NETTETE_SIGNALE } from "../src/contenu/cadres.ts";

const MAX_OCTETS = 25 * 1024 * 1024;
const MAX_COTE = 12_000;
const MAX_PIXELS = 50_000_000;
sharp.cache(false);

/* ── Les arguments ───────────────────────────────────────────────── */
export function lireArguments(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i]?.replace(/^--/, "");
    if (!["entree", "sortie", "cadre", "nom", "point", "format", "aplat"].includes(k)) return { erreur: `argument inconnu : ${argv[i]}` };
    o[k] = argv[i + 1];
  }
  if (!o.entree || !o.sortie || !o.cadre || !o.nom) return { erreur: "il faut --entree, --sortie, --cadre et --nom" };
  if (!(o.cadre in CADRES)) return { erreur: `cadre inconnu : ${o.cadre}` };
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(o.nom) || o.nom.length > 40) return { erreur: "--nom : minuscules, chiffres, tirets" };
  const [x, y] = (o.point ?? "0.5,0.5").split(",").map(Number);
  if (![x, y].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)) return { erreur: "--point x,y entre 0 et 1" };
  const format = o.format === undefined ? null : Number(o.format);
  if (format !== null && !(format > 0.1 && format < 10)) return { erreur: "--format : largeur / hauteur, entre 0,1 et 10" };
  // I5 : l'aplat de l'emplacement (lu dans la fiche par l'atelier) ; sans lui, le plus proche des aplats du cadre.
  if (o.aplat !== undefined && !(CADRES[o.cadre].aplats ?? []).includes(o.aplat)) return { erreur: "--aplat : un aplat du cadre (#fffaf1, #87b800)" };
  return { ...o, point: { x, y }, format, aplat: o.aplat ?? null };
}

/* ── R34, R35 : le type, lu dans les premiers octets ─────────────── */
export function typeDe(octets) {
  if (octets.length >= 3 && octets[0] === 0xff && octets[1] === 0xd8 && octets[2] === 0xff) return "jpeg";
  if (octets.length >= 8 && octets.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  return null;
}

const refus = (regle, raison) => ({ etat: "refuse", regle, raison });
const hexa = ([r, g, b]) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const ecart = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** La fenêtre de recadrage la plus grande au format voulu, centrée sur le point, poussée dans l'image (R40). */
export function fenetre(l, h, format, point) {
  let w = l, hh = Math.round(l / format);
  if (hh > h) { hh = h; w = Math.round(h * format); }
  const left = Math.min(Math.max(0, Math.round(point.x * l - w / 2)), l - w);
  const top = Math.min(Math.max(0, Math.round(point.y * h - hh / 2)), h - hh);
  return { left, top, width: w, height: hh };
}

/** Le rognage de l'aplat d'un détouré (prep_assets_v5.trim_flat) : couleur du coin (3, 3), tolérance 6, marge 2 %. */
async function boiteSansAplat(img, l, h) {
  const { data, info } = await img.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const c = info.channels, at = (x, y) => (y * l + x) * c;
  const fond = [data[at(3, 3)], data[at(3, 3) + 1], data[at(3, 3) + 2]];
  let x0 = l, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const k = at(x, y);
    if (Math.abs(data[k] - fond[0]) + Math.abs(data[k + 1] - fond[1]) + Math.abs(data[k + 2] - fond[2]) > 6) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return { fond, boite: { left: 0, top: 0, width: l, height: h } };
  // PIL : getbbox() rend (x0, y0, x1 + 1, y1 + 1) ; marge = 2 % du plus grand côté de la boîte.
  const m = Math.round(0.02 * Math.max(x1 + 1 - x0, y1 + 1 - y0));
  const g = Math.max(0, x0 - m), t = Math.max(0, y0 - m), d = Math.min(l, x1 + 1 + m), b = Math.min(h, y1 + 1 + m);
  return { fond, boite: { left: g, top: t, width: d - g, height: b - t } };
}

/** La boîte du dessin d'un picto : alpha > 10 (prep_assets_v5.trim_alpha). */
async function boiteDuDessin(img, l, h) {
  const { data } = await img.clone().ensureAlpha().extractChannel("alpha").raw().toBuffer({ resolveWithObject: true });
  let x0 = l, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) if (data[y * l + x] > 10) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { left: x0, top: y0, width: x1 + 1 - x0, height: y1 + 1 - y0 };
}

/* ── Le traitement ───────────────────────────────────────────────── */
export async function traiter({ entree, sortie, cadre: nomCadre, nom, point = { x: 0.5, y: 0.5 }, format = null, aplat = null }) {
  const cadre = CADRES[nomCadre];
  const taille = statSync(entree).size;
  if (taille > MAX_OCTETS) return refus("R36", "Ton image pèse plus de 25 Mo. Exporte-la plus légère.");
  const fd = openSync(entree, "r");
  const tete = Buffer.alloc(16);
  readSync(fd, tete, 0, 16, 0);
  closeSync(fd);
  const type = typeDe(tete);
  if (!type) return refus("R34", "Je ne sais pas lire ce format. Exporte en JPEG ou en PNG.");

  let meta;
  try {
    meta = await sharp(entree, { limitInputPixels: MAX_PIXELS }).metadata();
  } catch {
    return refus("R34", "Je n'arrive pas à lire ce fichier. Exporte-le de nouveau en JPEG ou en PNG.");
  }
  if (meta.format !== type) return refus("R34", "Je ne sais pas lire ce format. Exporte en JPEG ou en PNG.");
  if ((meta.width ?? 0) > MAX_COTE || (meta.height ?? 0) > MAX_COTE) return refus("R36", "Ton image dépasse 12 000 px de côté. Réduis-la.");
  if ((meta.width ?? 0) * (meta.height ?? 0) > MAX_PIXELS) return refus("R36", "Ton image est trop grande pour être lue sans risque. Réduis-la.");

  const signalements = [];
  // Orientation appliquée (R37), puis tout le travail sur une image « droite ».
  const droite = await sharp(entree, { limitInputPixels: MAX_PIXELS }).rotate().toBuffer();
  let img = sharp(droite, { limitInputPixels: MAX_PIXELS });
  const m = await img.metadata();
  let l = m.width, h = m.height;
  // stats() lit l'image d'entrée, pas la chaîne (un extractChannel avant lui ne compte pas) : isOpaque dit si l'alpha
  // vaut 255 partout. Un PNG opaque qui porte un canal alpha n'est pas transparent (vu au banc du pas 5).
  const transparente = m.hasAlpha && !(await sharp(droite, { limitInputPixels: MAX_PIXELS }).stats()).isOpaque;

  let sortieType = "jpg";
  if (cadre.sorte === "picto") {
    if (type !== "png" || !transparente) return refus("R43", "Un picto doit être un PNG à fond transparent.");
    const b = await boiteDuDessin(img, l, h);
    if (!b) return refus("R43", "Ce picto est vide : rien n'est dessiné.");
    if (Math.max(b.width, b.height) < cadre.refuse) return refus("R39", `Ce picto est trop petit : il faut au moins ${cadre.refuse} px de dessin.`);
    // Blanc pur partout (R44) : seul le canal alpha compte.
    const alpha = await img.clone().ensureAlpha().extractChannel("alpha").extract(b).toBuffer();
    const blanc = await sharp({ create: { width: b.width, height: b.height, channels: 3, background: "#ffffff" } })
      .joinChannel(alpha).png().toBuffer();
    const cote = Math.round(Math.max(b.width, b.height) * 1.12);
    const carre = await sharp({ create: { width: cote, height: cote, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 0 } } })
      .composite([{ input: blanc, left: Math.floor((cote - b.width) / 2), top: Math.floor((cote - b.height) / 2) }]).png().toBuffer();
    img = sharp(carre).resize(cadre.largeur, cadre.largeur, { kernel: "lanczos3" });
    sortieType = "png";
  } else if (cadre.sorte === "detoure") {
    if (transparente) return refus("R41", "Un visuel détouré s'exporte sur l'aplat du cadre, pas sur un fond transparent.");
    const { fond, boite } = await boiteSansAplat(img, l, h);
    const proche = (aplat ? [aplat] : cadre.aplats).map((a) => [a, ecart(fond, rgb(a))]).sort((x, y) => x[1] - y[1])[0];
    if (proche[1] > 6) {
      signalements.push({ regle: "R42", message: `Ton fond est ${hexa(fond)}, le cadre est ${proche[0] === "#fffaf1" ? "crème" : "anis"} ${proche[0]} : on verra le raccord.` });
    }
    img = img.extract(boite);
    l = boite.width; h = boite.height;
    const r = Math.min(cadre.largeur / l, cadre.hauteur / h);
    if (Math.max(l, h) * Math.min(1, r) < cadre.refuse) return refus("R39", `Il est trop petit pour ce cadre : il faut au moins ${cadre.refuse} px de large.`);
    if (r < 1) img = img.resize(Math.round(l * r), Math.round(h * r), { kernel: "lanczos3" });
    else signalements.push(...petite(l, cadre));
  } else {
    const f = cadre.format ?? format ?? l / h;
    const w = fenetre(l, h, f, point);
    if (w.width < cadre.refuse) return refus("R39", `Elle est trop petite pour ce cadre : il faut au moins ${cadre.refuse} px de large.`);
    signalements.push(...petite(w.width, cadre));
    img = img.extract(w);
    if (w.width > cadre.largeur) {
      img = img.resize(cadre.largeur, Math.round(cadre.largeur / f), { kernel: "lanczos3" });
      signalements.push({ regle: "R38", message: `J'ai réduit ton image : ${m.width} → ${cadre.largeur} px de large.` });
    }
    if (type === "png") signalements.push({ regle: "R38", message: "Ta photo était en PNG : je l'ai passée en JPEG." });
  }

  // R37 : sRGB, aucune métadonnée (sharp n'en écrit aucune sans withMetadata / keepMetadata).
  const sortieImg = img.toColorspace("srgb");
  const octets = sortieType === "png"
    ? await sortieImg.png({ compressionLevel: 9 }).toBuffer()
    : await sortieImg.flatten({ background: "#ffffff" }).jpeg({ quality: 92, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
  const fin = await sharp(octets).metadata();
  const nettete = (await sharp(octets).stats()).sharpness;
  if (nettete < NETTETE_SIGNALE[cadre.sorte]) signalements.push({ regle: "flou", message: "Elle semble floue. Regarde-la en grand avant de publier." });
  if (octets.length > cadre.lourd) signalements.push({ regle: "poids", message: `Elle pèse ${Math.round(octets.length / 1024)} ko : c'est lourd, le site l'allège pour l'afficher.` });

  const empreinte = createHash("sha256").update(octets).digest("hex").slice(0, 8);
  const dossier = cadre.sorte === "picto" ? "icons" : "photos";
  const fichier = `${dossier}/${nom}-${empreinte}.${sortieType}`;
  const chemin = join(sortie, fichier);
  mkdirSync(join(sortie, dossier), { recursive: true });
  // R47 : jamais par-dessus un fichier existant. Même nom = même empreinte = même image : on la garde.
  if (!existsSync(chemin)) writeFileSync(chemin, octets, { flag: "wx" });
  return { etat: "ok", fichier, largeur: fin.width, hauteur: fin.height, poids: octets.length, nettete: Math.round(nettete * 100) / 100, signalements };
}

function petite(largeur, cadre) {
  return largeur < cadre.signale ? [{ regle: "R39", message: "Elle sera un peu floue sur un téléphone récent." }] : [];
}

/* ── Le programme ────────────────────────────────────────────────── */
if (import.meta.url === `file://${process.argv[1]}`) {
  const a = lireArguments(process.argv.slice(2));
  if (a.erreur) {
    console.error(a.erreur);
    process.exit(2);
  }
  const r = await traiter(a).catch((e) => refus("R34", `Je n'arrive pas à lire ce fichier. (${String(e.message).slice(0, 80)})`));
  process.stdout.write(JSON.stringify(r) + "\n");
}
