/**
 * Les images du contenu (projet 08, pas 5 ; brief rendu/16 § 4.2).
 *
 * Dans contenu/, une image est un nom de fichier relatif à src/assets/ (« photos/univers-chef.jpg »), jamais une
 * adresse de public/ (piège du cache de 30 jours, R47). Ce module le résout à la construction en l'image qu'Astro
 * optimise (AVIF, WebP), exactement comme un `import` écrit dans le composant.
 *
 * Un glob fait entrer dans dist chaque fichier qu'il voit, même paresseux (Vite en fait un morceau). Les fichiers de
 * src/assets que le site n'affichait pas au pas 5 en sont donc exclus, nommément : sans eux, dist reste celui
 * d'avant, à l'octet (le comparateur le prouve). On n'efface rien (R47) ; `npm run verifier` contrôle que cette liste
 * ne nomme que des fichiers présents et que rien ne les affiche. Une image remplacée par l'éditeur, elle, reste dans
 * le glob : son fichier reste dans dist, rien n'y disparaît.
 */
import type { ImageMetadata } from "astro";
import { FORME_FICHIER } from "./schema.ts";

const FICHIERS = import.meta.glob<{ default: ImageMetadata }>([
  "../assets/{photos,icons}/**/*.{jpg,png}",
  // Hors du site au 29/11/2026 (relevé du brief 16, § 5, trou 3). Un ménage à part, plus tard.
  "!../assets/photos/hero-cagette-eryngii.jpg",
  "!../assets/photos/substrat-pro-paysage.jpg",
  "!../assets/photos/contact-cagette.jpg",
  "!../assets/photos/incubation-allee.jpg",
  "!../assets/photos/eryngii-vrac.jpg",
  "!../assets/icons/etape-carton.png",
  "!../assets/icons/etape-recolte.png",
  "!../assets/icons/etape-commande.png",
  "!../assets/icons/aline/atmosphere.png",
  "!../assets/icons/aline/duree.png",
]);


/** L'image d'un nom de fichier du contenu. Lève une erreur claire si elle n'existe pas. */
export async function imageDe(fichier: string): Promise<ImageMetadata> {
  const charger = FICHIERS[`../assets/${fichier}`];
  if (!FORME_FICHIER.test(fichier) || !charger) throw new Error(`image absente de src/assets : « ${fichier} »`);
  return (await charger()).default;
}
