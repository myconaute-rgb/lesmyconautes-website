#!/usr/bin/env node
/**
 * npm run verifier — les contrôles qui empêchent de revenir en arrière sans le voir
 * (projet 08, rendu/07 § 8 et 09 § 3 n° 4).
 *
 *   1. Le schéma : chaque fichier de contenu/ est connu et valide.
 *   2. « Aucun texte en dur » : les composants migrés n'écrivent aucune phrase (règle R92).
 *   3. Chaque classe de src/contenu/formes.ts existe dans la feuille de style produite.
 *   4. Les tests du moteur de texte (src/contenu/texte.ts).
 *   5. Chaque fichier de contenu/ est sous la forme « machine » (R97, éditeur pas 2).
 *   6. La construction publique ne porte ni repère d’aperçu (data-champ…) ni script d’édition.
 *   7. Les règles d’écriture des gestes (src/contenu/ecriture.ts).
 *
 * Il construit le site d'abord (le contrôle 3 lit dist/). `--sans-construction` saute cette étape.
 * L'atelier lance la même vérification avant chaque publication.
 * Node lit les fichiers .ts directement (Node ≥ 22.18).
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import assert from "node:assert/strict";

const RACINE = process.cwd();
const resultats = [];
const controle = async (nom, fn) => {
  try {
    const erreurs = (await fn()) ?? [];
    resultats.push({ nom, erreurs });
  } catch (e) {
    resultats.push({ nom, erreurs: [e.stack ?? String(e)] });
  }
};

/* ── Composants migrés : leurs mots vivent dans contenu/ ──────────────
   Chaque lot ajoute ici ses composants. `verrouilles` liste les textes
   qui restent volontairement dans le code (verrouillés, hors éditeur). */
const COMPOSANTS_MIGRES = [
  { fichier: "src/components/FaqCommune.astro", verrouilles: [] },   // lot L1 : contenu/site/partages/faq.json
  // Lot L2 : contenu/site/pages/accueil.json, partages/{gamme,livraison,grille-livraison,envie-de-gouter}.json
  { fichier: "src/components/Hero.astro", verrouilles: [] },
  { fichier: "src/components/UniversAccueil.astro", verrouilles: [] },
  { fichier: "src/components/ExplorateursAccueil.astro", verrouilles: [] },
  { fichier: "src/components/GammeSection.astro", verrouilles: [] },
  { fichier: "src/components/GammeCard.astro", verrouilles: [] },
  { fichier: "src/components/LivraisonEtapes.astro", verrouilles: [] },
  { fichier: "src/components/StepCard.astro", verrouilles: [] },
  { fichier: "src/components/GrilleLivraison.astro", verrouilles: [] },
  { fichier: "src/components/EnvieDeGouter.astro", verrouilles: [] },
  // Lot L3 : contenu/site/partages/contact.json, pages/{accueil,contact}.json (intro). Verrouillés (R3, R4) : le
  // bouton, le consentement, les messages de réussite et d'erreur, l'adresse et les horaires en sr-only, Instagram.
  { fichier: "src/components/ContactSection.astro", verrouilles: [
    "Envoyer",
    "En envoyant ce formulaire, vous acceptez que vos données soient utilisées pour répondre à votre demande. Plus d'infos .",
    "Merci, votre message est parti. On vous répond très vite.",
    "Une erreur est survenue. Réessayez, ou écrivez directement à myconautes &#x40; pm.me .",
    "5 rue vallée de Couzon, 42800 Rive-de-Gier",
    "Ouvert du lundi au vendredi, de 7h à 13h",
    "@les_myconautes",
  ] },
  // Lot L4 : contenu/site/pages/particuliers.json. Les sections propres à la page restent dans la page.
  { fichier: "src/pages/particuliers.astro", verrouilles: [] },
  // Lot L5 : contenu/site/pages/{pros,myconautes}.json. Le certificat de myconautes : constante du code (R3).
  { fichier: "src/pages/pros.astro", verrouilles: [] },
  // Lot L6 : contenu/site/pages/agriculteurs.json ; le formulaire de devis garde ses mots verrouillés (R3, R4).
  { fichier: "src/pages/agriculteurs.astro", verrouilles: [] },
  { fichier: "src/components/FormulaireDevis.astro", verrouilles: [
    "Envoyer", "Pleurote, éryngii, hericium…", "Nombre de sacs · fréquence", "Type de production, calendrier, contraintes…",
    "En envoyant ce formulaire, vous acceptez que vos données (nom, email, tél., code postal, espèces et volumes) soient utilisées pour établir un devis. Plus d'infos .",
    "Une erreur est survenue. Réessayez, ou écrivez directement à myconautes &#x40; pm.me .",
  ] },
  // Le calculateur (éteint) : valeurs envoyées, placeholder, consentement (R4) et la phrase du code (deux valeurs
  // posées par le script) restent ici. Ses phrases du navigateur : devis.json, « messages » (pas 9, contrôle plus bas).
  { fichier: "src/components/DevisSubstrat.astro", verrouilles: [
    "expedition", "retrait", "Type de production, calendrier, contraintes…",
    "Vos coordonnées et votre demande servent à vous envoyer votre estimation et à vous rappeler pour la préciser.",
    "Vos données .", "Un code à 6 chiffres vient de partir à .", "Il est valable jusqu'à .",
  ] },
  // Lot L7 : contenu/site/partages/{entete,pied}.json, sur les 15 pages. Verrouillé (R3) : la ligne « © … SCEA … ».
  { fichier: "src/components/Nav.astro", verrouilles: [] },
  { fichier: "src/components/AideEurope.astro", verrouilles: [] },   // contenu/site/partages/aide-europe.json (FEADER)
  { fichier: "src/components/Footer.astro", verrouilles: ["© Les Myconautes - SCEA GRANGE CHAMPIGNONS"] },
  // Lot L8 (pas 11) : contenu/site/pages/404.json.
  { fichier: "src/pages/404.astro", verrouilles: [] },
  // Lot L8 (pas 11) : les pages substrat, contenu/site/pages/substrat-*.json (brief rendu/21).
  // Verrouillés (R63) : le nom, la description et le nom latin des données structurées de produit.
  { fichier: "src/pages/substrat-pleurote-pro.astro", verrouilles: [
    "Substrat de pleurote professionnel bio", "Pleurotus ostreatus (pleurote en huître)",
    "Ballot de substrat colonisé en phase IV active pour culture professionnelle de pleurote (Pleurotus ostreatus). Stérilisé en autoclave, densité d'inoculation 2 % maîtrisée, souches sans spore Karabella et Purati, hybride eryngii × ostreatus. Certifié FR-BIO-01.",
  ] },
  { fichier: "src/pages/substrat-eryngii-panicaut.astro", verrouilles: [
    "Substrat de pleurote du panicaut professionnel bio", "Pleurotus eryngii (pleurote du panicaut)",
    "Ballot de substrat colonisé en phase IV active pour culture professionnelle de pleurote du panicaut (Pleurotus eryngii). Stérilisé en autoclave, première volée massive, certifié FR-BIO-01.",
  ] },
  { fichier: "src/pages/substrat-hericium-pro.astro", verrouilles: [
    "Substrat de hericium professionnel bio", "Hericium erinaceus (crinière de lion)",
    "Ballot de substrat colonisé en phase IV active pour culture professionnelle de hericium (Hericium erinaceus, crinière de lion). Stérilisé en autoclave, méthode propriétaire d'entaille latérale et fructification en cascade. Production saisonnière, certifié FR-BIO-01.",
  ] },
  { fichier: "src/pages/substrat-incube-pret-fructifier.astro", verrouilles: [
    "Substrat de champignon incubé prêt à fructifier (phase IV active)",
    "Page pédagogique sur la phase IV active. Pourquoi nos ballots arrivent prêts à fructifier dès l'ouverture du carton. Différence phase III / phase IV, choc thermique, gain de temps pour le producteur.",
  ] },
  { fichier: "src/components/longues/HautLong.astro", verrouilles: [] },
  { fichier: "src/components/longues/AppelLong.astro", verrouilles: [] },
  // Le formulaire de la grille (R4) : variétés et volumes proposés (valeurs envoyées), message d'erreur. Le bouton et le
  // consentement (deux états) sont aussi verrouillés, dans une expression que ce contrôle ne lit pas. La réussite :
  // partages/devis.json (`confirmationAppel`, la même que le formulaire de devis).
  { fichier: "src/components/longues/FormulaireGrille.astro", verrouilles: [
    "pleurote_gris", "hybride", "eryngii", "hericium", "essai_100_sacs", "100_300_sacs", "plus_300_sacs", "ne_sait_pas",
    "Pleurote gris (Karabella, Purati)", "Hybride eryngii × ostreatus", "Eryngii (pleurote du panicaut)", "Hericium (saisonnier)",
    "— Sélectionnez —", "Commande d'essai (100 sacs)", "100 à 300 sacs par commande", "Plus de 300 sacs par commande",
    "Je ne sais pas encore", "Une erreur est survenue. Réessayez, ou écrivez directement à myconautes &#x40; pm.me .",
  ] },
  { fichier: "src/pages/myconautes.astro", verrouilles: [   // données structurées (R6, R63)
    "À propos — Champignonnière artisanale FR-BIO-01",
    "Champignonnière artisanale fondée en 2015 à Rive-de-Gier (Loire). Producteur direct certifié FR-BIO-01, variétés exotiques bio.",
  ] },
];

