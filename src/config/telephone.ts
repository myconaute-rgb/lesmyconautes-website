/**
 * Le contrôle de forme du téléphone, obligatoire sur les deux formulaires de demande de substrat (FormulaireDevis,
 * FormulaireGrille ; Florestan, 01/12/2026, brief ops docs/aide_aline/devis_substrat/BRIEF-APPEL-AU-CENTRE.md, D3).
 *
 * 10 à 15 chiffres, un « + » devant au besoin, et les séparateurs qu'on tape d'habitude : espace, point, tiret,
 * parenthèses (« +33 (0)6 12 34 56 78 »). Le navigateur refuse l'envoi sinon et dit pourquoi.
 * Le motif est lu en mode `v` par les navigateurs récents : parenthèses et tiret échappés dans les crochets.
 * Côté serveur, rien n'est obligatoire : n8n garde la demande et remet le numéro en forme (règle 7 du dossier).
 */
export const MOTIF_TELEPHONE = String.raw`[\s.\-\(\)]*\+?(?:[\s.\-\(\)]*[0-9]){10,15}[\s.\-\(\)]*`;
