// Banc d'essai du script d'édition (projet 08, pas 3). Sur le Beelink (Playwright 1.61.1) : copier une construction
// d'aperçu (APERCU_BASE=/site/apercu/), puis « node servir.mjs <aperçu> 4399 » et « node essai.mjs 4399 ».
// Le script d'édition dans un cadre, par Chromium (Beelink). node essai.mjs [port]
import { chromium } from "/home/florestan/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs";
const port = process.argv[2] ?? "4399";
const B = `http://127.0.0.1:${port}`;
const res = [];
const ok = (nom, cond, vu = "") => { res.push({ nom, ok: !!cond, vu }); console.log(`${cond ? "✓" : "✗"} ${nom}${vu ? " — " + vu : ""}`); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1280, height: 900 } });
await c.route((u) => !u.href.startsWith(B), (r) => r.abort());
const page = await c.newPage();
const consoleCadre = [];
page.on("console", (m) => consoleCadre.push(m.text()));
let dialogue = false;
page.on("dialog", (d) => { dialogue = true; d.dismiss(); });
await page.goto(`${B}/cadre.html`);
const journal = () => page.evaluate(() => window.journal);
const attendre = async (pred, ms = 5000) => { const t = Date.now(); while (Date.now() - t < ms) { const j = await journal(); const x = j.find(pred); if (x) return x; await pause(100); } return null; };
const vider = () => page.evaluate(() => { window.journal.length = 0; });

const pret = await attendre((m) => m.type === "pret");
ok("le cadre dit « pret », avec la page et ses repères", pret && pret.page === "/" && pret.reperes > 10, JSON.stringify(pret));
const fr = page.frame({ url: /\/site\/apercu\/$/ });
const etat = await fr.evaluate(() => window.__editionSite);
ok("le script est chargé, en mode cadre", etat.cadre === true && etat.version === 3, JSON.stringify(etat));

const champ = (ch) => fr.locator(`[data-champ="${ch}"]`);
const Q = "/rubriques/@conservation/questions/@congeler/question";
const R = "/rubriques/@conservation/questions/@congeler/reponse";
const H = "/rubriques/@retrait/questions/@hors-zone/reponse";

// Survol
await champ(Q).scrollIntoViewIfNeeded();
await champ(Q).hover();
const contour = await champ(Q).evaluate((e) => getComputedStyle(e).outlineStyle);
ok("survol d'un texte de la FAQ : pointillé", contour === "dashed", contour);
const autre = fr.locator("h1").first();
await autre.hover();
const contourAutre = await autre.evaluate((e) => getComputedStyle(e).outlineStyle);
ok("survol d'un texte hors FAQ : rien", contourAutre === "none", contourAutre);

// Formulaires
const form = await fr.evaluate(() => {
  const f = document.querySelector("form");
  return f ? { voile: !!f.parentElement.querySelector(".editeur-site-voile"), texte: f.parentElement.textContent.includes("Formulaire inactif dans l'aperçu"), desactives: [...f.elements].every((x) => x.disabled) } : null;
});
ok("le formulaire est grisé, avec sa phrase, champs désactivés", form && form.voile && form.texte && form.desactives, JSON.stringify(form));

// Choisir la question : la question s'ouvre, « choisi » part avec la source exacte
await vider();
await champ(Q).click();
const choisiQ = await attendre((m) => m.type === "choisi");
const ouvert = await champ(Q).evaluate((e) => e.closest("details").open);
ok("clic sur une question : « choisi », sur place, valeur = la source", choisiQ && choisiQ.surPlace && choisiQ.valeur === "Puis-je les congeler ?" && choisiQ.fichier === "site/partages/faq.json" && choisiQ.max === 120, JSON.stringify(choisiQ));
ok("la question s'ouvre (sa réponse se voit)", ouvert === true);
ok("le champ est modifiable sur place", (await champ(Q).getAttribute("contenteditable")) === "true");

