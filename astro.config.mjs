// @ts-check
import { fileURLToPath } from "node:url";
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import sitemap from "@astrojs/sitemap";
import contenu from "./src/contenu/integration.ts";
import { DEVIS_ACTIF } from "./src/config/devis.ts";

// https://astro.build/config
export default defineConfig({
  site: "https://lesmyconautes.fr",
  // Aperçu de l'éditeur (projet 08, pas 2) : servi sous /site/apercu/. Absent = racine, construction publique inchangée.
  base: process.env.APERCU_BASE ?? "/",
  vite: {
    plugins: [tailwindcss()],
    // Calculateur de devis (src/config/devis.ts) : éteint, le composant n'entre même pas dans la construction
    // (aucun script, aucun fichier en plus) ; les pages restent celles d'avant, à l'octet.
    resolve: {
      alias: {
        "@devis-substrat": fileURLToPath(
          new URL(DEVIS_ACTIF ? "./src/components/DevisSubstrat.astro" : "./src/components/DevisEteint.astro", import.meta.url),
        ),
      },
    },
  },
  integrations: [
    contenu(),
    sitemap({
      changefreq: "weekly",
      priority: 0.7,
      lastmod: new Date(),
    }),
  ],
});
