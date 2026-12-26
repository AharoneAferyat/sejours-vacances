import { timingSafeEqual } from 'node:crypto'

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
