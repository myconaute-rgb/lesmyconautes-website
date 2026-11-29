/**
 * Les cadres d'image (projet 08, pas 5 ; brief rendu/16 § 4.3). Un cadre dit ce que l'atelier fabrique d'un fichier
 * déposé : la sorte (photo, détouré, picto), le format, la largeur produite (le double de la plus grande taille
 * affichée, R38) et les seuils de R39. L'atelier les lit par scripts/fiches.mjs ; scripts/image.mjs les applique.
 *
 * Seuils : les plus prudents de 05 § 5 et de SPECS_IMAGES.md (déjà donnés à Aline). Leur réglage avec Aline est dans
 * « À vérifier avec Aline » (fin du projet). « signale » et « refuse » portent sur le côté utile après recadrage.
 */

export type Cadre = {
  /** photo : recadrée au format autour du point d'intérêt ; detoure : montrée entière, aplat rogné ; picto : 512 carré blanc. */
  sorte: "photo" | "detoure" | "picto";
  /** Le nom pour Aline. */
  nom: string;
  /** Largeur / hauteur du fichier produit ; null = celle de l'image (détouré). */
  format: number | null;
  /** Largeur produite au plus (px). */
  largeur: number;
  /** Hauteur produite au plus (px) : la boîte d'un détouré. */
  hauteur?: number;
  /** Sous cette largeur utile : signalé (« un peu floue sur un téléphone récent »). */
  signale: number;
  /** Sous cette largeur utile : refusé. */
  refuse: number;
  /** Les aplats du site sur lesquels un détouré se raccorde (R41, R42). */
  aplats?: readonly string[];
  /** Poids signalé au-delà (octets) : le site en tire de toute façon AVIF et WebP. */
  lourd: number;
};

export const APLATS = { creme: "#fffaf1", anis: "#87b800" } as const;

export const CADRES = {
  bandeau: { sorte: "photo", nom: "Bandeau de haut de page", format: 2560 / 900, largeur: 2560, signale: 1920, refuse: 1280, lourd: 1_000_000 },
  "bandeau-accueil": { sorte: "photo", nom: "Bandeau de l'accueil", format: 1920 / 1080, largeur: 1920, signale: 1920, refuse: 1280, lourd: 1_000_000 },
  "demi-page": { sorte: "photo", nom: "Demi-page", format: null, largeur: 1600, signale: 1200, refuse: 800, lourd: 1_000_000 },
  carre: { sorte: "photo", nom: "Carré", format: 1, largeur: 1200, signale: 800, refuse: 400, lourd: 1_000_000 },
  espece: { sorte: "photo", nom: "Carte d'espèce", format: 5 / 4, largeur: 1200, signale: 800, refuse: 400, lourd: 1_000_000 },
  "detoure-large": { sorte: "detoure", nom: "Visuel détouré (large)", format: null, largeur: 1920, hauteur: 800, signale: 1200, refuse: 600,
    aplats: [APLATS.creme, APLATS.anis], lourd: 1_000_000 },
  "detoure-carre": { sorte: "detoure", nom: "Visuel détouré (carré)", format: null, largeur: 1200, hauteur: 1200, signale: 800, refuse: 400,
    aplats: [APLATS.creme, APLATS.anis], lourd: 1_000_000 },
  picto: { sorte: "picto", nom: "Picto", format: 1, largeur: 512, signale: 512, refuse: 256, lourd: 200_000 },
} as const satisfies Record<string, Cadre>;

export type NomCadre = keyof typeof CADRES;

/**
 * Le seuil de netteté (stats().sharpness de sharp, sur l'image produite) : sous lui, l'image est signalée floue, jamais
 * refusée. La moitié de la plus faible netteté mesurée sur les images du site de la même sorte (lot I1, 29/11/2026) :
 * photos 0,34 (envie-gouter.jpg), détourés 1,30 (barquette-eryngii.jpg), pictos 7,47 (humidite.png). Prudent : on
 * signale trop souvent plutôt que jamais. Une grande photo a une netteté par pixel plus faible qu'une petite.
 */
export const NETTETE_SIGNALE = { photo: 0.17, detoure: 0.65, picto: 3.7 } as const;
