/**
 * Calculateur de devis de substrat (étape 5 du cadrage, claude_code docs/aide_aline/devis_substrat).
 *
 *   page → api.lesmyconautes.fr/webhook/devis_substrat_* → passerelle (CORS, débit) → n8n → base
 *
 * Contrat des appels : claude_code briefs/fonctionnels/brief_fonctionnel_comptoir_devis_substrat.md § 2.
 * Règles :
 *   - aucun chiffre métier ici : variétés, mentions, palettes, minimum, délais et CGV viennent des variables ;
 *   - aucun prix sans le code reçu par mail ; le code n'est jamais dans une réponse ;
 *   - la demande est gardée côté serveur AVANT le code : quoi qu'il arrive, la page dit « nous allons vous rappeler » ;
 *   - tout texte venu du serveur passe par textContent (jamais innerHTML).
 * Variables introuvables (panne) : on montre le formulaire de demande d'avant (repli), jamais moins bien qu'avant.
 * Les phrases vivent dans contenu/ (devis.json, « messages ») ; leurs variables, dans src/contenu/devis.ts.
 */
import { afficherRepli, lienMailRepli, reportBlocked } from "./contact-form";
import { demande, messages } from "../../contenu/site/partages/devis.json";
import { remplir as t, couperLien, type MessagesDevis } from "../contenu/devis";

// Les phrases : contenu/site/partages/devis.json, section « messages » (pas 9 de l'éditeur, R92). Aucune ici.
const M = messages as MessagesDevis;

const API = "https://api.lesmyconautes.fr/webhook";
/** Le transport d'un retrait : une valeur, pas une phrase (R98 : aucun prix dans contenu/). */
const ZERO_EURO = "0 €";

type Item = { catalogue_id: number; nom: string; disponibilite: string; mentions: string[] };
type Variables = {
  catalogue: Item[];
  palette_kg: number;
  demi_palette_kg: number;
  minimum_kg: number;
  validite_jours: number;
  delai_ferme_jours?: number;
  delai_commande_semaines?: number;
  cgv?: { url?: string; version?: string };
};
type Ligne = {
  catalogue_id: number;
  nom: string;
  statut: string;
  kg?: number;
  kg_demande?: number;
  quantite?: number;
  unite_vente?: string;
  prix_unitaire_ht?: number;
  total_ht?: number;
  delai_a_convenir?: boolean;
};
type Estimation = {
  chiffrable: boolean;
  motifs?: { code: string }[];
  lignes?: Ligne[];
  kg_total?: number;
  retrait?: boolean;
  emballage?: { mode?: string; quantite?: number; total_ht?: number };
  transport?: { mode?: string; departement?: string; palettes?: number; total_ht?: number };
  total_ht?: number;
  total_ttc?: number;
  programme?: { semaines_entre_envois?: number; budget_mois_ht?: number } | null;
  minimum_kg?: number;
  validite_jours?: number;
};
type Reponse = { http: number; data: Record<string, unknown> };

// ── Petits outils ────────────────────────────────────────────────────────────────────────────────────────────
const fmtEur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const fmtNb = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });
const eur = (n: unknown) => (Number.isFinite(Number(n)) ? fmtEur.format(Number(n)) : "?");
const nb = (n: unknown) => (Number.isFinite(Number(n)) ? fmtNb.format(Number(n)) : "?");

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe = "", texte?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}
function heure(iso: unknown): string {
  const d = new Date(String(iso));
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
function dateHeure(iso: unknown): string {
  const d = new Date(String(iso));
  return Number.isNaN(d.getTime())
    ? ""
    : t(M.estimation.dateHeure, { date: d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }), heure: heure(iso) });
}