/** Les attributs d'un composant qui ne portent jamais de mots lus par un visiteur (lot L2 : <Image class sizes>). */
const ATTRIBUTS_TECHNIQUES = new Set(["class", "sizes", "loading", "decoding", "variant"]);

/** Les phrases restées dans le gabarit d'un composant .astro (hors frontmatter, scripts, expressions). */
function textesEnDur(source, verrouillesBruts = []) {
  // Un texte verrouillé se compare blancs resserrés (une phrase coupée par une balise garde ses blancs).
  const net = (t) => t.replace(/\s+/g, " ").trim();
  const verrouilles = verrouillesBruts.map(net);
  let s = source.replace(/^---\n[\s\S]*?\n---\n/, (m) => "\n".repeat(m.split("\n").length - 1));
  const blanchir = (m) => m.replace(/[^\n]/g, " ");
  s = s.replace(/<!--[\s\S]*?-->/g, blanchir);
  s = s.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, blanchir);
  // Expressions { … } (imbriquées) : du code, pas du texte.
  let out = "";
  let prof = 0;
  for (const c of s) {
    if (c === "{") prof++;
    out += prof > 0 && c !== "\n" ? " " : c;
    if (c === "}" && prof > 0) prof--;
  }
  s = out;
  const trouves = [];
  const ligne = (i) => s.slice(0, i).split("\n").length;
  // Attributs qui portent des mots lus par les visiteurs.
  for (const m of s.matchAll(/\b(alt|title|aria-label|placeholder|value)="([^"]*)"/g)) {
    if (/\p{L}/u.test(m[2]) && !verrouilles.includes(net(m[2]))) trouves.push(`ligne ${ligne(m.index)} : ${m[1]}="${m[2]}"`);
  }
  // Une phrase passée en paramètre à un composant (<FAQItem question="…">).
  for (const tag of s.matchAll(/<[A-Z][A-Za-z0-9.]*\b[^>]*>/g)) {
    for (const m of tag[0].matchAll(/\s([a-zA-Z][\w-]*)="([^"]*)"/g)) {
      // classes, tailles d'image, paramètres de classes (sectionClass…) : jamais lus par un visiteur
      if (ATTRIBUTS_TECHNIQUES.has(m[1]) || /Class$/.test(m[1])) continue;
      if (/\p{L}/u.test(m[2]) && /\s/.test(m[2].trim()) && !verrouilles.includes(net(m[2]))) {
        trouves.push(`ligne ${ligne(tag.index)} : ${m[1]}="${m[2]}"`);
      }
    }
  }
  // Texte entre les balises.
  const sansBalises = s.replace(/<[^>]*>/g, blanchir);
  for (const m of sansBalises.matchAll(/[^\s][^\n]*/g)) {
    const t = m[0].trim();
    if (/\p{L}/u.test(t) && !verrouilles.includes(net(t))) trouves.push(`ligne ${ligne(m.index)} : « ${t} »`);
  }
  return trouves;
}

/** Échappe une classe Tailwind comme dans la feuille produite (`md:py-16` → `md\:py-16`). */
const echapperClasse = (c) => c.replace(/[^A-Za-z0-9_-]/g, (x) => `\\${x}`);
const reEchap = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ── 1. Le schéma ─────────────────────────────────────────────────── */
await controle("Schéma du contenu", async () => {
  const { verifierTout } = await import(join(RACINE, "src/contenu/charger.ts"));
  return verifierTout();
});

