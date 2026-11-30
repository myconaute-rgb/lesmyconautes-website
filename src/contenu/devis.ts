/**
 * Les phrases du calculateur de devis que le navigateur écrit (projet 08, pas 9, brief rendu/19 § 4.1 et § 4.2).
 *
 * Elles vivent dans contenu/site/partages/devis.json, section « messages », sous des clés fermées. Chaque clé a sa
 * liste de variables {entre accolades} : toutes obligatoires, aucune autre permise (R20). Le script du calculateur
 * (src/scripts/devis-substrat.ts) les remplit dans le navigateur, en texte, avec les valeurs de la base.
 * Aucune donnée dans une phrase (R18, R98) : un nombre suivi de « € », « kg », « jours » ou « semaines » est refusé.
 * Un seul lien, entre crochets, dans les deux phrases des conditions de vente.
 *
 * Ce fichier est lu par le schéma (construction), par verifier.mjs et par le navigateur : aucun import de Node.
 */

/** Les variables de chaque clé, section par section. Une clé absente d'ici : refusée par le schéma. */
export const VARIABLES_DEVIS = {
  choix: {
    aidePalette: ["palette_kg", "demi_palette_kg", "minimum_kg"], bientot: [], surCommande: [], bientotAide: [],
    surCommandeAide: [], poids: ["variete"], demiPalette: [], unePalette: [], kg: [], total: ["kg"],
    totalSousMinimum: ["kg", "minimum_kg"],
  },
  envoi: {
    lignesVides: [], codePostalVide: [], antiRobot: [], envoi: [], champ: [], erreur: [], finTitre: [], finRepli: [],
    finSansCode: [], serveurTitre: [], serveurTexte: [], serveurBouton: [],
  },
  code: {
    sixChiffres: [], verification: [], fauxUn: ["essais"], fauxPlusieurs: ["essais"], perime: [], panne: [],
    renvoye: [], limite: [], mail: [], service: [],
  },
  recalcul: { bouton: [], calcul: [], invalide: [], fini: [], service: [] },
  estimation: {
    titre: [], ligneSacs: ["kg", "quantite", "prix"], ligneKg: ["quantite", "prix"], ligneDelai: ["detail"],
    montant: ["montant"], ligneBientot: [], ligneSurMesure: [], sansMontant: [], emballage: [],
    palettesUn: ["palettes"], palettesPlusieurs: ["palettes"], transport: [], retrait: [], transportEstime: [],
    transportUn: ["departement", "palettes"], transportPlusieurs: ["departement", "palettes"], total: [],
    ttc: ["montant"], programme: ["semaines", "montant"], surMesure: [], surMesureRaison: ["raison"],
    mailEnvoye: [], mailPasEnvoye: [], modifier: [], refaireFois: ["restants"],
    refaireFoisJusqua: ["restants", "quand"], refaireJusqua: ["quand"], dateHeure: ["date", "heure"],
  },
  motifs: { sousMinimum: ["minimum_kg"], bientotSeulement: [], sansPrix: [], transport: [] },
  regles: {
    validite: ["validite_jours"], commande: ["semaines"], modification: ["jours"], confirmation: [],
    cgv: ["version"], cgvSansVersion: [],
  },
} as const satisfies Record<string, Record<string, readonly string[]>>;

export type MessagesDevis = { [S in keyof typeof VARIABLES_DEVIS]: { [K in keyof (typeof VARIABLES_DEVIS)[S]]: string } };

/** Les clés qui portent le lien vers les conditions de vente, entre crochets. */
export const AVEC_LIEN: readonly string[] = ["regles.cgv", "regles.cgvSansVersion"];

/** Longueur maximale d'une phrase du calculateur. */
export const MAX_MESSAGE = 320;

const VARIABLE = /\{([^{}]*)\}/g;

/** Les variables écrites dans une phrase, dans l'ordre. */
export function variablesDe(modele: string): string[] {
  return [...modele.matchAll(VARIABLE)].map((m) => m[1]);
}

/** Pose les valeurs dans la phrase, en texte. Une variable sans valeur reste telle quelle (jamais vue : vérifié). */
export function remplir(modele: string, valeurs: Record<string, string | number> = {}): string {
  return modele.replace(VARIABLE, (tout, nom: string) => (nom in valeurs ? String(valeurs[nom]) : tout));
}

/** Une phrase à lien : ce qui précède, le texte du lien, ce qui suit. */
export function couperLien(phrase: string): [string, string, string] {
  const m = /^([^[\]]*)\[([^[\]]+)\]([^[\]]*)$/.exec(phrase);
  if (!m) throw new Error(`phrase à lien mal formée : « ${phrase} »`);
  return [m[1], m[2], m[3]];
}

/** Un prix ou un chiffre d'engagement écrit dans une phrase (R18, R25) : le chiffre suivi de son unité. */
const DONNEE = /\d[\d\s ,.]*\s*(€|euros?\b|kg\b|jours?\b|semaines?\b|mois\b|heures?\b|minutes?\b)/i;

/** Les fautes d'un jeu de messages : variables (R20), données (R18, R25), liens. Vide = juste. */
export function verifierMessagesDevis(messages: unknown): string[] {
  const erreurs: string[] = [];
  const m = (messages ?? {}) as Record<string, Record<string, unknown>>;
  for (const [section, cles] of Object.entries(VARIABLES_DEVIS)) {
    for (const [cle, attendues] of Object.entries(cles as Record<string, readonly string[]>)) {
      const chemin = `${section}.${cle}`;
      const phrase = m[section]?.[cle];
      if (typeof phrase !== "string") {
        erreurs.push(`${chemin} : phrase absente`);
        continue;
      }
      const trouvees = variablesDe(phrase);
      for (const v of trouvees) {
        if (!attendues.includes(v)) erreurs.push(`${chemin} : variable inconnue ou interdite ici « {${v}} » (R20)`);
      }
      for (const v of attendues) {
        if (!trouvees.includes(v)) erreurs.push(`${chemin} : la variable « {${v}} » manque. Ce chiffre vient des réglages : garde-la`);
      }
      if (new Set(trouvees).size !== trouvees.length) erreurs.push(`${chemin} : une variable écrite deux fois`);
      if (DONNEE.test(phrase.replace(VARIABLE, ""))) {
        erreurs.push(`${chemin} : un prix ou un chiffre d'engagement ne s'écrit pas dans un texte (R18)`);
      }
      if (/[<>]/.test(phrase)) erreurs.push(`${chemin} : signes « < » et « > » refusés`);
      if (AVEC_LIEN.includes(chemin)) {
        try {
          couperLien(phrase);
        } catch {
          erreurs.push(`${chemin} : le lien des conditions de vente se garde, entre crochets [ … ]`);
        }
      } else if (/[[\]]/.test(phrase)) {
        erreurs.push(`${chemin} : pas de lien dans cette phrase`);
      }
    }
  }
  return erreurs;
}