// Entrée et Ctrl+B dans une question (ni lignes ni gras)
await page.keyboard.press("End");
await page.keyboard.press("Enter");
await page.keyboard.press("Control+b");
await page.keyboard.type("x");
const htmlQ = await champ(Q).innerHTML();
ok("question : Entrée n'ajoute pas de ligne, Ctrl+B ne met pas de gras", !/<br|<strong|<b>/.test(htmlQ), htmlQ);
const ouvertApres = await champ(Q).evaluate((e) => e.closest("details").open);
ok("taper (espace, Entrée) dans la question ne la ferme pas", ouvertApres === true);
await page.keyboard.press("Backspace");
await pause(1000);

// La réponse : taper, « frappe » à chaque touche, « saisie » 0,8 s après
await vider();
await champ(R).click();
const choisiR = await attendre((m) => m.type === "choisi" && m.chemin === R);
await page.keyboard.press("Control+End");
await page.keyboard.type(" Bon appétit.");
await pause(200);
const frappes = (await journal()).filter((m) => m.type === "frappe").length;
console.log("  types reçus : " + (await journal()).map((m) => m.type).join(","));
ok("chaque frappe envoie « frappe » (compteur)", frappes >= 10, `${frappes} frappes`);
const saisie = await attendre((m) => m.type === "saisie", 3000);
ok("« saisie » 0,8 s après la dernière frappe : avant = source, après = avant + le texte tapé", saisie && saisie.avant === choisiR.valeur && saisie.apres === choisiR.valeur + " Bon appétit.", saisie ? saisie.apres.slice(-40) : "rien");
const nSaisies = (await journal()).filter((m) => m.type === "saisie").length;
ok("une seule saisie pour une rafale de frappes", nSaisies === 1, String(nSaisies));

// Un refus : le champ revient à sa dernière valeur valable
await pause(400);
await vider();
await page.keyboard.type(" 2 €");
const s2 = await attendre((m) => m.type === "saisie", 3000);
await pause(600);
const apresRefus = await champ(R).evaluate((e) => e.textContent.trim());
ok("refusé (« 2 € ») : le champ revient à la dernière valeur valable", s2 && apresRefus.endsWith("Bon appétit.") && !apresRefus.includes("€"), apresRefus.slice(-30));

// <script> tapé : du texte
await vider();
await page.keyboard.type(" <script>alert(1)</script>");
const s3 = await attendre((m) => m.type === "saisie", 3000);
await pause(400);
ok("<script> tapé : envoyé comme texte, jamais exécuté", s3 && s3.apres.endsWith("<script>alert(1)</script>") && !dialogue && (await champ(R).locator("script").count()) === 0);

// Coller depuis un traitement de texte
await vider();
await page.keyboard.press("Control+End");
await fr.evaluate(() => {
  const dt = new DataTransfer();
  dt.setData("text/html", ' <b>gras</b> et <i>penché</i> <a href="https://exemple.invalid">lien</a><script>alert(2)</script><span style="color:red">rouge</span>');
  dt.setData("text/plain", " gras et penché lien rouge");
  document.activeElement.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
});
const s4 = await attendre((m) => m.type === "saisie", 3000);
ok("coller : gras et italique gardés, lien, script et couleur retirés", s4 && /\*\*gras\*\* et \*penché\* lienrouge$/.test(s4.apres) && !dialogue, s4 ? s4.apres.slice(-50) : "rien");

// Échap : sortie
await vider();
await page.keyboard.press("Escape");
const sortie = await attendre((m) => m.type === "sortie");
ok("Échap : le champ est quitté (« sortie »)", sortie && (await champ(R).getAttribute("contenteditable")) === null);

// Une réponse avec deux liens : îlots, et la source garde les liens
await vider();
const QH = "/rubriques/@retrait/questions/@hors-zone/question";
await champ(QH).scrollIntoViewIfNeeded();
await champ(QH).click();
await page.keyboard.press("Escape");
await champ(H).click();
const choisiH = await attendre((m) => m.type === "choisi" && m.chemin === H);
const ilots = await champ(H).evaluate((e) => [...e.querySelectorAll("a")].map((a) => `${a.getAttribute("contenteditable")}:${a.getAttribute("data-cible")}`));
ok("les liens d'une réponse sont des îlots non modifiables", choisiH && choisiH.surPlace && ilots.length === 2 && ilots.every((x) => x.startsWith("false:")), ilots.join(" "));
await page.keyboard.press("Control+End");
await page.keyboard.type(" Merci.");
const s5 = await attendre((m) => m.type === "saisie", 3000);
ok("la saisie garde les liens dans la source", s5 && s5.apres === choisiH.valeur + " Merci." && s5.apres.includes("[Pour de Bon](externe:pour-de-bon)"), s5 ? s5.apres.slice(-80) : "rien");
// Clic sur un lien dans le texte : choisit, ne navigue pas
await vider();
await champ(H).locator("a").first().click();
await pause(500);
ok("clic sur un lien dans un texte : on reste sur la page", page.frames().some((x) => /\/site\/apercu\/$/.test(x.url())) && !(await journal()).some((m) => m.type === "lien"));