/* ── 2. Aucun texte en dur ────────────────────────────────────────── */
await controle(`Aucun texte en dur (${COMPOSANTS_MIGRES.length} composant${COMPOSANTS_MIGRES.length > 1 ? "s" : ""} migré${COMPOSANTS_MIGRES.length > 1 ? "s" : ""})`, () => {
  const erreurs = [];
  for (const { fichier, verrouilles = [] } of COMPOSANTS_MIGRES) {
    for (const t of textesEnDur(readFileSync(join(RACINE, fichier), "utf8"), verrouilles)) erreurs.push(`${fichier}, ${t}`);
  }
  // Le détecteur lui-même : il doit voir une phrase, et ignorer le code.
  assert.deepEqual(textesEnDur('---\nconst a = "Bonjour";\n---\n<p class="x">{a}</p>\n'), []);
  assert.equal(textesEnDur('<h2>Tout <em>savoir</em></h2>').length, 1);
  assert.equal(textesEnDur('<img alt="Une cagette" src={x} />').length, 1);
  assert.deepEqual(textesEnDur('<span aria-hidden="true">+</span>'), []);
  assert.equal(textesEnDur('<FAQItem variant="editorial" question="Faut-il les laver ?" />').length, 1);
  assert.deepEqual(textesEnDur('<Image class="w-full h-full object-cover" sizes="(min-width: 768px) 50vw, 100vw" />'), []);
  assert.ok(textesEnDur('<Image class="w-full" alt="Une cagette" />').length >= 1); // un alt reste vu
  assert.deepEqual(textesEnDur('<LivraisonEtapes sectionClass="px-6 md:px-10 py-12" />'), []);
  assert.equal(textesEnDur('<LivraisonEtapes sectionClass="px-6" titre="Comment recevoir ?" />').length, 1);
  return erreurs;
});

/* ── 3. Chaque classe de formes.ts existe dans la feuille ─────────── */
if (!process.argv.includes("--sans-construction")) {
  process.stdout.write("Construction du site (astro build)… ");
  execSync("npx astro build", { stdio: "ignore" });
  console.log("faite.");
}
await controle("Classes de formes.ts présentes dans la feuille", async () => {
  const dossier = join(RACINE, "dist/_astro");
  if (!existsSync(dossier)) return ["dist/ absent : lance npm run build (ou retire --sans-construction)"];
  const css = readdirSync(dossier).filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(dossier, f), "utf8")).join("\n");
  const { TOUTES_LES_FORMES } = await import(join(RACINE, "src/contenu/formes.ts"));
  const erreurs = [];
  let n = 0;
  for (const [liste, valeurs] of Object.entries(TOUTES_LES_FORMES)) {
    for (const [cle, classes] of Object.entries(valeurs)) {
      for (const c of classes.split(/\s+/).filter(Boolean)) {
        n++;
        const re = new RegExp(`\\.${reEchap(echapperClasse(c))}(?![A-Za-z0-9_\\\\-])`);
        if (!re.test(css)) erreurs.push(`${liste}.${cle} : la classe « ${c} » est absente de la feuille`);
      }
    }
  }
  if (n === 0) erreurs.push("aucune classe lue dans formes.ts");
  return erreurs;
});

/* ── 4. Le moteur de texte ────────────────────────────────────────── */
await controle("Tests du moteur de texte", async () => {
  const { analyserTexte, rendreTexte } = await import(join(RACINE, "src/contenu/texte.ts"));
  const tout = { italique: true, gras: true, liens: true, lignes: true, jetons: true };
  const liens = { "pour-de-bon": { adresse: "https://www.pourdebon.com/les-myconautes-s1527" } };
  const classeLien = "underline underline-offset-4 hover:text-violet";
  const cas = [
    // [nom, texte, règles, contexte, HTML attendu]
    ["texte simple", "Faut-il les laver ?", {}, {}, "Faut-il les laver ?"],
    ["italique d'aujourd'hui", "Tout *savoir* sur nos champignons", tout, {},
      'Tout <em class="italic">savoir</em> sur nos champignons'],
    ["italique classe vide", "*a*", tout, { classeItalique: "" }, "<em>a</em>"],
    ["gras", "**On a ce qu'il vous faut !**", tout, {}, "<strong>On a ce qu&#39;il vous faut !</strong>"],
    ["gras et italique imbriqués", "**très *bon***", tout, {}, '<strong>très <em class="italic">bon</em></strong>'],
    ["retour à la ligne", "Envie de\n*goûter ?*", tout, {}, 'Envie de<br><em class="italic">goûter ?</em>'],
    ["lien vers une page", "[contactez-nous](page:/contact) !", tout, { classeLien },
      `<a href="/contact" class="${classeLien}">contactez-nous</a> !`],
    ["lien avec ancre", "[la FAQ](page:/pros#faq)", tout, {}, '<a href="/pros#faq">la FAQ</a>'],
    ["lien vers une ancre", "[culture](ancre:culture)", tout, {}, '<a href="#culture">culture</a>'],
    ["lien externe", "boutique [Pour de Bon](externe:pour-de-bon).", tout, { liens, classeLien },
      `boutique <a href="https://www.pourdebon.com/les-myconautes-s1527" target="_blank" rel="noopener" class="${classeLien}">Pour de Bon</a>.`],
    ["jeton", "Tarif : {{tournee.tarif}}", tout, { donnee: (n) => (n === "tournee.tarif" ? "4,20 €" : undefined) }, "Tarif : 4,20 €"],
    ["variable permise", "Code envoyé à {email}", { variables: ["email"] }, { variables: { email: "a@b.fr" } }, "Code envoyé à a@b.fr"],
    ["accolades sans variables = texte", "{email}", {}, {}, "{email}"],
    ["<script> ressort en texte", '<script>alert("x")</script>', tout, {},
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"],
    ["& et balises échappés", "Retrait & livraison <b>", {}, {}, "Retrait &amp; livraison &lt;b&gt;"],
    ["crochets sans lien = texte", "[note] (voir)", tout, {}, "[note] (voir)"],
    ["emoji", "🍄 Nos produits", {}, {}, "🍄 Nos produits"],
    // Pas 11 : exposant et indice (pages substrat).
    ["exposant", "la 2^{e} volée", { exposants: true }, {}, "la 2<sup>e</sup> volée"],
    ["indice", "CO_{2} max", { exposants: true }, {}, "CO<sub>2</sub> max"],
    ["accent circonflexe et souligné seuls = texte", "a^b c_d", { exposants: true }, {}, "a^b c_d"],
    ["exposant trop long = texte", "x^{abcde}", { exposants: true }, {}, "x^{abcde}"],
  ];
  const erreurs = [];
  if (!analyserTexte("la 2^{e} volée", {}).erreurs.some((e) => e.includes("exposant"))) erreurs.push("exposant sans la règle : attendu une erreur");
  if (!analyserTexte("CO_{2}", {}).erreurs.some((e) => e.includes("indice"))) erreurs.push("indice sans la règle : attendu une erreur");
  for (const [nom, s, r, ctx, attendu] of cas) {
    try {
      const obtenu = rendreTexte(s, r, ctx);
      if (obtenu !== attendu) erreurs.push(`${nom} : attendu ${JSON.stringify(attendu)}, obtenu ${JSON.stringify(obtenu)}`);
    } catch (e) {
      erreurs.push(`${nom} : ${e.message}`);
    }
  }
  // Les fautes : analyserTexte les rend, rendreTexte refuse.
  const fautes = [
    ["gras interdit dans un titre", "**a**", { italique: true }],
    ["italique interdit", "*a*", {}],
    ["lien interdit", "[a](page:/contact)", { italique: true }],
    ["retour à la ligne interdit", "a\nb", {}],
    ["astérisque non fermé", "a *b", tout],
    ["gras non fermé", "**a", tout],
    ["chevauchement", "*a **b* c**", tout],
    ["sorte de lien inconnue", "[a](http://x.fr)", tout],
    ["ancre mal écrite", "[a](ancre:Pas Bon)", tout],
    ["jeton interdit", "{{a.b}}", {}],
    ["variable non permise", "{nom}", { variables: ["email"] }],
  ];
  for (const [nom, s, r] of fautes) {
    if (analyserTexte(s, r).erreurs.length === 0) erreurs.push(`${nom} : aucune erreur trouvée dans ${JSON.stringify(s)}`);
    assert.throws(() => rendreTexte(s, r, { liens }), undefined, nom);
  }
  // Un lien externe hors liste échoue au rendu.
  assert.throws(() => rendreTexte("[x](externe:inconnu)", tout, { liens }));
  // Le schéma rejette une page ou un lien externe inconnus.
  const { Paragraphe } = await import(join(RACINE, "src/contenu/schema.ts"));
  if (Paragraphe.safeParse("[a](page:/nulle-part)").success) erreurs.push("schéma : page inconnue acceptée");
  if (Paragraphe.safeParse("[a](externe:twitter)").success) erreurs.push("schéma : lien externe inconnu accepté");
  if (!Paragraphe.safeParse("[a](page:/contact)").success) erreurs.push("schéma : lien vers /contact refusé");
  return erreurs;
});

/* ── 5. Chaque fichier de contenu/ est sous la forme « machine » (R97) ── */
await controle("Forme machine des fichiers de contenu/", () => {
  const erreurs = [];
  const marcher = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) { marcher(p); continue; }
      const t = readFileSync(p, "utf8");
      let attendu;
      try { attendu = JSON.stringify(JSON.parse(t), null, 2) + "\n"; } catch { erreurs.push(`${p.slice(RACINE.length + 1)} : JSON illisible`); continue; }
      // L'atelier réécrit toujours sous cette forme : une autre forme changerait tout le fichier à la première publication.
      if (t !== attendu) erreurs.push(`${p.slice(RACINE.length + 1)} : pas sous la forme JSON.stringify(x, null, 2) + saut de ligne final`);
    }
  };
  marcher(join(RACINE, "contenu"));
  return erreurs;
});

