# Carte — le contenu et sa migration (projet 08, éditeur du site)

Les règles R92 à R98 sont dans le `CLAUDE.md` racine. Ici : la méthode d'un lot et les repères.
Conception : dépôt `claude_code`, `projets/08_editeur_site/rendu/` (07 = migration, 03 = modèle de contenu).

## Un lot = une PR, prouvée sans effet visible
1. Construire `main` (« avant »), puis la branche (« après ») : deux dossiers `dist`.
2. `npm run comparer -- <avant> <après>` : 0 différence sur les 15 pages ; feuille de style : 0 règle
   modifiée ou perdue, des ajouts permis. Rouge : on corrige le composant, jamais le comparateur.
3. `npm run verifier` vert. Chaque composant migré entre dans `COMPOSANTS_MIGRES` (`scripts/verifier.mjs`).
4. Captures sur le serveur de secours : 15 pages en 1 440 et 390 px, mouvement réduit, 0 pixel d'écart.
5. Avant et après la fusion : `npm run photo-en-ligne -- https://lesmyconautes.fr <dist> <dossier>`, puis
   `npm run comparer` entre les deux photos (le script défait la protection des adresses mail de Cloudflare).

## Repères
- `texte.ts` est la seule fonction texte → HTML ; les classes des balises viennent du composant ; les blancs d'avant restent.
- `schema.ts` : `REGLES` sert au schéma et au rendu ; `FICHIERS` liste chaque fichier de `contenu/` (inconnu : arrêt).
- Une page pas encore migrée passe toujours ses différences en paramètres au bloc partagé déjà migré (K15).
- La migration ne corrige rien : fautes, doublons, code mort viennent après, à part. Texte écrit deux fois : repère sur le premier.
- Tailwind ne lit pas `contenu/` (`@source not`, `global.css`) : ne jamais retirer cette ligne. JSON : R97, vérifié.

## L'aperçu de l'éditeur (pas 2)
- `APERCU_BASE=/site/apercu/ npm run build` : même construction, plus les repères (`apercu.ts` : `repere`,
  `repereBloc`) et le script `apercu/edition.js`, posé en ligne. Sans la variable : rien, à l'octet.
- Un bloc migré porte `{...repereBloc(nom, fichier)}` ; chaque texte éditable `{...repere(chemin)}`, chemin par
  `id` (`/rubriques/@conservation/questions/@congeler/reponse`). Jamais d'élément ajouté : des attributs seuls.
- Preuve : `npm run comparer -- --apercu <public> <apercu>` = 0 différence (E1). Le script : jamais dans `public/`, `_astro/`.
- `ecriture.ts` : les règles d'un geste (R12, R14, R16 à R19, R23, R27), jouées par `scripts/champ.mjs`.

## Le script d'édition (pas 3)
- `apercu/edition.js` : survol, saisie sur place, coller, liens en îlots, formulaires grisés ; messages `postMessage`
  avec le module « Le site » de l'app (même origine, source = le parent, schéma fermé). Hors d'un cadre : il ne
  fait que garder les liens dans l'aperçu (les captures public contre aperçu restent au pixel).
- `apercu.ts` l'assemble : `texte.ts` compilé pour le navigateur, sources éditables, `REGLES_DU_TEXTE`, liens externes.
- Tailwind ne lit pas `src/contenu/apercu/` (`@source not`). Banc (Chromium, Beelink) : `scripts/banc-edition/`.

## Devis de substrat : interrupteur et exception R92 (Florestan, 29/11/2026)
- Gabarit du calculateur : `partages/devis.json` (L6), sans fiche tant qu'il est éteint. Restent en dur : les messages
  construits dans le navigateur (`devis-substrat.ts`), et les blocs `DEVIS_ACTIF` de substrat-pleurote-pro (lot L8).
- `src/config/devis.ts` : fusionné éteint. Le vrai site (branche main) garde les blocs d'avant ; le composant n'y
  entre même pas (alias `@devis-substrat` → `DevisEteint.astro`). Toute préversion montre le calculateur.
- Un lot qui migre ces pages migre les DEUX branches de `{DEVIS_ACTIF ? … : …}` tant que l'interrupteur existe ; la
  preuve « sans effet visible » se fait éteint (construction normale), et allumé avec `DEVIS_APERCU=1`.

## Lots L2 à L7 (pas 4 et 7)
- Pages : blocs par clé (`hero`, `univers`…), paragraphes et boutons à `id`. `meta` (lot T) : bloc `<page>-meta` sur le `<head>` en
  aperçu, panneau « Pour Google » de l'app ; le périmètre n'y laisse changer que le titre et la description (et leurs `og:`).
- Un bloc partagé ne porte que les mots communs à ses pages. Un mot propre à une page (intro du contact, appel de /pros) vit dans le
  fichier de la page, sous un bloc `<page>-<bloc>` : un nom de bloc = un fichier (`fiches.mjs` refuse sinon).
- Formulaires (R4) : seuls les libellés s'éditent. Une section propre à une page reste dans la page (`COMPOSANTS_MIGRES`).

## La forme et la structure (pas 6, brief rendu/17)
- `blocs.ts` (réglages, `defaut` = classe d'avant, `actuel`, listes) : lu par `formeDe` (forme.ts), la fiche, champ-structure.mjs.
- Absent ou cran actuel choisi = classe d'avant (`classe()`, formes.ts). Masqué : `<div hidden>` avec son repère, aucune image importée.
- Règles entre fichiers (R3 `verrou`, R29 à R31, R50, R51, R54, R56) : `regles-forme.ts`, à chaque construction. Preuve : `formes-essai.mjs`.

## Les images (pas 5, brief rendu/16)
- `{ fichier: "photos/x.jpg", alt }`, picto `{ fichier }` (R45), lu par `imageDe` ; le glob exclut les fichiers non affichés.
- Fiche `images` : cadre, `format`, `aplat`, `commune` (R48) ; alt : `attribut: "alt"` ; bandeau : une entrée par page.
- `scripts/image.mjs` (sharp) remplace `prep_assets_v5/v6.py`, comparé par `node scripts/image-essai.mjs`.
