/*
 * Le script d'édition de l'aperçu (projet 08, pas 3 ; rendu/04 § 4.2 et § 5, rendu/12 § 6.2).
 * Posé en ligne en bas de chaque page, en aperçu seulement (BaseLayout.astro, src/contenu/apercu.ts).
 * Jamais dans public/ : il partirait sur le site public.
 *
 * Il reçoit, de apercu.ts, deux noms : `texteSite` (le moteur de texte du site, texte.ts compilé) et
 * `donneesEdition` ({ sources, regles, liens } : la source de chaque fichier éditable, les règles de chaque champ,
 * les liens externes).
 *
 * Hors d'un cadre (page ouverte seule, captures) : il ne fait que garder les liens internes dans l'aperçu.
 * Dans le cadre du module « Le site » de l'app, il fait le travail de l'éditeur :
 *   survol    ce qui porte data-champ s'entoure d'un pointillé ; le reste ne réagit pas (R1) ;
 *   clic      le champ devient modifiable sur place ; message « choisi » au module ;
 *   saisie    chaque frappe se voit à l'écran ; le texte est relu dans la grammaire du site (cinq signes) ;
 *             « frappe » au module à chaque frappe (compteur), « saisie » 0,8 s après la dernière ou à la sortie ;
 *   coller    seuls l'italique et le gras restent, si le champ les permet (R11) ;
 *   liens     un lien dans un texte est un îlot non modifiable ; un lien interne change la page du module ;
 *   formulaires  grisés, « Formulaire inactif dans l'aperçu » ; un formulaire à libellés éditables (pas 7) garde ses
 *             cases grisées et désactivées, ses libellés se choisissent au clic.
 *   bloc      (pas 6) un clic dans un bloc réglable, hors d'un texte et d'un lien : message « bloc » au module (son état :
 *             forme, listes, masque ; « seulement ici » et accent de la page). Le module peut aussi le demander
 *             (« decrire », un bloc masqué ne se clique pas). L'app d'avant le pas 6 ignore ce type de message.
 *   donnee    (pas 8) un clic sur une donnée affichée (data-donnee : tarif de tournée, mention d'une variété) : message
 *             « donnee » au module, rien ne devient modifiable. L'app d'avant le pas 8 ignore ce type de message.
 * Les messages : postMessage seulement, même origine, venant du parent, schéma fermé. Il ne parle jamais à
 * l'atelier ni aux routes de l'app : il parle au module.
 */
/* global texteSite, donneesEdition */
var moi = document.currentScript;
var base = (moi && moi.getAttribute("data-base")) || "/site/apercu/";
if (base.charAt(base.length - 1) !== "/") base += "/";

var DONNEES = typeof donneesEdition === "object" && donneesEdition ? donneesEdition : { sources: {}, regles: {}, liens: {} };
if (!DONNEES.blocs) DONNEES.blocs = {};
if (!DONNEES.pages) DONNEES.pages = {};

/**
 * Pas 6 : la forme de la page, telle que la construction l'a écrite (balises, classes, masques), sans les textes. Lue
 * ici, avant tout geste du script (il ajoute des voiles, des attributs), puis sur chaque page relue : si elle a changé
 * (un réglage, un ordre, un masque, une copie), la page se recharge au lieu de ne remplacer que des textes.
 */
function signatureDeForme(racine) {
  var out = [];
  var tous = racine.querySelectorAll("body *");
  for (var i = 0; i < tous.length; i++) {
    var e = tous[i];
    if (e.tagName === "SCRIPT" || e.tagName === "STYLE" || e.tagName === "TEMPLATE") continue;
    out.push(e.tagName + "|" + (e.getAttribute("class") || "") + (e.hasAttribute("hidden") ? "|h" : ""));
  }
  return out.join("\n");
}
var SIGNATURE = signatureDeForme(document);
var MARQUE = "var donneesEdition = ";
var ORIGINE = window.location.origin;
var dansCadre = window.parent !== window;
var parent = dansCadre ? window.parent : null;