/* ── 6. La construction publique ne porte aucun repère d'aperçu ───── */
await controle("Construction publique sans repères ni script d'édition", async () => {
  if (process.env.APERCU_BASE) return ["APERCU_BASE est posée : ce n'est pas une construction publique"];
  const { parse } = await import("parse5");
  const erreurs = [];
  const interdits = ["data-champ", "data-bloc", "data-repere", "data-edition", "data-donnee"];
  const dist = join(RACINE, "dist");
  if (!existsSync(dist)) return ["dist/ absent : lance npm run build (ou retire --sans-construction)"];
  let pages = 0;
  const marcher = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) { marcher(p); continue; }
      const f = p.slice(dist.length + 1);
      if (/\.(html|js|css|json|xml|txt|webmanifest)$/.test(f)) {
        const texte = readFileSync(p, "utf8");
        // Le script d'édition (pas 3) et ses données : ni l'un ni les autres sur le site public.
        for (const marque of ["__editionSite", "donneesEdition", "editeur-site"]) {
          if (texte.includes(marque)) { erreurs.push(`${f} : contient le script d'édition (${marque})`); break; }
        }
      }
      if (!f.endsWith(".html")) continue;
      pages++;
      const voir = (n) => {
        for (const a of n.attrs ?? []) if (interdits.includes(a.name)) erreurs.push(`${f} : attribut ${a.name} (repère d'aperçu)`);
        for (const c of (n.content ?? n).childNodes ?? []) voir(c);
      };
      voir(parse(readFileSync(p, "utf8")));
    }
  };
  marcher(dist);
  if (pages === 0) erreurs.push("aucune page lue dans dist/");
  return [...new Set(erreurs)];
});

