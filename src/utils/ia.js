import { auth } from '../firebase'
import { LANGUE } from '../langue'
import { avertir } from './dire'
import { exemple, TICKET_EXEMPLE, TRADUCTION_EXEMPLE, CONTROLE_EXEMPLE, BAGAGES_EXEMPLE, IDEES_EXEMPLE, dicteeExemple } from './exemple'
import { sansAccents } from './base'
import { REGIMES } from '../ecrans/Organisation'

// ─── erreursIA ──────────────────────────────────────────────────────────

// Pourquoi l'IA n'a pas répondu, dit simplement. Le mot entre parenthèses aide à dépanner.
export const PANNES_IA = {
  EXEMPLE: "C'est un séjour exemple : l'IA t'attend dans le tien, une fois ton compte créé.",
  LIMITE_JOUR: "Tu as utilisé toutes tes demandes à l'IA pour aujourd'hui (30). Reviens demain.",
  CONNEXION: 'Ta connexion a expiré. Recharge la page puis réessaie.',
  SANS_CLE: "L'IA n'est pas branchée sur le site : il manque sa clé Google. (SANS_CLE)",
  CLE: "Google refuse la clé de l'IA du site : il faut la remplacer. (CLE)",
  VERIFICATION: "Google demande une vérification avant de laisser marcher l'IA du site. (VERIFICATION)",
  QUOTA: "L'IA a trop servi pour le moment. Réessaie dans une minute, ou demain si ça continue. (QUOTA)",
  LENT: "L'IA met trop de temps à répondre. Réessaie avec moins de choses à la fois. (LENT)",
  FOND: "L'IA n'a pas démarré sur le serveur. Réessaie dans une minute. (FOND)",
  OCCUPE: "L'IA est débordée. Réessaie dans une minute. (OCCUPE)",
}
export const panneIA = code => PANNES_IA[code] || `L'IA n'a pas pu répondre. Réessaie dans une minute. (${code || 'SERVEUR'})`

// ─── demandeIA ──────────────────────────────────────────────────────────

