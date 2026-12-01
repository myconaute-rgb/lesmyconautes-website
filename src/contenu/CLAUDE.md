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
- La migration ne corrige rien : fautes, doublons, code mort après, à part. Texte écrit deux fois : repère sur le premier.
- Tailwind ne lit pas `contenu/` (`@source not`, `global.css`) : ne jamais retirer cette ligne. JSON : R97, vérifié.

## L'aperçu de l'éditeur (pas 2)
- `APERCU_BASE=/site/apercu/ npm run build` : même construction, plus les repères (`apercu.ts` : `repere`,
  `repereBloc`) et le script `apercu/edition.js`, posé en ligne. Sans la variable : rien, à l'octet.
- Un bloc migré porte `{...repereBloc(nom, fichier)}`, chaque texte `{...repere(chemin)}` (par `id`) : des attributs seuls.
- Preuve : `npm run comparer -- --apercu <public> <apercu>` = 0 différence (E1). Le script : jamais dans `public/`, `_astro/`.
- `ecriture.ts` : les règles d'un geste (R12, R14, R16 à R19, R23, R27), jouées par `scripts/champ.mjs`.

## Le script d'édition (pas 3)
- `apercu/edition.js` : saisie sur place, liens en îlots, formulaires grisés ; `postMessage` avec le module « Le site »
  (même origine, schéma fermé). Hors d'un cadre : il garde les liens dans l'aperçu (captures au pixel).
- `apercu.ts` l'assemble : `texte.ts` compilé pour le navigateur, sources éditables, `REGLES_DU_TEXTE`, liens externes.
- Tailwind ne lit pas `src/contenu/apercu/` (`@source not`). Banc (Chromium, Beelink) : `scripts/banc-edition/`.

## Devis de substrat : interrupteur et exception R92 (Florestan, 29/11/2026)
- Mots du calculateur : `partages/devis.json` (L6) ; ses phrases du navigateur dans `messages` (pas 9, variables : `devis.ts`,
  `verifier`). Sans fiche tant qu'il est éteint. Les mots de l'état allumé de substrat-pleurote-pro (`texteDevis`, `descriptionDevis`,
  `grilleDevis`) sont dans son fichier depuis L8, sans fiche ni repère : on les ouvre avec le devis.
- `src/config/devis.ts` : éteint sur main (alias `@devis-substrat` → `DevisEteint.astro`) ; toute préversion le montre.
- Un lot qui migre ces pages migre les DEUX branches de `{DEVIS_ACTIF ? … : …}` ; preuve éteint, et allumé (`DEVIS_APERCU=1`).

## Pages longues : les quatre pages substrat et la 404 (lot L8, pas 11, brief rendu/21)
- Briques dans `schema.ts` (`Long`, `Cellule`, `TitreLong`, `ParaLong`, `Tableau`, `QuestionPage`…), composants dans
  `components/longues/` (`HautLong`, `AppelLong`, `FormulaireGrille`), aides dans `longues.ts`.
- La FAQ est UNE source : la page et son JSON-LD `FAQPage` la lisent (`faqLd()`). Plus de `src/data/faqs/`. `--perimetre`
  accepte un écart de FAQ seulement si le bloc `<page>-faq` est annoncé et si Google dit mot pour mot ce que la page montre
  (`scripts/perimetre-faq-essai.mjs`, dans `verifier`).
- R26 (`ecriture.ts`) sur ces fichiers : un pourcentage changé ou ajouté, une cellule de tableau : refusés ; « garanti »,
  santé : signalés. `^{e}` et `_{2}` (règle `exposants`) pour 1^{er}, CO_{2}.
- Restent dans la page : adresses, `ProductLd`, `BreadcrumbLd` (R63), l'étoile des champs obligatoires (R4).
- Tailwind lit aussi les commentaires de `src/` : déplacer ou retirer un commentaire peut faire tomber une règle CSS ;
  le comparateur le voit (« règle perdue »).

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

## Les données affichées (pas 8, brief rendu/18)
- `donnees/publiques.json` = copie de la base (`verrou: "base"`), écrite par l'atelier seul (geste `donnees`, `champ-donnees.mjs`).
- `donnees.ts` : chaque donnée, ses pages (/cgv comprise), sa note ; `verifier` le contrôle. Aperçu : `repereDonnee` (pastille).

## Les images (pas 5, brief rendu/16)
- `{ fichier: "photos/x.jpg", alt }`, picto `{ fichier }` (R45), lu par `imageDe` ; le glob exclut les fichiers non affichés.
- Fiche `images` : cadre, `format`, `aplat`, `commune` (R48) ; alt : `attribut: "alt"` ; bandeau : une entrée par page.
- `scripts/image.mjs` (sharp) remplace `prep_assets_v5/v6.py`, comparé par `node scripts/image-essai.mjs`.