/* ── 7. Les règles d'écriture (src/contenu/ecriture.ts) ───────────── */
await controle("Règles d'écriture des gestes", async () => {
  const { verifierEcriture, nettoyer } = await import(join(RACINE, "src/contenu/ecriture.ts"));
  const champ = { max: 900, obligatoire: true };
  const cas = [
    // [nom, avant, après, règle attendue (refus), ou "ok", ou "R17" (signalement)]
    ["texte simple", "Nous vous recommandons…", "Oui. Poêlez-les légèrement avant.", "ok"],
    ["point médian ajouté", "Pour les chefs", "Pour les chef·fes", "R16"],
    ["point médian déjà là : rien ne bloque", "Pour les chef·fes de cuisine", "Pour les chef·fes de salle", "ok"],
    ["signe entouré d'espaces", "Nombre de sacs", "Nombre de sacs · fréquence", "ok"],
    ["prix", "Livraison", "Livraison : 2 €", "R18"],
    ["prix en lettres", "Livraison", "Livraison 4,20 euros", "R18"],
    ["chiffre sans prix", "Conservation", "8 à 10 jours (0 à 4°C)", "ok"],
    ["FR-BIO-01 exact", "Bio", "Bio (label FR-BIO-01)", "ok"],
    ["FR-BIO-1", "Bio", "Bio (FR-BIO-1)", "R19"],
    ["FR BIO 01", "Bio", "Bio, FR BIO 01", "R19"],
    ["FR-BIO-01 déjà là, on écrit à côté", "label FR-BIO-01 et cultivés", "label FR-BIO-01, cultivés à Rive-de-Gier", "ok"],
    ["adresse mail", "Écrivez-nous", "Écrivez à contact@lesmyconautes.fr", "R23"],
    ["texte vidé", "Faut-il les laver ?", "   ", "R14"],
    ["trop long", "a", "a".repeat(901), "R12"],
    ["Chef.fe : signalé, pas refusé", "Pour les chefs", "Pour les Chef.fe pressés", "R17"],
    ["Chef.fe déjà là : rien", "Pour les Chef.fe", "Pour les Chef.fe pressés", "ok"],
    ["<script> : accepté comme texte", "a", "<script>alert(1)</script>", "ok"],
    // Pas 11 (R26) : seulement dans une page substrat (dernier élément : true).
    ["R26 hors page substrat : rien", "autour de 20 % du poids", "autour de 25 % du poids", "ok"],
    ["R26 pourcentage changé", "autour de 20 % du poids", "autour de 25 % du poids", "R26", true],
    ["R26 pourcentage ajouté", "Dans nos salles, on récolte bien.", "Dans nos salles, on récolte 30% du poids.", "R26", true],
    ["R26 pourcentage ôté", "On tourne autour de **2 % d'inoculation**.", "On tourne autour de **peu d'inoculation**.", "R26", true],
    ["R26 fourchette changée", "Hygrométrie 70–90 %", "Hygrométrie 70–95 %", "R26", true],
    ["R26 suite à barres changée", "calibrés à 95/90/80–85 %", "calibrés à 90/90/80–85 %", "R26", true],
    ["R26 mots autour changés, chiffres gardés", "Dans nos salles, autour de 20 % du poids.", "Chez nous, en cycle court, autour de 20 % du poids.", "ok", true],
    ["R26 « garanti » ajouté : signalé", "Un rendement régulier.", "Un rendement garanti.", "R26", true],
    ["R26 « promesse » déjà là : rien", "Pas une promesse : un ordre de grandeur.", "Pas une promesse, juste un ordre de grandeur.", "ok", true],
    ["R26 vocabulaire de santé : signalé", "Un champignon étonnant.", "Un champignon bon pour la santé.", "R26", true],
    ["R26 « plus cher » : signalé", "Notre substrat.", "Notre substrat, un peu plus cher.", "R26", true],
  ];
  const erreurs = [];
  for (const [nom, avant, apres, attendu, substrat] of cas) {
    const v = verifierEcriture(avant, apres, { ...champ, substrat: !!substrat });
    const obtenu = v.etat === "refuse" ? v.regle : v.signalements.length ? v.signalements.map((s) => s.regle).join(",") : "ok";
    if (obtenu !== attendu) erreurs.push(`${nom} : attendu ${attendu}, obtenu ${obtenu}`);
  }
  assert.equal(nettoyer("  Oui.   Poêlez-les \n\n\n\n avant.  "), "Oui. Poêlez-les\n\navant.");
  assert.equal(nettoyer("8 jours"), "8 jours"); // l'espace insécable reste
  const facultatif = verifierEcriture("a", "", { max: 60, obligatoire: false });
  if (facultatif.etat !== "refuse" || facultatif.regle !== "R14") erreurs.push("champ facultatif vidé : attendu un refus R14 (masquer : plus tard)");
  return erreurs;
});

/* ── Images du contenu (pas 5) ────────────────────────────────────── */
await controle("Images du contenu : exclusions du glob, cadres, fiches", async () => {
  const erreurs = [];
  // Les fichiers exclus du glob (images.ts) existent, et rien dans src/ ne les affiche.
  const source = readFileSync(join(RACINE, "src/contenu/images.ts"), "utf8");
  const exclus = [...source.matchAll(/"!\.\.\/assets\/([^"]+)"/g)].map((m) => m[1]);
  if (!exclus.length) erreurs.push("images.ts : aucune exclusion lue (la liste a-t-elle changé de forme ?)");
  const sources = [];
  const marcher = (d) => {
    for (const n of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, n.name);
      if (n.isDirectory()) { if (n.name !== "assets") marcher(p); } else if (/\.(astro|ts|mjs)$/.test(n.name) && !p.endsWith("images.ts")) sources.push(readFileSync(p, "utf8"));
    }
  };
  marcher(join(RACINE, "src"));
  const contenus = [];
  const marcherContenu = (d) => {
    for (const n of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, n.name);
      if (n.isDirectory()) marcherContenu(p); else if (n.name.endsWith(".json")) contenus.push(readFileSync(p, "utf8"));
    }
  };
  marcherContenu(join(RACINE, "contenu"));
  for (const f of exclus) {
    if (!existsSync(join(RACINE, "src/assets", f))) erreurs.push(`images.ts exclut ${f}, absent de src/assets`);
    if ([...sources, ...contenus].some((t) => t.includes(f))) erreurs.push(`images.ts exclut ${f}, mais le site l'affiche : retirer l'exclusion`);
  }
  // Chaque image d'une fiche a un cadre connu, et son texte (s'il existe dans le schéma) est un champ « attribut: alt ».
  const { FICHES } = await import(join(RACINE, "src/contenu/edition.ts"));
  const { CADRES } = await import(join(RACINE, "src/contenu/cadres.ts"));
  for (const [nom, fiche] of Object.entries(FICHES)) {
    for (const [cle, img] of Object.entries(fiche.images ?? {})) {
      if (!cle.endsWith(".fichier")) erreurs.push(`${nom} : image « ${cle} » : la clé finit par .fichier`);
      if (!Object.hasOwn(CADRES, img.cadre)) erreurs.push(`${nom} : image « ${cle} » : cadre inconnu « ${img.cadre} »`);
      if (Object.hasOwn(fiche.champs, cle)) erreurs.push(`${nom} : « ${cle} » est à la fois un texte et une image`);
      const alt = cle.replace(/\.fichier$/, ".alt");
      if (fiche.champs[alt] && fiche.champs[alt].attribut !== "alt") erreurs.push(`${nom} : « ${alt} » doit porter attribut: "alt"`);
      // Pas 6 (brief 17 § 4.3) : un bandeau porte ses deux fenêtres (rapports affichés à 1 440 et 390 px).
      const f = img.fenetres;
      if (img.cadre === "bandeau" && !(f && [f.ordinateur, f.telephone].every((x) => Number.isFinite(x) && x > 0.2 && x < 10))) {
        erreurs.push(`${nom} : bandeau « ${cle} » sans ses deux fenêtres (fenetres: { ordinateur, telephone })`);
      }
    }
  }
  return erreurs;
});