async function appeler(chemin: string, corps?: unknown): Promise<Reponse> {
  try {
    const r = await fetch(`${API}/${chemin}`, corps === undefined
      ? { method: "GET" }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    let data: Record<string, unknown> = {};
    try {
      data = (await r.json()) ?? {};
    } catch {}
    return { http: r.status, data };
  } catch {
    return { http: 0, data: {} };
  }
}

// Pourquoi une estimation n'est pas chiffrée : le visiteur lit une raison, jamais un code (mêmes mots que le mail).
function motif(e: Estimation): string | null {
  const codes = (e.motifs ?? []).map((m) => String(m?.code));
  for (const c of codes) {
    if (c === "sous_minimum") return t(M.motifs.sousMinimum, { minimum_kg: nb(e.minimum_kg) });
    if (c === "bientot_disponible_seulement") return M.motifs.bientotSeulement;
    if (c === "variete_sans_prix") return M.motifs.sansPrix;
  }
  if (codes.some((c) => c.startsWith("transport_"))) return M.motifs.transport;
  return null; // pas de raison connue : la phrase s'arrête au point
}

// ── Le calculateur ───────────────────────────────────────────────────────────────────────────────────────────
export function wireDevisSubstrat(racine: HTMLElement, repli: HTMLElement | null): void {
  const q = <T extends Element>(s: string) => racine.querySelector<T>(s);
  const chargement = q<HTMLElement>("[data-devis-chargement]")!;
  const form = q<HTMLFormElement>("[data-devis-form]")!;
  const zoneVarietes = q<HTMLElement>("[data-devis-varietes]")!;
  const total = q<HTMLElement>("[data-devis-total]")!;
  const aidePalette = q<HTMLElement>("[data-devis-aide-palette]")!;
  const blocCp = q<HTMLElement>("[data-devis-bloc-cp]")!;
  const coordonnees = q<HTMLElement>("[data-devis-coordonnees]")!;
  const rgpd = q<HTMLElement>("[data-devis-rgpd]")!;
  const envoyer = q<HTMLButtonElement>("[data-devis-envoyer]")!;
  const erreur = q<HTMLElement>("[data-devis-erreur]")!;
  const formCode = q<HTMLFormElement>("[data-devis-code]")!;
  const champCode = q<HTMLInputElement>("#dv-code")!;
  const confirmer = q<HTMLButtonElement>("[data-devis-confirmer]")!;
  const renvoyer = q<HTMLButtonElement>("[data-devis-renvoyer]")!;
  const msgCode = q<HTMLElement>("[data-devis-code-message]")!;
  const resultat = q<HTMLElement>("[data-devis-resultat]")!;
  const fin = q<HTMLElement>("[data-devis-fin]")!;

  let v: Variables | null = null;
  let jeton: string | null = null;
  let mode: "demande" | "recalcul" = "demande";
  let blocages = 0;

  const etapes = [form, formCode, resultat, fin];
  function montrer(etape: HTMLElement): void {
    for (const e of etapes) e.classList.toggle("hidden", e !== etape);
  }
  function defiler(e: HTMLElement): void {
    e.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ── Les variétés (lues en base) ──
  const champsKg = new Map<number, HTMLInputElement>();

  function construireVarietes(vars: Variables): void {
    aidePalette.textContent = t(M.choix.aidePalette, {
      palette_kg: nb(vars.palette_kg), demi_palette_kg: nb(vars.demi_palette_kg), minimum_kg: nb(vars.minimum_kg),
    });
    zoneVarietes.replaceChildren();
    for (const it of vars.catalogue) {
      const bientot = it.disponibilite === "coming_soon";
      const ligne = el("div", `grid gap-3 sm:grid-cols-[1fr_auto] items-center bg-page p-4 ${bientot ? "opacity-90" : ""}`);
      const gauche = el("div");
      const titre = el("div", "flex flex-wrap items-center gap-2");
      titre.append(el("span", "font-title text-lg text-cacao leading-tight", it.nom));
      const badges: string[] = [];
      if (bientot) badges.push(M.choix.bientot);
      if (it.disponibilite === "on_order") badges.push(M.choix.surCommande);
      for (const m of it.mentions ?? []) if (m) badges.push(String(m));
      for (const b of badges) titre.append(el("span", "px-2.5 py-1 bg-lilas text-brun text-xs font-medium", b));
      gauche.append(titre);
      if (bientot) gauche.append(el("p", "text-xs text-brun/70 mt-1", M.choix.bientotAide));
      else if (it.disponibilite === "on_order") gauche.append(el("p", "text-xs text-brun/70 mt-1", M.choix.surCommandeAide));

      const droite = el("div", "flex flex-wrap items-center gap-2");
      const input = el("input", "w-24 px-3 py-2.5 rounded-btn bg-ivoire border border-brun/15 focus:border-anis focus:outline-none text-sm text-right");
      input.type = "number";
      input.min = "0";
      input.step = "1";
      input.inputMode = "numeric";
      input.placeholder = "0";
      input.id = `dv-kg-${it.catalogue_id}`;
      input.name = `kg_${it.catalogue_id}`;
      const lab = el("label", "sr-only", t(M.choix.poids, { variete: it.nom }));
      lab.htmlFor = input.id;
      const raccourcis: [string, number][] = [
        [M.choix.demiPalette, Number(vars.demi_palette_kg)],
        [M.choix.unePalette, Number(vars.palette_kg)],
      ];
      const boutons: HTMLButtonElement[] = [];
      for (const [texte, kg] of raccourcis) {
        if (!(kg > 0)) continue;
        const b = el("button", "px-3 py-2 rounded-btn border border-cacao/40 text-cacao text-xs font-semibold hover:bg-cacao/10 aria-pressed:bg-cacao aria-pressed:text-page transition-colors", texte);
        b.type = "button";
        b.setAttribute("aria-pressed", "false");
        b.dataset.kg = String(kg);
        b.addEventListener("click", () => {
          input.value = input.value === String(kg) ? "" : String(kg);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        });
        boutons.push(b);
      }
      input.addEventListener("input", () => {
        for (const b of boutons) b.setAttribute("aria-pressed", String(input.value === b.dataset.kg));
        majTotal();
      });
      droite.append(...boutons, lab, input, el("span", "text-sm", M.choix.kg));
      ligne.append(gauche, droite);
      zoneVarietes.append(ligne);
      champsKg.set(it.catalogue_id, input);
    }
    majTotal();
  }

  function lignesSaisies(): { catalogue_id: number; kg: number; nom: string }[] {
    const out: { catalogue_id: number; kg: number; nom: string }[] = [];
    for (const it of v?.catalogue ?? []) {
      const kg = Number(champsKg.get(it.catalogue_id)?.value || 0);
      if (Number.isFinite(kg) && kg > 0) out.push({ catalogue_id: it.catalogue_id, kg, nom: it.nom });
    }
    return out;
  }

  function majTotal(): void {
    if (!v) return;
    const chiffrables = new Set(v.catalogue.filter((i) => i.disponibilite !== "coming_soon").map((i) => i.catalogue_id));
    const kg = lignesSaisies().filter((l) => chiffrables.has(l.catalogue_id)).reduce((s, l) => s + l.kg, 0);
    if (kg <= 0) {
      total.textContent = "";
      return;
    }
    total.textContent = kg < v.minimum_kg
      ? t(M.choix.totalSousMinimum, { kg: nb(kg), minimum_kg: nb(v.minimum_kg) })
      : t(M.choix.total, { kg: nb(kg) });
  }

  const retrait = () => form.querySelector<HTMLInputElement>('input[name="livraison"]:checked')?.value === "retrait";
  form.querySelectorAll<HTMLInputElement>('input[name="livraison"]').forEach((r) =>
    r.addEventListener("change", () => blocCp.classList.toggle("hidden", retrait())),
  );
  const valeur = (nom: string) => (form.elements.namedItem(nom) as HTMLInputElement | null)?.value?.trim() ?? "";

  // ── Erreurs par champ ──
  function effacerErreurs(): void {
    erreur.classList.add("hidden");
    racine.querySelectorAll<HTMLElement>("[data-devis-erreur-champ]").forEach((e) => e.classList.add("hidden"));
  }
  function erreurChamp(champ: string, message: string): void {
    const zone = racine.querySelector<HTMLElement>(`[data-devis-erreur-champ="${CSS.escape(champ)}"]`);
    if (zone) {
      zone.textContent = message;
      zone.classList.remove("hidden");
      const saisie = champ === "lignes" ? zoneVarietes.querySelector("input") : form.querySelector(`[name="${CSS.escape(champ)}"]`);
      (saisie as HTMLElement | null)?.focus();
    } else {
      erreurGenerale(message);
    }
  }
  function erreurGenerale(message: string): void {
    erreur.textContent = message;
    erreur.classList.remove("hidden");
  }

  function finSansCode(titre: string, texte: string): void {
    fin.replaceChildren(el("h3", "font-title text-2xl text-cacao", titre), el("p", "text-sm leading-relaxed", texte));
    montrer(fin);
    defiler(fin);
  }

  // Rien n'a pu être gardé (serveur injoignable) : la demande part par la messagerie du visiteur, déjà écrite.
  function repliMessagerie(): void {
    const lien = el("a", "inline-flex items-center my-2 px-6 py-3 rounded-btn bg-cacao text-page text-sm font-semibold tracking-wide hover:bg-cacao/90 transition-colors", M.envoi.serveurBouton);
    lien.href = lienMailRepli(form);
    erreur.replaceChildren(
      el("strong", "block", M.envoi.serveurTitre),
      el("span", "block", M.envoi.serveurTexte),
      lien,
    );
    erreur.classList.remove("hidden");
  }

  function corpsCalcul() {
    const sem = Number(valeur("semaines_entre_envois"));
    return {
      lignes: lignesSaisies(),
      code_postal: retrait() ? null : valeur("code_postal"),
      retrait: retrait(),
      semaines_entre_envois: Number.isInteger(sem) ? sem : 0,
    };
  }
  function verifierSaisie(): boolean {
    if (!lignesSaisies().length) {
      erreurChamp("lignes", M.envoi.lignesVides);
      return false;
    }
    if (!retrait() && !valeur("code_postal")) {
      erreurChamp("code_postal", M.envoi.codePostalVide);
      return false;
    }
    return true;
  }

  function occupe(b: HTMLButtonElement, texte: string | null): void {
    if (texte) {
      b.dataset.texte = b.textContent ?? "";
      b.textContent = texte;
      b.disabled = true;
    } else {
      b.textContent = b.dataset.texte ?? b.textContent;
      b.disabled = false;
    }
  }

  // ── Mode de l'étape 1 : demande (coordonnées, anti-robot) ou recalcul (adresse déjà confirmée) ──
  function passerEn(m: "demande" | "recalcul"): void {
    mode = m;
    coordonnees.classList.toggle("hidden", m === "recalcul");
    rgpd.classList.toggle("hidden", m === "recalcul");
    envoyer.textContent = m === "recalcul" ? M.recalcul.bouton : demande.envoyer;
  }

  // ── Étape 1 : envoyer la demande ──
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    effacerErreurs();
    if (form.querySelector<HTMLInputElement>("[data-honeypot]")?.value) return;
    if (!verifierSaisie()) return;
    if (mode === "recalcul") return recalculer(envoyer);

    const tokenCf = form.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]')?.value?.trim();
    if (!tokenCf) {
      blocages += 1;
      reportBlocked("devis_substrat", blocages);
      if (blocages >= 2) afficherRepli(erreur, form);
      else erreurGenerale(M.envoi.antiRobot);
      return;
    }

    occupe(envoyer, M.envoi.envoi);
    const corps = {
      action: "demander",
      nom: valeur("nom"),
      email: valeur("email"),
      telephone: valeur("telephone"),
      etablissement: valeur("etablissement") || null,
      message: valeur("message") || null,
      ...corpsCalcul(),
      "cf-turnstile-response": tokenCf,
      website: form.querySelector<HTMLInputElement>("[data-honeypot]")?.value ?? "",
    };
    const r = await appeler("devis_substrat_demande", corps);
    occupe(envoyer, null);
    // Un jeton anti-robot ne sert qu'une fois.
    (window as unknown as { turnstile?: { reset: () => void } }).turnstile?.reset();

    const d = r.data;
    if (r.http === 200 && d.ok === true) {
      if (!d.jeton) return; // piège à robots : réponse muette
      jeton = String(d.jeton);
      if (d.code_envoye === true) {
        q<HTMLElement>("[data-devis-email-affiche]")!.textContent = corps.email;
        q<HTMLElement>("[data-devis-expire]")!.textContent = heure(d.expire_a);
        msgCode.classList.add("hidden");
        champCode.value = "";
        montrer(formCode);
        defiler(formCode);
        champCode.focus();
      } else if (d.motif === "repli") {
        finSansCode(M.envoi.finTitre, M.envoi.finRepli);
      } else {
        finSansCode(M.envoi.finTitre, M.envoi.finSansCode);
      }
      return;
    }
    if (r.http === 400 && d.error === "invalide" && typeof d.champ === "string") {
      return erreurChamp(d.champ, String(d.message ?? M.envoi.champ));
    }
    if (r.http === 0 || r.http === 503 || r.http >= 500) return repliMessagerie();
    erreurGenerale(typeof d.message === "string" ? d.message : M.envoi.erreur);
  });

  // ── Étape 2 : le code ──
  formCode.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const code = champCode.value.replace(/\D/g, "");
    if (code.length !== 6) return messageCode(M.code.sixChiffres, true);
    occupe(confirmer, M.code.verification);
    const r = await appeler("devis_substrat_code", { action: "confirmer", jeton, code });
    occupe(confirmer, null);
    const d = r.data;
    if (r.http === 200 && d.status === "ok") {
      if (d.variables && typeof d.variables === "object") v = { ...(v as Variables), ...(d.variables as Variables) };
      return afficherEstimation(d.estimation as Estimation, {
        mail: d.mail_envoye === true,
        jusqua: d.recalcul_jusqu_a,
      });
    }
    if (r.http === 200 && d.status === "wrong") {
      const n = Number(d.essais_restants);
      return messageCode(t(n > 1 ? M.code.fauxPlusieurs : M.code.fauxUn, { essais: nb(n) }), true);
    }
    if (r.http === 200 && d.status === "dead") {
      return messageCode(M.code.perime, true);
    }
    messageCode(typeof d.message === "string" ? d.message : M.code.panne, true);
  });

  function messageCode(texte: string, alerte: boolean): void {
    msgCode.textContent = texte;
    msgCode.className = `text-sm font-semibold ${alerte ? "text-terracotta" : "text-anis"}`;
  }

  renvoyer.addEventListener("click", async () => {
    occupe(renvoyer, M.envoi.envoi);
    const r = await appeler("devis_substrat_demande", { action: "renvoyer", jeton });
    occupe(renvoyer, null);
    const d = r.data;
    if (r.http === 200 && d.ok === true && d.code_envoye === true) {
      q<HTMLElement>("[data-devis-expire]")!.textContent = heure(d.expire_a);
      champCode.value = "";
      champCode.focus();
      return messageCode(M.code.renvoye, false);
    }
    if (r.http === 200 && d.motif === "deja_confirmee") {
      passerEn("recalcul");
      return recalculer(renvoyer);
    }
    if (r.http === 200 && typeof d.motif === "string" && d.motif.startsWith("limite")) {
      return messageCode(M.code.limite, true);
    }
    if (r.http === 200 && d.motif === "mail") {
      return messageCode(M.code.mail, true);
    }
    messageCode(typeof d.message === "string" ? d.message : M.code.service, true);
  });

  q<HTMLButtonElement>("[data-devis-retour]")!.addEventListener("click", () => {
    jeton = null;
    passerEn("demande");
    montrer(form);
    defiler(form);
  });

  // ── Recalcul (adresse confirmée, sans nouveau code) ──
  async function recalculer(b: HTMLButtonElement): Promise<void> {
    occupe(b, M.recalcul.calcul);
    const r = await appeler("devis_substrat_code", { action: "recalculer", jeton, ...corpsCalcul() });
    occupe(b, null);
    const d = r.data;
    if (r.http === 200 && d.status === "ok") {
      return afficherEstimation(d.estimation as Estimation, { restants: d.recalculs_restants, jusqua: d.recalcul_jusqu_a });
    }
    montrer(form);
    if (r.http === 200 && d.status === "invalide") {
      return erreurGenerale(M.recalcul.invalide);
    }
    if (r.http === 200 && ["expire", "limite", "non_confirmee", "dead"].includes(String(d.status))) {
      jeton = null;
      passerEn("demande");
      return erreurGenerale(M.recalcul.fini);
    }
    erreurGenerale(M.recalcul.service);
  }

  // ── Étape 3 : l'estimation ──
  function afficherEstimation(e: Estimation, info: { mail?: boolean; restants?: unknown; jusqua?: unknown }): void {
    const vars = v as Variables;
    const blocs: HTMLElement[] = [];
    const titre = el("h3", "font-title text-2xl text-cacao focus:outline-none", M.estimation.titre);
    titre.tabIndex = -1;
    blocs.push(titre);

    const table = el("div", "grid gap-0 bg-page");
    const rangee = (gauche: string, detail: string, droite: string, fort = false) => {
      const r = el("div", `grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-4 py-3 border-b border-brun/10 ${fort ? "font-semibold" : ""}`);
      const g = el("div");
      g.append(el("div", "text-sm", gauche));
      if (detail) g.append(el("div", "text-xs text-brun/70", detail));
      r.append(g, el("div", "text-sm text-right whitespace-nowrap", droite));
      table.append(r);
    };

    for (const l of e.lignes ?? []) {
      if (l.statut === "chiffree") {
        const detail = l.unite_vente === "sac"
          ? t(M.estimation.ligneSacs, { kg: nb(l.kg), quantite: nb(l.quantite), prix: eur(l.prix_unitaire_ht) })
          : t(M.estimation.ligneKg, { quantite: nb(l.quantite), prix: eur(l.prix_unitaire_ht) });
        rangee(l.nom, l.delai_a_convenir ? t(M.estimation.ligneDelai, { detail }) : detail,
          e.chiffrable ? t(M.estimation.montant, { montant: eur(l.total_ht) }) : "");
      } else if (l.statut === "bientot_disponible") {
        rangee(l.nom, M.estimation.ligneBientot, M.estimation.sansMontant);
      } else {
        rangee(l.nom, M.estimation.ligneSurMesure, M.estimation.sansMontant);
      }
    }

    if (e.chiffrable) {
      if (e.emballage && e.emballage.mode !== "retrait" && Number(e.emballage.quantite) > 0) {
        const n = Number(e.emballage.quantite);
        rangee(M.estimation.emballage, t(n > 1 ? M.estimation.palettesPlusieurs : M.estimation.palettesUn, { palettes: nb(n) }),
          t(M.estimation.montant, { montant: eur(e.emballage.total_ht) }));
      }
      if (e.retrait) rangee(M.estimation.transport, M.estimation.retrait, ZERO_EURO);
      else if (e.transport) {
        const n = Number(e.transport.palettes);
        rangee(M.estimation.transportEstime,
          t(n > 1 ? M.estimation.transportPlusieurs : M.estimation.transportUn, { departement: e.transport.departement ?? "?", palettes: nb(n) }),
          t(M.estimation.montant, { montant: eur(e.transport.total_ht) }));
      }
      blocs.push(table);
      const tot = el("div", "flex flex-wrap items-baseline justify-between gap-2 px-4");
      tot.append(el("span", "font-title text-xl text-cacao", M.estimation.total));
      const montants = el("span", "text-right");
      montants.append(el("span", "block font-title text-3xl text-anis", t(M.estimation.montant, { montant: eur(e.total_ht) })),
        el("span", "block text-xs text-brun/70", t(M.estimation.ttc, { montant: eur(e.total_ttc) })));
      tot.append(montants);
      blocs.push(tot);
      const p = e.programme;
      if (p && Number(p.semaines_entre_envois) > 0) {
        blocs.push(el("p", "text-sm px-4", t(M.estimation.programme, { semaines: nb(p.semaines_entre_envois), montant: eur(p.budget_mois_ht) })));
      }
    } else {
      const raison = motif(e);
      blocs.push(el("p", "text-sm leading-relaxed", raison ? t(M.estimation.surMesureRaison, { raison }) : M.estimation.surMesure));
      if ((e.lignes ?? []).length) blocs.push(table);
    }

    // Les règles qui comptent, toutes tirées des variables (rien d'écrit en dur).
    const regles = el("ul", "text-sm text-brun/90 leading-relaxed list-disc pl-5 grid gap-1");
    if (e.chiffrable) {
      regles.append(el("li", "", t(M.regles.validite, { validite_jours: nb(e.validite_jours ?? vars.validite_jours) })));
    }
    if (vars.delai_commande_semaines) regles.append(el("li", "", t(M.regles.commande, { semaines: nb(vars.delai_commande_semaines) })));
    if (vars.delai_ferme_jours) regles.append(el("li", "", t(M.regles.modification, { jours: nb(vars.delai_ferme_jours) })));
    regles.append(el("li", "", M.regles.confirmation));
    if (vars.cgv?.url) {
      const li = el("li");
      const [avant, lien, apres] = couperLien(vars.cgv.version ? t(M.regles.cgv, { version: vars.cgv.version }) : M.regles.cgvSansVersion);
      const a = el("a", "underline hover:text-violet", lien);
      a.href = vars.cgv.url;
      li.append(avant, a, apres);
      regles.append(li);
    }
    blocs.push(regles);

    if (info.mail !== undefined) {
      blocs.push(el("p", "text-sm font-semibold", info.mail
        ? M.estimation.mailEnvoye
        : M.estimation.mailPasEnvoye));
    }

    // Refaire le calcul sans nouveau code (24 h, quelques fois).
    const pied = el("div", "flex flex-wrap items-center gap-3 border-t border-brun/10 pt-4");
    const modifier = el("button", "inline-flex items-center justify-center px-5 py-3 rounded-btn border-2 border-cacao text-cacao text-sm font-semibold tracking-wide hover:bg-cacao/10 transition-colors", M.estimation.modifier);
    modifier.type = "button";
    modifier.addEventListener("click", () => {
      passerEn("recalcul");
      effacerErreurs();
      montrer(form);
      defiler(form);
    });
    pied.append(modifier);
    const quand = dateHeure(info.jusqua);
    const restants = Number(info.restants);
    const aide = Number.isFinite(restants)
      ? (quand ? t(M.estimation.refaireFoisJusqua, { restants: nb(restants), quand }) : t(M.estimation.refaireFois, { restants: nb(restants) }))
      : quand ? t(M.estimation.refaireJusqua, { quand }) : "";
    if (aide) pied.append(el("span", "text-xs text-brun/70", aide));
    blocs.push(pied);

    resultat.replaceChildren(...blocs);
    montrer(resultat);
    defiler(resultat);
    titre.focus({ preventScroll: true });
  }

  // ── Ouverture : charger les variables (aucun prix) ──
  (async () => {
    const r = await appeler("devis_substrat_variables");
    const vars = r.data.variables as Variables | undefined;
    if (r.http === 200 && r.data.ok === true && vars && Array.isArray(vars.catalogue) && vars.catalogue.length) {
      v = vars;
      construireVarietes(vars);
      chargement.remove();
      passerEn("demande");
      montrer(form);
      return;
    }
    // Panne : le formulaire d'avant, avec son anti-robot rendu à la demande.
    racine.classList.add("hidden");
    if (repli) {
      repli.classList.remove("hidden");
      const zone = repli.querySelector<HTMLElement>("[data-turnstile-repli]");
      const cle = document.querySelector<HTMLElement>(".cf-turnstile")?.dataset.sitekey;
      // Le script de Turnstile peut arriver après la panne : on attend jusqu'à 15 s.
      let essais = 0;
      const rendre = () => {
        const ts = (window as unknown as { turnstile?: { render: (e: HTMLElement, o: object) => void } }).turnstile;
        if (zone && cle && ts) ts.render(zone, { sitekey: cle, theme: "light" });
        else if (zone && cle && ++essais < 30) setTimeout(rendre, 500);
      };
      rendre();
    }
  })();
}
