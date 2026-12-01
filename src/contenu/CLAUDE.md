# Carte — le contenu et sa migration (projet 08, éditeur du site)

Règles R92 à R98 : `CLAUDE.md` racine. Ici : la méthode d'un lot et les repères. Conception : dépôt `claude_code`, `projets/08_editeur_site/rendu/` (07 = migration, 03 = modèle de contenu).

## Un lot = une PR, prouvée sans effet visible
1. Construire `main` (« avant »), puis la branche (« après ») : deux dossiers `dist`.
2. `npm run comparer -- <avant> <après>` : 0 différence sur les 15 pages ; feuille de style : 0 règle
   modifiée ou perdue, des ajouts permis. Rouge : on corrige le composant, jamais le comparateur.
3. `npm run verifier` vert. Chaque composant migré entre dans `COMPOSANTS_MIGRES` (`scripts/verifier.mjs`).
4. Captures sur le serveur de secours : 15 pages en 1 440 et 390 px, mouvement réduit, 0 pixel d'écart.
5. Avant et après la fusion : `npm run photo-en-ligne -- https://lesmyconautes.fr <dist> <dossier>`, puis `comparer` (adresses défaites).

## Repères
- `texte.ts` est la seule fonction texte → HTML ; les classes des balises viennent du composant ; les blancs d'avant restent.
- `schema.ts` : `REGLES` sert au schéma et au rendu ; `FICHIERS` liste chaque fichier de `contenu/` (inconnu : arrêt).
- Une page pas encore migrée passe toujours ses différences en paramètres au bloc partagé déjà migré (K15).
- La migration ne corrige rien : fautes, doublons, code mort après, à part. Texte écrit deux fois : repère sur le premier.
- Tailwind ne lit pas `contenu/` (`@source not`, `global.css`) : ne jamais retirer cette ligne. JSON : R97, vérifié.

## L'aperçu de l'éditeur (pas 2)
- `APERCU_BASE=/site/apercu/ npm run build` : plus les repères (`apercu.ts`) et `apercu/edition.js` posé en ligne ; sans : rien, à l'octet.
- Un bloc migré porte `{...repereBloc(nom, fichier)}`, chaque texte `{...repere(chemin)}` (par `id`) : des attributs seuls.
- Preuve : `npm run comparer -- --apercu <public> <apercu>` = 0 différence (E1). Le script : jamais dans `public/`, `_astro/`.
- `ecriture.ts` : les règles d'un geste (R12, R14, R16 à R19, R23, R27), jouées par `scripts/champ.mjs`.

## Le script d'édition (pas 3)
- `apercu/edition.js` : saisie sur place, formulaires grisés, `postMessage` avec « Le site » (même origine, schéma fermé).
- `apercu.ts` l'assemble : `texte.ts` compilé pour le navigateur, sources éditables, `REGLES_DU_TEXTE`, liens externes.
- Tailwind ne lit pas `src/contenu/apercu/` (`@source not`). Banc (Chromium, Beelink) : `scripts/banc-edition/`.

## Devis de substrat : interrupteur et exception R92 (Florestan, 29/11/2026)
- Mots du calculateur : `partages/devis.json` (L6) ; ses phrases du navigateur dans `messages` (pas 9, variables : `devis.ts`,
  `verifier`). Sans fiche tant qu'il est éteint, comme l'état allumé de pleurote (`texteDevis`, `grilleDevis`…, L8).
- `src/config/devis.ts` : éteint sur main (alias `@devis-substrat` → `DevisEteint.astro`) ; toute préversion le montre,
  sauf une branche `eteint/…`, construite comme main (pour faire voir un changement des pages d'avant).
- Un lot qui migre ces pages migre les DEUX branches de `{DEVIS_ACTIF ? … : …}` ; preuve éteint, et allumé (`DEVIS_APERCU=1`).

## Pages longues : substrat et 404 (L8, pas 11, brief rendu/21)
- `schema.ts` (`Long`, `Tableau`, `QuestionPage`…), `components/longues/`, `longues.ts`. Restent en page : adresses, `ProductLd`, `BreadcrumbLd` (R63), « * » (R4).
- FAQ = UNE source, page et `FAQPage` (`faqLd()`) ; `--perimetre` l'admet si `<page>-faq` est annoncé et égal au texte montré (`perimetre-faq-essai.mjs`).
- R26 (`ecriture.ts`) : pourcentage, cellule refusés ; « garanti », santé signalés. Tailwind lit les commentaires de `src/` : en retirer un peut perdre une règle.

## Lots L2 à L7 (pas 4 et 7)
- Pages : blocs par clé (`hero`, `univers`…), paragraphes et boutons à `id`. `meta` (lot T) : bloc `<page>-meta` (« Pour Google ») ; le périmètre n'y laisse changer que titre et description.
- Un bloc partagé ne porte que les mots communs à ses pages. Un mot propre à une page (intro du contact, appel de /pros) vit dans le
  fichier de la page, sous un bloc `<page>-<bloc>` : un nom de bloc = un fichier (`fiches.mjs` refuse sinon).
- Formulaires (R4) : seuls les libellés s'éditent. Une section propre à une page reste dans la page (`COMPOSANTS_MIGRES`).

## La forme et la structure (pas 6, brief rendu/17)
- `blocs.ts` (réglages, `defaut` = classe d'avant, `actuel`, listes) : lu par `formeDe` (forme.ts), la fiche, champ-structure.mjs.
- Absent ou cran actuel choisi = classe d'avant (`classe()`, formes.ts). Masqué : `<div hidden>` avec son repère, aucune image importée.
- Règles entre fichiers (R3 `verrou`, R29 à R31, R50, R51, R54, R56) : `regles-forme.ts`, à chaque construction. Preuve : `formes-essai.mjs`.

## Les données affichées (pas 8, brief rendu/18)
- `donnees/publiques.json` = copie de la base (`verrou: "base"`), écrite par l'atelier seul (geste `donnees`, `champ-donnees.mjs`).
- `donnees.ts` : chaque donnée, ses pages (/cgv comprise), sa note ; `verifier` le contrôle. Aperçu : `repereDonnee` (pastille).

## Les images (pas 5, brief rendu/16)
- `{ fichier: "photos/x.jpg", alt }`, picto `{ fichier }` (R45), lu par `imageDe` ; le glob exclut les fichiers non affichés.
- Fiche `images` : cadre, `format`, `aplat`, `commune` (R48) ; alt : `attribut: "alt"` ; bandeau : une entrée par page.
- `scripts/image.mjs` (sharp) remplace `prep_assets_v5/v6.py`, comparé par `node scripts/image-essai.mjs`.