/* ── La forme des blocs (pas 6) ───────────────────────────────────── */
await controle("Forme des blocs : chaque réglage est lu, chaque « actuel » rend la classe d'aujourd'hui", async () => {
  const erreurs = [];
  const { BLOCS, reglagesSur } = await import(join(RACINE, "src/contenu/blocs.ts"));
  const { LISTE_DU_REGLAGE, EQUIVALENTS, NOMS_DES_CRANS, NOM_DU_REGLAGE } = await import(join(RACINE, "src/contenu/formes.ts"));
  const { FICHES } = await import(join(RACINE, "src/contenu/edition.ts"));
  const { FICHIERS } = await import(join(RACINE, "src/contenu/schema.ts"));
  for (const [r, liste] of Object.entries(LISTE_DU_REGLAGE)) {
    if (!NOM_DU_REGLAGE[r]) erreurs.push(`formes.ts : « ${r} » sans nom pour Aline`);
    for (const cran of Object.keys(liste)) if (!NOMS_DES_CRANS[r]?.[cran]) erreurs.push(`formes.ts : « ${r} » / « ${cran} » sans nom pour Aline`);
  }
  for (const [nom, d] of Object.entries(BLOCS)) {
    if (!Object.hasOwn(FICHIERS, d.fichier)) erreurs.push(`blocs.ts : « ${nom} » : fichier inconnu ${d.fichier}`);
    if (!Object.values(FICHES).some((f) => f.fichier === d.fichier && f.formes?.[nom])) erreurs.push(`blocs.ts : « ${nom} » absent de la fiche de ${d.fichier}`);
    const chemin = ["src/components", "src/pages"].map((x) => join(RACINE, x, d.composant)).find((p) => existsSync(p));
    if (!chemin) { erreurs.push(`blocs.ts : « ${nom} » : composant introuvable ${d.composant}`); continue; }
    const source = readFileSync(chemin, "utf8");
    if (!source.includes("formeDe(")) erreurs.push(`${d.composant} : ne lit pas sa forme (formeDe)`);
    for (const page of d.pages) {
      for (const [r, decl] of Object.entries(reglagesSur(nom, page))) {
        // Une liste de la fiche sans lecteur : rouge (brief 17 § 4.4).
        if (!new RegExp(`\\.classe\\("${r.replace(".", "\\.")}"\\)`).test(source)) erreurs.push(`${d.composant} : le réglage « ${r} » du bloc « ${nom} » n'est lu nulle part`);
        if (decl.actuel !== undefined) {
          const cls = LISTE_DU_REGLAGE[r]?.[decl.actuel];
          if (cls === undefined) erreurs.push(`blocs.ts : « ${nom} » (${page}) « ${r} » : cran actuel inconnu « ${decl.actuel} »`);
          else if (cls !== decl.defaut && !(EQUIVALENTS[r]?.[decl.actuel] ?? []).includes(decl.defaut)) {
            erreurs.push(`blocs.ts : « ${nom} » (${page}) « ${r} » : « ${decl.defaut} » n'est pas le cran « ${decl.actuel} » (${cls}) ni un équivalent écrit`);
          }
        } else if (Object.values(LISTE_DU_REGLAGE[r] ?? {}).includes(decl.defaut) && r !== "titre.couleur") {
          erreurs.push(`blocs.ts : « ${nom} » (${page}) « ${r} » : « ${decl.defaut} » est un cran, il faut le marquer « actuel »`);
        }
      }
    }
  }
  return erreurs;
});