const pause = ms => new Promise(ok => setTimeout(ok, ms))
const appelle = async (url, options = {}) => {
  const r = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser?.getIdToken()}` } })
  try { return await r.json() } catch { return { error: `SERVEUR ${r.status}` } }
}

// Envoie une demande à l'IA, puis revient voir jusqu'à ce qu'elle ait fini. Renvoie { ok, ... } ou { error }.
export async function demandeIA(fonction, demande) {
  if (exemple.actif) {
    await pause(1200)
    if (!demande.exemple) return { error: 'EXEMPLE' }
    if (demande.exemple === 'ticket') return { ok: true, ticket: TICKET_EXEMPLE }
    if (demande.exemple === 'traduction') return { ok: true, traduction: TRADUCTION_EXEMPLE }
    if (demande.exemple === 'controle') return { ok: true, data: CONTROLE_EXEMPLE }
    avertir("Exemple de réponse. Dans ton séjour, l'IA cherche d'après ta demande.")
    return { ok: true, data: demande.exemple === 'bagages' ? BAGAGES_EXEMPLE : demande.exemple === 'dictee' ? dicteeExemple() : IDEES_EXEMPLE }
  }
  let r
  try { r = await appelle(`/.netlify/functions/${fonction}`, { method: 'POST', body: JSON.stringify({ ...demande, langue: LANGUE }) }) } catch { return { error: 'RESEAU' } }
  if (!r.travail) return r
  const url = `/.netlify/functions/ia-suite?id=${r.travail}`
  const debut = Date.now()
  let rates = 0, force = false
  while (Date.now() - debut < 220000) {
    await pause(Date.now() - debut < 20000 ? 1500 : 3000)
    // Toujours en attente après 12 s : le travail de fond n'a pas démarré, on demande une réponse directe
    const direct = !force && r.etat === 'attente' && Date.now() - debut > 12000
    try { r = await appelle(url, direct ? { method: 'POST' } : {}) } catch { r = { error: 'RESEAU' } }
    if (direct) force = true
    if (r.etat) { rates = 0; continue }
    // Une coupure de réseau ou de serveur ne fait pas perdre le travail en cours
    if (/^(RESEAU|SERVEUR)/.test(r.error) && ++rates < 5) { r = {}; continue }
    return r
  }
  return { error: r.etat === 'attente' ? 'FOND' : 'LENT' }
}

// Fait lire une photo ou un PDF par l'IA : `genre` vaut « ticket » ou « traduction ». `erreurs` : les phrases propres à ce genre.
export async function litPhoto(genre, file, erreurs, reste) {
  const { prepareFichier } = await import('./importSejour')
  const { type, data } = await prepareFichier(file)
  const r = await demandeIA('import', { ...reste, [genre]: true, fichiers: [{ type, data }], exemple: genre })
  if (!r.ok) throw new Error({ FICHIER: 'Ce fichier ne passe pas. Essaie avec une photo ou un PDF.', TROP_LOURD: 'Cette photo est trop lourde. Reprends-la en plus petit.', ...erreurs }[r.error] || panneIA(r.error))
  return r[genre]
}

// ─── ticket ─────────────────────────────────────────────────────────────

const ERREURS_TICKET = {
  RESEAU: 'Il faut du réseau pour lire le ticket. Tu peux écrire la dépense toi-même.',
  PAS_UN_TICKET: "Je ne vois pas de total sur cette photo. Reprends-la bien à plat, avec le bas du ticket, ou écris le montant.",
}

// Lit une addition ou un ticket de caisse. Rien n'est enregistré : la personne vérifie d'abord.
export const lisTicket = (file, { debut, fin }) => litPhoto('ticket', file, ERREURS_TICKET, { debut, fin })

// ─── contenus ───────────────────────────────────────────────────────────

// Ce que contient un plat, écrit pour la personne. À part, parce que ces mots servent aussi de codes ailleurs.
export const CONTENUS = { viande: 'viande', animal: 'produit animal', porc: 'porc', mer: 'poisson ou fruits de mer', gluten: 'gluten', lait: 'lait', oeuf: 'œuf', arachide: 'arachide', noix: 'fruits à coque', alcool: 'alcool' }

// ─── traduire ───────────────────────────────────────────────────────────

// Un plat au porc est aussi un plat de viande
const AUSSI = { viande: /^porc$/, animal: /^(viande|porc|mer|lait|oeuf)$/ }

const ERREURS = {
  RESEAU: 'Il faut du réseau pour traduire. Garde la photo et réessaie plus tard.',
  PAS_DE_TEXTE: 'Je ne vois pas de texte lisible. Reprends la photo de plus près, bien nette.',
}
export const traduis = file => litPhoto('traduction', file, ERREURS)

const nu = t => sansAccents(t).replace(/œ/g, 'oe')
const VIDES = new Set(['not', 'the', 'and', 'any', 'without', 'allergy', 'allergic', 'intolerant', 'never', 'too', 'much', 'all', 'with', 'raw', 'cooked', 'products', 'food', 'foods', 'free', 'pas', 'sans', 'les', 'des', 'aux', 'une', 'allergie', 'allergique', 'intolerance', 'intolerant', 'jamais', 'trop', 'peu', 'tout', 'tous', 'avec', 'cru', 'crus', 'cuit', 'cuits', 'produits', 'aliments'])
// « Pas de champignons, kiwi » donne champignon et kiwi
const mots = t => nu(t).split(/[^a-z]+/).filter(m => m.length > 2 && !VIDES.has(m)).map(m => m.replace(/[sx]$/, ''))

// Ce qui ne va pas dans un plat pour quelqu'un : comparé ici, sur l'appareil. Rien ne part vers l'IA.
export function aEviter(ligne, regime) {
  const c = ligne.contient || [], texte = nu(`${ligne.traduit} ${ligne.original} ${ligne.ingredients}`)
  // Un plat avec du porc est aussi un plat avec de la viande, même si l'IA ne l'a dit qu'une fois
  const touche = id => c.some(x => x === id || AUSSI[id]?.test(x))
  return [
    ...REGIMES.filter(([id]) => regime?.choix?.includes(id) && touche(id)).map(([id]) => CONTENUS[id]),
    ...new Set(mots(regime?.autre).filter(m => new RegExp(`\\b${m}`).test(texte))),
  ]
}