var reperes = document.querySelectorAll("[data-champ]").length;
window.__editionSite = { charge: true, base: base, reperes: reperes, cadre: dansCadre, version: 3 };

/** La page, sans le préfixe de l'aperçu : « / », « /pros ». */
function pageIci() {
  var p = window.location.pathname;
  if (p.indexOf(base) === 0) p = "/" + p.slice(base.length);
  else if (p + "/" === base) p = "/";
  return p.replace(/index\.html$/, "").replace(/(.)\/$/, "$1") || "/";
}

/** Une adresse interne du site, sans le préfixe : « /pros », « /#univers », « /agriculteurs#contact-agri ». */
function interne(href) {
  return typeof href === "string" && href.charAt(0) === "/" && href.charAt(1) !== "/" && href.indexOf(base) !== 0;
}

function envoyer(type, corps) {
  if (!parent) return;
  var m = { source: "editeur-site", v: 1, type: type };
  for (var k in corps) if (Object.prototype.hasOwnProperty.call(corps, k)) m[k] = corps[k];
  parent.postMessage(m, ORIGINE);
}

/* ── Les liens internes : hors cadre, on reste dans l'aperçu ; dans le cadre, le module change de page ── */
document.addEventListener(
  "click",
  function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    if (a.closest("[data-champ]")) return; // un lien dans un texte éditable : le clic choisit le texte (plus bas)
    if (dansCadre && e.target.closest("[data-champ]")) return; // un texte éditable dans un lien (carte, bouton) : idem
    var href = a.getAttribute("href");
    if (dansCadre && href && href.charAt(0) === "#") return; // une ancre de la même page
    if (!interne(href)) {
      if (dansCadre) e.preventDefault(); // dans l'aperçu, on ne quitte pas le site (liens externes, mailto…)
      return;
    }
    e.preventDefault();
    if (dansCadre) envoyer("lien", { chemin: href });
    else window.location.assign(base + href.slice(1));
  },
  true,
);

if (dansCadre && typeof texteSite === "object") editeur();