/* ── Les gestes de forme et de structure (pas 6, scripts/champ-structure.mjs) ── */
await controle("Gestes de forme et de structure (champ.mjs)", async () => {
  const erreurs = [];
  const { spawnSync } = await import("node:child_process");
  // Les cas partent d'un arbre neutre : sans forme, accent, « ici », masque ni copie. Le contenu du jour peut porter une
  // forme publiée (et la copie de contrôle d'une publication la porte toujours) : les cas n'en dépendent pas.
  const neutre = (v) => {
    if (Array.isArray(v)) return v.filter((x) => !(x && typeof x === "object" && x.copieDe)).map(neutre);
    if (!v || typeof v !== "object") return v;
    return Object.fromEntries(Object.entries(v).filter(([k]) => !["forme", "accent", "ici", "masque"].includes(k)).map(([k, x]) => [k, neutre(x)]));
  };
  const arbreDe = (f) => neutre(JSON.parse(readFileSync(join(RACINE, "contenu", f), "utf8")));
  const jouer = (fichier, geste, idsVus) => {
    const r = spawnSync("node", [join(RACINE, "scripts/champ.mjs")], { input: JSON.stringify({ geste: { fichier, ...geste }, arbre: arbreDe(fichier), ...(idsVus ? { idsVus } : {}) }), encoding: "utf8" });
    try { return JSON.parse(r.stdout); } catch { return { etat: "illisible", sortie: r.stdout + r.stderr }; }
  };
  const A = "site/pages/accueil.json", G = "site/partages/gamme.json", Q = "site/partages/faq.json";
  const PA = "site/pages/particuliers.json", PR = "site/pages/pros.json", AG = "site/pages/agriculteurs.json", M = "site/pages/myconautes.json";
  const ids = (f, chemin) => chemin.split("/").filter(Boolean).reduce((v, k) => v[k], arbreDe(f)).map((x) => x.id);
  const COPIE = { geste: "ajouter", sur: "/cartes", copieDe: ids(G, "/cartes")[0], avant: ids(G, "/cartes") };
  const idCopie = (id) => new RegExp(`^${ids(G, "/cartes")[0]}-[0-9]+$`).test(id ?? "");
  const TIRE = jouer(G, COPIE).id;
  const cas = [
    ["un cran", A, { geste: "regler", sur: "/univers/forme/texte/largeur", avant: null, apres: "colonne" }, "ok"],
    ["R29 un mot hors liste", A, { geste: "regler", sur: "/univers/forme/texte/largeur", avant: null, apres: "enorme" }, "R29"],
    ["R29 un réglage non offert", A, { geste: "regler", sur: "/univers/forme/accroche/police", avant: null, apres: "script" }, "R29"],
    ["R30 accent : confirmation", A, { geste: "regler", sur: "/accent", avant: null, apres: "cacao-violet" }, "ok", (r) => r.confirmer === "Toute la page change."],
    ["R50 premier bloc", A, { geste: "regler", sur: "/hero/masque", avant: null, apres: true }, "R50"],
    ["R56 un bouton y mène", A, { geste: "regler", sur: "/univers/masque", avant: null, apres: true }, "R56", (r) => /^Le bouton « .+ » mène ici/.test(r.raison)],
    ["R54 partagé : seulement ici", Q, { geste: "regler", sur: "/masque", avant: null, apres: true }, "R54"],
    ["R59 formulaire : confirmation", A, { geste: "regler", sur: "/ici/contact/masque", avant: null, apres: true }, "ok", (r) => /ne pourront plus écrire/.test(r.confirmer ?? "")],
    ["R52 liste à trois cartes", A, { geste: "ajouter", sur: "/univers/cartes", copieDe: "chef", avant: ids(A, "/univers/cartes") }, "R52"],
    // R93 : un id neuf « <id>-<n> », absent de la liste ; l'histoire du fichier peut en avoir déjà pris (copie annulée).
    ["R58 grille cassée, R93 id neuf", G, COPIE, "ok",
      (r) => r.signalements?.some((x) => x.regle === "R58") && idCopie(r.id) && !ids(G, "/cartes").includes(r.id)],
    ["R93 un id déjà tiré dans le brouillon", G, COPIE, "ok", (r) => idCopie(r.id) && r.id !== TIRE, [TIRE]],
    ["ordre : autres id refusés", A, { geste: "deplacer", sur: "/univers/cartes", avant: ids(A, "/univers/cartes"), apres: ["maison", "chef", "autre"] }, "ordre"],
    ["ordre", A, { geste: "deplacer", sur: "/univers/cartes", avant: ids(A, "/univers/cartes"), apres: [...ids(A, "/univers/cartes")].reverse() }, "ok"],
    ["conflit : la liste a changé", A, { geste: "deplacer", sur: "/univers/cartes", avant: ["x"], apres: ["x"] }, "introuvable"],
    ["R32 origine sans forme : conflit", A, { geste: "origine", sur: "/univers/forme", avant: { bloc: { espacement: "aere" } }, apres: null }, "introuvable"],
    ["retirer : jamais au pas 6", A, { geste: "retirer", sur: "/univers/cartes/@chef" }, "pas_encore"],
    // Lot F1b : les blocs propres aux autres pages.
    ["F1b un cran (pros)", PR, { geste: "regler", sur: "/avantages/forme/bloc/espacement", avant: null, apres: "aere" }, "ok"],
    ["F1b R31 titre anis sur l'aplat anis", PA, { geste: "regler", sur: "/culture/forme/titre/couleur", avant: null, apres: "anis" }, "R31", (r) => r.raison === "Un titre anis sur un fond anis ne se lit pas"],
    ["F1b R31 un accent qui le rendrait anis", PA, { geste: "regler", sur: "/accent", avant: null, apres: "anis-violet", confirme: true }, "R31"],
    ["F1b R3 la certification bio ne se masque pas", M, { geste: "regler", sur: "/valeurs/masque", avant: null, apres: true }, "R3"],
    ["F1b R50 premier bloc (agriculteurs)", AG, { geste: "regler", sur: "/haut/masque", avant: null, apres: true }, "R50"],
    ["F1b R56 un lien mène au devis", AG, { geste: "regler", sur: "/devis/masque", avant: null, apres: true }, "R56"],
    ["F1b R52 trois formules exactement", AG, { geste: "ajouter", sur: "/formules/elements", copieDe: ids(AG, "/formules/elements")[0], avant: ids(AG, "/formules/elements") }, "R52"],
    ["F1b une copie d'espèce", AG, { geste: "ajouter", sur: "/especes/elements", copieDe: ids(AG, "/especes/elements")[0], avant: ids(AG, "/especes/elements") }, "ok", (r) => new RegExp(`^${ids(AG, "/especes/elements")[0]}-[0-9]+$`).test(r.id ?? "")],
    ["F1b masquer une étape", AG, { geste: "regler", sur: `/etapes/elements/@${ids(AG, "/etapes/elements")[0]}/masque`, avant: null, apres: true }, "ok"],
  ];
  for (const [nom, fichier, geste, attendu, test, idsVus] of cas) {
    const r = jouer(fichier, geste, idsVus);
    const vu = r.etat === "refuse" ? r.regle : r.etat;
    if (vu !== attendu || (test && !test(r))) erreurs.push(`${nom} : attendu ${attendu}, vu ${JSON.stringify(r).slice(0, 300)}`);
  }
  return erreurs;
});

/* ── Les données affichées (pas 8, src/contenu/donnees.ts, scripts/champ-donnees.mjs) ── */
await controle("Données affichées (donnees.ts, geste donnees)", async () => {
  const erreurs = [];
  const { parse } = await import("parse5");
  const { DONNEES, prixEnTexte } = await import(join(RACINE, "src/contenu/donnees.ts"));
  const copie = JSON.parse(readFileSync(join(RACINE, "contenu/donnees/publiques.json"), "utf8"));
  const dist = join(RACINE, "dist");
  if (!existsSync(dist)) return ["dist/ absent : lance npm run build (ou retire --sans-construction)"];
  // Le texte visible de chaque page construite, blancs ramenés à une espace.
  const textes = new Map();
  for (const e of readdirSync(dist, { recursive: true })) {
    const f = String(e);
    if (!f.endsWith(".html")) continue;
    let t = "";
    const voir = (n) => {
      if (n.nodeName === "#text") t += n.value;
      if (n.nodeName === "script" || n.nodeName === "style") return;
      for (const c of (n.content ?? n).childNodes ?? []) voir(c);
    };
    voir(parse(readFileSync(join(dist, f), "utf8")));
    const chemin = "/" + f.split("\\").join("/").replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "");
    textes.set(chemin, t.replace(/\s+/g, " "));
  }
  const montre = (chemin, v) => {
    const t = textes.get(chemin) ?? "";
    return t.includes(v) || t.includes(prixEnTexte(v));
  };
  for (const [cle, d] of Object.entries(DONNEES)) {
    const valeur = cle.split(".").reduce((o, k) => o?.[k], copie);
    for (const p of d.pages) if (!textes.has(p)) erreurs.push(`${cle} : la page ${p} n'existe pas dans la construction`);
    if (valeur === undefined) continue; // une variété sans mention : rien à montrer
    for (const p of d.pages) if (textes.has(p) && !montre(p, valeur)) erreurs.push(`${cle} : la page ${p} ne montre pas « ${valeur} »`);
  }
  // Un tarif ne paraît que sur ses pages (quand les deux tarifs diffèrent : sinon on ne sait pas lequel on lit).
  const { particuliers, pros } = copie.tournee;
  if (particuliers !== pros) {
    for (const [cle, v] of [["tournee.particuliers", particuliers], ["tournee.pros", pros]]) {
      for (const [p] of textes) if (!DONNEES[cle].pages.includes(p) && montre(p, v)) erreurs.push(`${cle} : « ${v} » paraît aussi sur ${p}, hors de donnees.ts`);
    }
  }
  // Le geste « donnees » (champ.mjs) : une copie juste, et chaque refus.
  const { spawnSync } = await import("node:child_process");
  const jouer = (apres, fichier = "donnees/publiques.json") => {
    const r = spawnSync("node", [join(RACINE, "scripts/champ.mjs")], { input: JSON.stringify({ geste: { geste: "donnees", fichier, apres }, arbre: copie }), encoding: "utf8" });
    try { return JSON.parse(r.stdout); } catch { return { etat: "illisible", sortie: r.stdout + r.stderr }; }
  };
  const avec = (f) => { const c = structuredClone(copie); f(c); return c; };
  const autre = (p) => (p === "9,99€" ? "9,98€" : "9,99€");
  const cas = [
    ["un tarif", avec((c) => { c.tournee.particuliers = autre(particuliers); }), "ok",
      (r) => r.cles.join() === "tournee.particuliers" && r.pages.includes("/cgv") && r.remplacer[0] === `${particuliers}=>${autre(particuliers)}` && !r.blocs.length],
    ["une mention posée", avec((c) => { c.mentions.frais = { pleurote: "Bientôt de retour !", ...c.mentions.frais }; }), copie.mentions.frais.pleurote ? "rien" : "ok",
      (r) => r.etat !== "ok" || (r.blocs.includes("gamme") && Object.keys(r.apres.mentions.frais)[0] === "pleurote")],
    ["rien ne change", copie, "rien"],
    ["un prix sans « € »", avec((c) => { c.tournee.pros = "3,50"; }), "schema"],
    ["une mention hors liste", avec((c) => { c.mentions.frais.eryngii = "Nouveau !"; }), "schema"],
    ["une variété inconnue", avec((c) => { c.mentions.frais.shiitake = "Bientôt de retour !"; }), "schema"],
    ["le verrou du code", avec((c) => { c.verrou = "code"; }), "schema"],
    ["un autre fichier", copie, "fichier", null, "site/partages/faq.json"],
  ];
  for (const [nom, apres, attendu, test, fichier] of cas) {
    const r = jouer(apres, fichier);
    const vu = r.etat === "refuse" ? r.regle : r.etat;
    if (vu !== attendu || (test && !test(r))) erreurs.push(`geste donnees, ${nom} : attendu ${attendu}, vu ${JSON.stringify(r).slice(0, 300)}`);
  }
  return erreurs;
});