// Messages d'ailleurs : ignorés
await vider();
const avantIntrus = await champ(H).innerHTML();
const intrus = page.frame({ url: /intrus\.html$/ });
await intrus.evaluate((ch) => window.frappe({ source: "editeur-site", v: 1, type: "valeur", chemin: ch, valeur: "PIRATÉ", refuse: true }), H);
await fr.evaluate((ch) => window.postMessage({ source: "editeur-site", v: 1, type: "valeur", chemin: ch, valeur: "PIRATÉ", refuse: true }, "*"), H);
await page.evaluate((ch) => document.getElementById("f").contentWindow.postMessage({ source: "editeur-site", v: 1, type: "valeur", chemin: ch, valeur: 5, refuse: true }, location.origin), H);
await pause(400);
ok("un message d'un autre cadre, du cadre lui-même ou hors schéma : ignoré", (await champ(H).innerHTML()) === avantIntrus);

// Lien interne hors texte : le module change de page
await page.keyboard.press("Escape");
await vider();
const lienPros = fr.locator('a[href="/pros"]').first();
await lienPros.scrollIntoViewIfNeeded();
await lienPros.click();
const lien = await attendre((m) => m.type === "lien");
ok("un lien interne envoie « lien » au module", lien && lien.chemin === "/pros", JSON.stringify(lien));
const pretPros = await attendre((m) => m.type === "pret" && m.page === "/pros", 8000);
ok("le module change de page ; le cadre dit « pret » sur /pros", !!pretPros, JSON.stringify(pretPros));

// Hors cadre : rien de visible (les captures public contre aperçu restent au pixel)
const seule = await c.newPage();
await seule.goto(`${B}/site/apercu/`);
const horsCadre = await seule.evaluate(() => ({ cadre: window.__editionSite.cadre, style: [...document.querySelectorAll("style")].some((s) => s.textContent.includes("editeur-site")), voile: !!document.querySelector(".editeur-site-voile") }));
ok("page ouverte seule : aucun style, aucun voile", horsCadre.cadre === false && !horsCadre.style && !horsCadre.voile, JSON.stringify(horsCadre));

// R86 : sandbox="allow-scripts" seul
const stricte = await c.newPage();
const consoleStricte = [];
stricte.on("console", (m) => consoleStricte.push(m.text()));
stricte.on("pageerror", (e) => consoleStricte.push("erreur : " + e.message));
await stricte.goto(`${B}/cadre.html?sandbox=allow-scripts`);
await pause(3000);
const jStricte = await stricte.evaluate(() => window.journal);
const fS = stricte.frames().find((x) => /\/site\/apercu\/$/.test(x.url()));
let polices = "?";
try { polices = await fS.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").length + " chargées / " + document.fonts.size); } catch (e) { polices = "illisible : " + e.message.slice(0, 80); }
console.log(`R86 sandbox="allow-scripts" seul : messages reçus ${jStricte.length} (${jStricte.map((m) => m.type + "@" + m.origine).join(", ")}), polices ${polices}`);
console.log("  console : " + consoleStricte.slice(0, 6).join(" | ").slice(0, 600));
res.push({ nom: "R86 (observation)", ok: true, vu: { messages: jStricte.map((m) => m.type + "@" + m.origine), polices, console: consoleStricte.slice(0, 6) } });

console.log(`\n${res.filter((r) => r.ok).length}/${res.length} passés`);
console.log("console du cadre (extrait) : " + consoleCadre.filter((t) => !/éditeur/.test(t)).slice(0, 5).join(" | "));
await b.close();
process.exit(res.every((r) => r.ok) ? 0 : 1);
