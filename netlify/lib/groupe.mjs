import { timingSafeEqual } from 'node:crypto'
import { calcBalances } from '../../src/utils/sejour.js'
import { triPaiement } from '../../src/utils/comptes.js'

// ─── famille ───────────────────────────────────────────────────────────

// « Où ils sont » : la page à lire pour la famille, ouverte par un lien secret (trip.famille.cle).
// Le serveur ne donne que les prénoms, les lieux et les dates. Jamais le budget, les réservations, le programme ou les e-mails.
const APRES = 7 // le lien s'éteint une semaine après le retour
const pareil = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y) }
const plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const court = (t, n) => (typeof t === 'string' ? t.trim().slice(0, n) : '')
const prenom = v => court(v?.name, 60).split(/\s+/)[0]

export const LIEN = /^([\w-]{1,120})\.([\w-]{20,40})$/

export function pagePour(t, cle, today) {
  if (!t?.famille?.cle || !pareil(t.famille.cle, cle)) return null
  const etapes = (t.destinations?.length ? t.destinations : [t]).filter(e => e.startDate && e.endDate)
    .map(e => ({ lieu: court(t.destinations?.length ? e.name || e.destination : e.destination || e.name, 80), du: e.startDate, au: e.endDate, ...(t.famille.logement && { logement: court(e.accommodation, 200), tel: court(e.accommodationPhone, 40) }) }))
    .sort((a, b) => a.du.localeCompare(b.du))
  const au = etapes.map(e => e.au).sort().at(-1) || ''
  if (au && today > plus(au, APRES)) return { fini: true }
  return { nom: court(t.name, 80), du: etapes[0]?.du || '', au, etapes, gens: (t.voyageurs || []).map(prenom).filter(Boolean), lat: Number(t.lat) || null, lon: Number(t.lon) || null }
}

// ─── paiement ──────────────────────────────────────────────────────────

// Le serveur refait lui-même le calcul des dettes : une demande sans dette ne reçoit rien
export async function coordonnees(base, id, uid, vers) {
  const t = await base.lit(`trips/${id}`)
  if (!t?.memberUids?.includes(uid)) return null
  const moi = t.voyageurs?.find(v => v.uid === uid), lui = [...(t.voyageurs || []), ...(t.anciens || [])].find(v => v.id === vers)
  if (!moi || !lui?.uid || lui.uid === uid) return null
  const dette = calcBalances(t.expenses || [], t.voyageurs, t).debts.find(d => d.from.id === moi.id && d.to.id === vers)
  if (!dette) return null
  // Les dépenses sont écrites par les voyageurs : seule la personne remboursée décide des séjours où ses coordonnées se voient
  const p = (await base.lit(`users/${lui.uid}`))?.paiement
  return { ...triPaiement(p?.sejours?.[id] === true ? p : null), somme: dette.amount }
}