/* ── Pas 9 : les phrases du calculateur de devis vivent dans contenu/ (brief rendu/19 § 4.1, § 4.2) ── */
await controle("Périmètre : la FAQ pour Google suit la FAQ de la page (R62, pas 11)", async () => {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync("node", [join(RACINE, "scripts/perimetre-faq-essai.mjs")], { encoding: "utf8" });
  return r.status === 0 ? [] : r.stdout.split("\n").filter((l) => l.startsWith("✗"));
});

await controle("Calculateur de devis : aucune phrase dans son script, variables justes (R92, R20, R18)", async () => {
  const erreurs = [];
  // 1. Le script : ses chaînes ne sont que des classes, des sélecteurs, des noms techniques. Une chaîne qui a un
  //    mot français de liaison, une lettre accentuée ou une fin de phrase est une phrase : refusée.
  const source = readFileSync(join(RACINE, "src/scripts/devis-substrat.ts"), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\s\/\/ .*$/gm, "");
  const PHRASE = /[À-ÿ]|\b(le|la|les|de|des|du|un|une|vous|nous|votre|vos|est|pas|pour|au|aux|ce|cette|en)\b|[.:!?]\s*$/i;
  const TECHNIQUE = /^(https:\/\/|\[data-|#dv-|input\[|POST$|GET$|Content-Type$|application\/json$|fr-FR$|EUR$|currency$)/;
  const permises = new Set(["0 €", "?"]); // ZERO_EURO et « ? » (valeur illisible) : des valeurs, pas des phrases (R98)
  for (const m of source.matchAll(/"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)) {
    const brut = (m[1] ?? m[2] ?? "").replace(/\$\{[^}]*\}/g, " ");
    if (!brut.trim() || TECHNIQUE.test(brut) || permises.has(brut)) continue;
    if (/^[a-z0-9_ :/\[\]().=>%!-]*$/i.test(brut) && !PHRASE.test(brut)) continue; // classes, sélecteurs, codes
    if (PHRASE.test(brut)) erreurs.push(`src/scripts/devis-substrat.ts : phrase en dur « ${brut.trim().slice(0, 60)} » (R92 : dans contenu/site/partages/devis.json, « messages »)`);
  }
  // 2. Les messages d'aujourd'hui sont justes, et chaque faute connue est refusée (mutations).
  const { verifierMessagesDevis } = await import(join(RACINE, "src/contenu/devis.ts"));
  const messages = JSON.parse(readFileSync(join(RACINE, "contenu/site/partages/devis.json"), "utf8")).messages;
  for (const e of verifierMessagesDevis(messages)) erreurs.push(`devis.json : ${e}`);
  const avec = (f) => { const c = structuredClone(messages); f(c); return c; };
  const cas = [
    ["variable obligatoire effacée", avec((c) => { c.regles.validite = "Estimation valable quinze jours."; }), "manque"],
    ["variable inconnue", avec((c) => { c.code.fauxUn = "Encore {essais} essai, {nom}."; }), "inconnue"],
    ["variable d'une autre phrase", avec((c) => { c.choix.total = "Total : {kg} kg pour {minimum_kg}."; }), "inconnue"],
    ["un prix écrit", avec((c) => { c.estimation.retrait = "Retrait à Rive-de-Gier : 0 €"; }), "R18"],
    ["un délai écrit", avec((c) => { c.regles.confirmation = "Confirmée sous 3 jours."; }), "R18"],
    ["le lien des CGV perdu", avec((c) => { c.regles.cgvSansVersion = "Voir nos conditions."; }), "crochets"],
    ["un lien ailleurs", avec((c) => { c.choix.bientot = "[Bientôt]"; }), "pas de lien"],
    ["une phrase absente", avec((c) => { delete c.envoi.erreur; }), "absente"],
  ];
  for (const [nom, m, attendu] of cas) {
    const e = verifierMessagesDevis(m);
    if (!e.some((x) => x.includes(attendu))) erreurs.push(`messages du devis, ${nom} : refus « ${attendu} » attendu, vu ${JSON.stringify(e)}`);
  }
  return erreurs;
});

/* ── Bilan ────────────────────────────────────────────────────────── */
let rouge = false;
for (const { nom, erreurs } of resultats) {
  console.log(`${erreurs.length ? "✗" : "✓"} ${nom}`);
  for (const e of erreurs) console.log(`    ${e.split("\n").join("\n    ")}`);
  if (erreurs.length) rouge = true;
}
console.log(rouge ? "\nROUGE" : "\nVERT");
process.exit(rouge ? 1 : 0);