function editeur() {
  var T = texteSite;
  var actif = null; // { el, fichier, chemin, cle, regles, connu, base, classes, minuteur, enVol, enAttente, ilots }

  /* ── Le survol, l'état choisi, les formulaires : une feuille de style posée à l'exécution ── */
  var style = document.createElement("style");
  style.textContent =
    "[data-champ]{cursor:text;transition:outline-color .12s}" +
    // Pas 8 : une donnée affichée (tarif, mention) : un pointillé d'une autre couleur ; un clic le dit à l'app.
    "[data-donnee]{cursor:help}" +
    "[data-donnee]:hover{outline:2px dotted #c06a1c;outline-offset:4px}" +
    "[data-champ]:hover{outline:2px dashed #8644be;outline-offset:4px}" +
    "[data-champ][contenteditable=true]{outline:2px solid #8644be;outline-offset:4px;background:rgba(211,191,255,.25)}" +
    "[data-champ] a[data-cible]{cursor:default}" +
    "img[data-champ]{cursor:pointer}" +
    ".editeur-site-inactif{position:relative}" +
    ".editeur-site-inactif>form{opacity:.45;pointer-events:none;filter:grayscale(.6)}" +
    ".editeur-site-voile{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:5}" +
    ".editeur-site-voile span{background:#532213;color:#fffaf1;font:600 14px/1.3 system-ui,sans-serif;padding:8px 14px;border-radius:6px}" +
    ".editeur-site-libelles input,.editeur-site-libelles textarea,.editeur-site-libelles select,.editeur-site-libelles button," +
    ".editeur-site-libelles .cf-turnstile{opacity:.45;pointer-events:none;filter:grayscale(.6)}";
  document.head.appendChild(style);

  /* ── Les formulaires : grisés (04 § 4.1). form-action 'none' les bloque déjà ; ceci le dit. ──
     Un formulaire qui porte un libellé éditable (pas 7, R4) n'a pas de voile : ses cases restent désactivées et
     grisées, ses libellés se choisissent au clic. La case, elle, ne change jamais ici. */
  Array.prototype.forEach.call(document.querySelectorAll("form"), function (f) {
    f.addEventListener("submit", function (e) { e.preventDefault(); }, true);
    if (f.querySelector("[data-champ]")) {
      f.classList.add("editeur-site-libelles");
      f.setAttribute("title", "Formulaire inactif dans l'aperçu : seuls les libellés se changent");
      Array.prototype.forEach.call(f.elements, function (x) { x.disabled = true; });
      return;
    }
    var boite = document.createElement("div");
    boite.className = "editeur-site-inactif";
    f.parentNode.insertBefore(boite, f);
    boite.appendChild(f);
    var voile = document.createElement("div");
    voile.className = "editeur-site-voile";
    var t = document.createElement("span");
    t.textContent = "Formulaire inactif dans l'aperçu";
    voile.appendChild(t);
    boite.appendChild(voile);
    Array.prototype.forEach.call(f.elements, function (x) { x.disabled = true; });
  });

  /* ── Lire un champ dans une source, par ses id (« /rubriques/@conservation/questions/@congeler/reponse ») ── */
  function lire(arbre, chemin) {
    var v = arbre;
    var morceaux = String(chemin).split("/").slice(1);
    for (var i = 0; i < morceaux.length; i++) {
      var m = morceaux[i];
      if (v === null || typeof v !== "object") return undefined;
      if (m.charAt(0) === "@") {
        if (!Array.isArray(v)) return undefined;
        var id = m.slice(1), trouve;
        for (var j = 0; j < v.length; j++) if (v[j] && v[j].id === id) trouve = v[j];
        v = trouve;
      } else {
        if (Array.isArray(v) || !Object.prototype.hasOwnProperty.call(v, m)) return undefined;
        v = v[m];
      }
    }
    return v;
  }
  /** « /rubriques/@x/questions/@y/reponse » → « rubriques[].questions[].reponse » (la clé de la fiche). */
  function cleFiche(chemin) {
    return String(chemin).split("/").slice(1).reduce(function (s, m) {
      return m.charAt(0) === "@" ? s + "[]" : s ? s + "." + m : m;
    }, "");
  }

  /* ── Le DOM d'un texte → sa source (italique, gras, retour à la ligne, lien) ── */
  function versSource(el) {
    var o = "";
    Array.prototype.forEach.call(el.childNodes, function (n) {
      if (n.nodeType === 3) o += n.nodeValue;
      else if (n.nodeType === 1) {
        var t = n.tagName;
        if (t === "BR") o += "\n";
        else if (t === "A" && n.getAttribute("data-cible")) o += "[" + versSource(n) + "](" + n.getAttribute("data-cible") + ")";
        else {
          var i = versSource(n);
          if (t === "EM" || t === "I") o += i.trim() ? "*" + i + "*" : i;
          else if (t === "STRONG" || t === "B") o += i.trim() ? "**" + i + "**" : i;
          else if (t === "SUP") o += i.trim() ? "^{" + i + "}" : i;   // pas 11 : exposant, indice
          else if (t === "SUB") o += i.trim() ? "_{" + i + "}" : i;
          else if (t === "DIV" || t === "P") o += (o && o.slice(-1) !== "\n" ? "\n" : "") + i;
          else o += i;
        }
      }
    });
    return o;
  }
  /** Les blancs comme le site les lit (R27, comme ecriture.ts), sans toucher aux insécables typographiques. */
  function nettoyer(s) {
    return s.replace(/\r\n?/g, "\n").replace(/ (?![?!:;»%€])/g, function (x, i) { return s.charAt(i - 1) === "«" ? x : " "; })
      .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  /** Garde, au début et à la fin, les signes exacts de la source (un insécable d'origine ne devient pas une espace). */
  function garderBords(avant, apres) {
    var eq = function (a, b) { return a === b || (/[  ]/.test(a) && /[  ]/.test(b)); };
    var d = 0;
    while (d < avant.length && d < apres.length && eq(avant[d], apres[d])) d++;
    var f = 0;
    while (f < avant.length - d && f < apres.length - d && eq(avant[avant.length - 1 - f], apres[apres.length - 1 - f])) f++;
    return avant.slice(0, d) + apres.slice(d, apres.length - f) + avant.slice(avant.length - f);
  }

  /** Les liens d'une source, dans l'ordre : « page:/contact », « externe:pour-de-bon »… */
  function ciblesDe(source) {
    var re = /\[([^\]\n]+)\]\(([a-z]+:[^)\n]*)\)/g, out = [], m;
    while ((m = re.exec(source))) out.push(m[2]);
    return out;
  }
  function aDesJetons(noeuds) {
    for (var i = 0; i < noeuds.length; i++) {
      var n = noeuds[i];
      if (n.t === "jeton" || n.t === "variable") return true;
      if (n.enfants && aDesJetons(n.enfants)) return true;
    }
    return false;
  }

  /** Les liens d'un texte deviennent des îlots : on ne les modifie pas, on ne les ajoute pas à ce pas. */
  function poserIlots(el, source) {
    var cibles = ciblesDe(source), as = el.querySelectorAll("a");
    if (as.length !== cibles.length) return false;
    for (var i = 0; i < as.length; i++) {
      as[i].setAttribute("data-cible", cibles[i]);
      as[i].setAttribute("contenteditable", "false");
    }
    return true;
  }
  function retirerIlots(el) {
    Array.prototype.forEach.call(el.querySelectorAll("a[data-cible]"), function (a) {
      a.removeAttribute("data-cible");
      a.removeAttribute("contenteditable");
    });
  }

  /** Les classes des balises, prises dans le rendu du composant (le contenu n'en porte jamais). */
  function classesDe(el) {
    var em = el.querySelector("em"), strong = el.querySelector("strong"), a = el.querySelector("a");
    return {
      classeItalique: em ? em.getAttribute("class") || "" : undefined,
      classeGras: strong ? strong.getAttribute("class") || undefined : undefined,
      classeLien: a ? a.getAttribute("class") || undefined : undefined,
    };
  }
  /** Récrit le texte actif depuis une source (valeur rendue par le module après un refus, ou une reconstruction). */
  function rendre(el, source, regles, classes) {
    var a = T.analyserTexte(source, regles);
    el.innerHTML = T.rendreNoeuds(a.noeuds, { liens: DONNEES.liens, classeItalique: classes.classeItalique, classeGras: classes.classeGras, classeLien: classes.classeLien });
    poserIlots(el, source);
  }

  function blocDe(el) {
    var b = el.closest("[data-bloc]");
    return b ? { bloc: b.getAttribute("data-bloc"), fichier: b.getAttribute("data-repere") } : null;
  }

  /**
   * Pas 5 : une image se choisit au clic, mais ne se tape pas. Le module reçoit un message à part (« image ») : son champ,
   * son fichier d'aujourd'hui, et son texte alternatif. L'app d'avant le pas 5 ignore ce type de message (schéma fermé).
   */
  function choisirImage(el) {
    sortir();
    var b = blocDe(el), chemin = el.getAttribute("data-champ");
    if (!b || !b.fichier || !/\/fichier$/.test(chemin)) return;
    var source = lire(DONNEES.sources[b.fichier], chemin);
    if (typeof source !== "string") return;
    var cheminAlt = chemin.replace(/\/fichier$/, "/alt"), alt = lire(DONNEES.sources[b.fichier], cheminAlt);
    envoyer("image", { fichier: b.fichier, bloc: b.bloc, chemin: chemin, valeur: source, page: pageIci(),
      alt: typeof alt === "string" ? { chemin: cheminAlt, valeur: alt } : null,
      largeur: el.naturalWidth || 0, hauteur: el.naturalHeight || 0 });
  }

  /* ── Choisir un texte ── */
  function choisir(el) {
    if (actif && actif.el === el) return;
    sortir();
    var b = blocDe(el), chemin = el.getAttribute("data-champ");
    if (!b || !b.fichier) return;
    var source = lire(DONNEES.sources[b.fichier], chemin);
    var regles = (DONNEES.regles[b.fichier] || {})[cleFiche(chemin)];
    var details = el.closest("details");
    if (details) details.open = true;
    var refus = null;
    if (typeof source !== "string" || !regles) refus = "inconnu";
    else if (aDesJetons(T.analyserTexte(source, regles).noeuds)) refus = "donnee";
    var classes = classesDe(el);
    if (!refus && !poserIlots(el, source)) refus = "rendu";
    if (!refus && nettoyer(versSource(el)) !== nettoyer(source)) { retirerIlots(el); refus = "rendu"; }
    envoyer("choisi", { fichier: b.fichier, bloc: b.bloc, chemin: chemin, valeur: typeof source === "string" ? source : "", page: pageIci(), surPlace: !refus, raison: refus || "", max: regles && regles.max ? regles.max : 0 });
    if (refus) return;
    actif = { el: el, fichier: b.fichier, chemin: chemin, regles: regles, connu: source, classes: classes, minuteur: 0, enVol: false, enAttente: false };
    el.setAttribute("contenteditable", "true");
    el.setAttribute("spellcheck", "true");
    el.focus();
  }

  /** La valeur tapée, lue comme le site la lira. */
  function valeurTapee() {
    var brute = versSource(actif.el);
    if (!actif.regles.lignes) brute = brute.replace(/\n+/g, " ");
    return garderBords(actif.connu, nettoyer(brute));
  }

  function frappe() {
    if (!actif) return;
    var v = valeurTapee();
    var a = T.analyserTexte(v, actif.regles);
    envoyer("frappe", { chemin: actif.chemin, valeur: v, longueur: Array.from(v).length, erreurs: a.erreurs.slice(0, 5) });
    clearTimeout(actif.minuteur);
    actif.minuteur = setTimeout(envoyerSaisie, 800);
  }

  /** « saisie » au module : une à la fois ; ce qui arrive pendant l'envoi part juste après la réponse. */
  function envoyerSaisie() {
    if (!actif) return;
    clearTimeout(actif.minuteur);
    var v = valeurTapee();
    if (v === actif.connu) return;
    if (actif.enVol) { actif.enAttente = true; return; }
    actif.enVol = true;
    envoyer("saisie", { fichier: actif.fichier, chemin: actif.chemin, avant: actif.connu, apres: v, page: pageIci() });
  }

  function sortir() {
    if (!actif) return;
    var a = actif;
    envoyerSaisie();
    clearTimeout(a.minuteur);
    a.finale = valeurTapee();
    a.el.removeAttribute("contenteditable");
    a.el.removeAttribute("spellcheck");
    retirerIlots(a.el);
    envoyer("sortie", { chemin: a.chemin });
    actif = null;
    if (a.enVol) sortis[a.chemin] = a; // une réponse encore en route met la source à jour
  }
  var sortis = {};

  /* ── Les événements de la page ── */
  document.addEventListener(
    "click",
    function (e) {
      var donnee = e.target && e.target.closest ? e.target.closest("[data-donnee]") : null;
      if (donnee) {
        // Pas 8 : une donnée n'est pas un texte. L'app ouvre « C'est une donnée, pas un texte. Elle se change ici ».
        e.preventDefault();
        sortir();
        envoyer("donnee", { cle: donnee.getAttribute("data-donnee"), page: pageIci() });
        return;
      }
      var el = e.target && e.target.closest ? e.target.closest("[data-champ]") : null;
      if (!el) {
        if (actif && !(e.target && e.target.closest && e.target.closest(".editeur-site-voile"))) sortir();
        return;
      }
      // Un texte dans un <summary>, ou un lien dans un texte : le clic choisit, il n'ouvre ni ne ferme rien.
      e.preventDefault();
      if (el.tagName === "IMG") choisirImage(el);
      else choisir(el);
    },
    true,
  );
  document.addEventListener("input", function (e) {
    if (actif && actif.el.contains(e.target)) frappe();
  });
  document.addEventListener(
    "keydown",
    function (e) {
      if (!actif || !actif.el.contains(e.target)) return;
      var mod = e.ctrlKey || e.metaKey;
      if (e.key === "Enter") {
        e.preventDefault();
        if (actif.regles.lignes) { document.execCommand("insertLineBreak"); frappe(); }
      } else if (e.key === "Escape") {
        e.preventDefault();
        var el = actif.el;
        sortir();
        el.blur();
      } else if (mod && (e.key === "b" || e.key === "B")) {
        e.preventDefault();
        if (actif.regles.gras) { document.execCommand("bold"); frappe(); }
      } else if (mod && (e.key === "i" || e.key === "I")) {
        e.preventDefault();
        if (actif.regles.italique) { document.execCommand("italic"); frappe(); }
      } else if (mod && (e.key === "u" || e.key === "U")) {
        e.preventDefault(); // pas de souligné dans le site
      }
    },
    true,
  );
  // Une espace dans un texte d'un <summary> ne doit pas ouvrir ou fermer la question.
  document.addEventListener("keyup", function (e) {
    if (actif && actif.el.contains(e.target) && (e.key === " " || e.key === "Enter")) e.preventDefault();
  }, true);
  document.addEventListener("paste", function (e) {
    if (!actif || !actif.el.contains(e.target)) return;
    e.preventDefault();
    var cd = e.clipboardData || window.clipboardData;
    var html = cd && cd.getData("text/html"), texte = (cd && cd.getData("text/plain")) || "";
    var propre = html && (actif.regles.italique || actif.regles.gras) ? collerPropre(html, actif.regles) : echapper(texte, actif.regles);
    document.execCommand("insertHTML", false, propre);
    frappe();
  });
  document.addEventListener("drop", function (e) {
    if (actif && actif.el.contains(e.target)) e.preventDefault();
  }, true);

  function echapper(s, regles) {
    var t = String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
    return regles.lignes ? t.replace(/\r?\n/g, "<br>") : t.replace(/\s*\r?\n\s*/g, " ");
  }
  /** Un collage depuis un traitement de texte : seuls l'italique et le gras restent, s'ils sont permis (R11). */
  function collerPropre(html, regles) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var marcher = function (n) {
      var o = "";
      Array.prototype.forEach.call(n.childNodes, function (x) {
        if (x.nodeType === 3) o += echapper(x.nodeValue.replace(/\s+/g, " "), { lignes: false });
        else if (x.nodeType === 1) {
          var t = x.tagName, i = marcher(x), st = (x.getAttribute("style") || "").toLowerCase();
          if (t === "SCRIPT" || t === "STYLE" || t === "TEMPLATE") return;
          if (t === "BR" || t === "P" || t === "DIV" || t === "LI") o += (t === "BR" ? "" : i) + (regles.lignes ? "<br>" : " ");
          else if ((t === "EM" || t === "I" || /font-style:\s*italic/.test(st)) && regles.italique) o += "<em>" + i + "</em>";
          else if ((t === "STRONG" || t === "B" || /font-weight:\s*(bold|[6-9]00)/.test(st)) && regles.gras) o += "<strong>" + i + "</strong>";
          else o += i;
        }
      });
      return o;
    };
    return marcher(doc.body).replace(/(<br>)+$/, "");
  }

  /* ── Les messages du module ── */
  function valide(m) {
    if (!m || typeof m !== "object" || m.source !== "editeur-site" || m.v !== 1 || typeof m.type !== "string") return false;
    if (m.type === "valeur") return typeof m.chemin === "string" && typeof m.valeur === "string" && typeof m.refuse === "boolean";
    if (m.type === "recharger" || m.type === "quitter") return true;
    if (m.type === "montrer" || m.type === "decrire") return typeof m.bloc === "string" && /^[a-z0-9-]{1,40}$/.test(m.bloc);
    return false;
  }

  window.addEventListener("message", function (e) {
    if (e.origin !== ORIGINE || e.source !== parent || !valide(e.data)) return; // tout autre message : ignoré
    var m = e.data;
    if (m.type === "valeur") recevoirValeur(m);
    else if (m.type === "recharger") recharger();
    else if (m.type === "quitter") sortir();
    else if (m.type === "decrire") decrireBloc(m.bloc);
    else if (m.type === "montrer") {
      var b = document.querySelector('[data-bloc="' + m.bloc + '"]');
      if (b) b.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  /** Réponse du module à une saisie : `valeur` est ce que l'atelier connaît désormais. Refusée : le champ y revient. */
  function recevoirValeur(m) {
    var cible = actif && actif.chemin === m.chemin ? actif : sortis[m.chemin];
    var b = cible ? cible.fichier : null;
    if (b && DONNEES.sources[b]) ecrireSource(DONNEES.sources[b], m.chemin, m.valeur);
    if (!cible) return;
    cible.connu = m.valeur;
    cible.enVol = false;
    if (cible !== actif) {
      // Le champ a été quitté pendant l'envoi : ce qui a été tapé après part encore, puis on s'arrête.
      if (!m.refuse && cible.finale !== undefined && cible.finale !== m.valeur) {
        cible.enVol = true;
        envoyer("saisie", { fichier: cible.fichier, chemin: cible.chemin, avant: m.valeur, apres: cible.finale, page: pageIci() });
        return;
      }
      delete sortis[m.chemin];
      if (m.refuse) { rendre(cible.el, m.valeur, cible.regles, cible.classes); retirerIlots(cible.el); }
      return;
    }
    if (m.refuse) {
      cible.enAttente = false;
      rendre(cible.el, m.valeur, cible.regles, cible.classes);
      placerCurseurFin(cible.el);
      frappe();
      return;
    }
    if (cible.enAttente) { cible.enAttente = false; envoyerSaisie(); }
  }
  function ecrireSource(arbre, chemin, valeur) {
    var morceaux = String(chemin).split("/").slice(1), v = arbre;
    for (var i = 0; i < morceaux.length - 1; i++) v = lire(v, "/" + morceaux[i]);
    var dernier = morceaux[morceaux.length - 1];
    if (v && typeof v === "object" && dernier.charAt(0) !== "@") v[dernier] = valeur;
  }
  function placerCurseurFin(el) {
    var r = document.createRange();
    r.selectNodeContents(el);
    r.collapse(false);
    var s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }

  /**
   * Après une reconstruction de l'aperçu : relire la page, ne remplacer que les textes qui diffèrent, sans bouger le
   * défilement. Le texte en cours de saisie n'est pas touché. Si la forme de la page a changé : recharger.
   */
  function recharger() {
    fetch(window.location.href, { cache: "no-store", credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.text(); })
      .then(function (html) {
        var doc = new DOMParser().parseFromString(html, "text/html");
        if (signatureDeForme(doc) !== SIGNATURE) return window.location.reload();
        var neufs = doc.querySelectorAll("[data-champ]"), vieux = document.querySelectorAll("[data-champ]");
        if (neufs.length !== vieux.length) return window.location.reload();
        for (var i = 0; i < neufs.length; i++) {
          if (neufs[i].getAttribute("data-champ") !== vieux[i].getAttribute("data-champ")) return window.location.reload();
        }
        for (var j = 0; j < neufs.length; j++) {
          if (actif && vieux[j] === actif.el) continue;
          if (vieux[j].tagName === "IMG") {
            // Pas 5 : une image vit dans ses attributs.
            ["src", "srcset", "alt", "width", "height"].forEach(function (a) {
              var v = neufs[j].getAttribute(a);
              if (vieux[j].getAttribute(a) !== v) { if (v === null) vieux[j].removeAttribute(a); else vieux[j].setAttribute(a, v); }
            });
          } else if (vieux[j].tagName === "META") {
            // Lot T : la description vit dans un attribut, pas dans le contenu de la balise.
            var c = neufs[j].getAttribute("content") || "";
            if (vieux[j].getAttribute("content") !== c) vieux[j].setAttribute("content", c);
          } else if (vieux[j].innerHTML !== neufs[j].innerHTML) vieux[j].innerHTML = neufs[j].innerHTML;
        }
        var s = doc.querySelector("script[data-edition]");
        var texte = s ? s.textContent : "", k = texte.indexOf(MARQUE);
        if (k >= 0) {
          var fin = texte.indexOf(";\n", k);
          try {
            var d = JSON.parse(texte.slice(k + MARQUE.length, fin));
            if (d && d.sources) {
              DONNEES.sources = d.sources;
              if (actif) ecrireSource(DONNEES.sources[actif.fichier], actif.chemin, actif.connu);
            }
          } catch (x) { /* données illisibles : on garde les anciennes */ }
        }
        envoyer("recharge", { page: pageIci() });
        envoyerGoogle();
      })
      .catch(function () { if (!actif) window.location.reload(); });
  }

  /**
   * Lot T : le titre et la description de la page (Google) ne se voient pas dans la page, on ne les choisit pas au clic.
   * Le module les reçoit à part (message « google », après « pret » et après chaque « recharge ») : leur source et leur
   * limite. Il les change par son panneau « Pour Google », avec le même geste qu'un texte de la page.
   */
  function envoyerGoogle() {
    var tete = document.head, b = tete && tete.getAttribute("data-bloc"), f = tete && tete.getAttribute("data-repere");
    if (!b || !f || !DONNEES.sources[f]) return;
    var champ = function (chemin) {
      var source = lire(DONNEES.sources[f], chemin), regles = (DONNEES.regles[f] || {})[cleFiche(chemin)];
      return typeof source === "string" && regles ? { chemin: chemin, valeur: source, max: regles.max || 0 } : null;
    };
    var titre = champ("/meta/titre"), description = champ("/meta/description");
    if (titre && description) envoyer("google", { fichier: f, bloc: b, page: pageIci(), titre: titre, description: description });
  }

  /**
   * Pas 6 : l'état d'un bloc réglable, pour le panneau du bloc. Son objet dans son fichier (forme, listes, masque), et
   * pour cette page : l'accent, et « seulement ici » d'un bloc partagé. La source est celle de l'aperçu (main + brouillon).
   */
  function decrireBloc(nom) {
    var d = DONNEES.blocs[nom];
    if (!d || !DONNEES.sources[d.fichier]) return;
    var etat = d.chemin ? lire(DONNEES.sources[d.fichier], d.chemin) : DONNEES.sources[d.fichier];
    if (!etat || typeof etat !== "object") return;
    var page = pageIci(), fp = DONNEES.pages[page], src = fp ? DONNEES.sources[fp] : null;
    var ici = d.partage && src && src.ici && src.ici[nom] ? src.ici[nom] : null;
    envoyer("bloc", { fichier: d.fichier, bloc: nom, page: page, chemin: d.chemin, etat: etat, ici: ici,
      fichierPage: fp || "", accent: src && typeof src.accent === "string" ? src.accent : "" });
  }
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || actif) return;
    var t = e.target;
    if (!t || !t.closest || t.closest("[data-champ]") || t.closest("a[href]") || t.closest("form") || t.closest(".editeur-site-voile")) return;
    var b = t.closest("[data-bloc]");
    if (b && DONNEES.blocs[b.getAttribute("data-bloc")]) decrireBloc(b.getAttribute("data-bloc"));
  });

  envoyer("pret", { page: pageIci(), reperes: reperes, titre: document.title.slice(0, 200) });
  envoyerGoogle();
}
