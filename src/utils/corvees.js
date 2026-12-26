// La roue des corvées : trip.corvees = { liste: [{ id, nom }], tours: [{ id, date, corvee, vid, fait }] }
import { genId } from './index'
import { datesOf, isThere } from './presence'

export const corveesDe = t => ({ liste: t?.corvees?.liste || [], tours: t?.corvees?.tours || [] })

// Ce que chacun a déjà pris, rapporté à ses jours sur place : celui qui reste deux jours en fait moins
const charge = (v, tours, trip) => tours.filter(t => t.vid === v.id).length / Math.max(1, datesOf(v, trip).length)
// Ceux sur qui la roue peut tomber ce jour-là : les présents qui en ont fait le moins, et si possible pas deux corvées le même jour
export function candidats(trip, date, tours) {
  const la = (trip.voyageurs || []).filter(v => isThere(v, date, trip)), libres = la.filter(v => !tours.some(t => t.date === date && t.vid === v.id)), l = libres.length ? libres : la
  const min = Math.min(...l.map(v => charge(v, tours, trip)))
  return l.filter(v => charge(v, tours, trip) <= min + 1e-9)
}
export function tire(trip, date, tours, hasard = Math.random) {
  const l = candidats(trip, date, tours)
  return l[Math.floor(hasard() * l.length)] || null
}
// Remplit les jours qui n'ont encore personne
export function repartit(trip, dates, hasard) {
  const { liste, tours } = corveesDe(trip), tout = [...tours]
  for (const date of dates) for (const c of liste) {
    if (tout.some(t => t.date === date && t.corvee === c.id)) continue
    const v = tire(trip, date, tout, hasard)
    if (v) tout.push({ id: genId('tour'), date, corvee: c.id, vid: v.id, fait: false })
  }
  return tout
}
export const corveesDu = (trip, date, moi) => { const { liste, tours } = corveesDe(trip); return tours.filter(t => t.date === date).map(t => [liste.find(c => c.id === t.corvee)?.nom, t.vid === moi ? 'toi' : trip.voyageurs?.find(v => v.id === t.vid)?.name]).filter(([a, b]) => a && b).map(([a, b]) => `${a} : ${b}`) }
