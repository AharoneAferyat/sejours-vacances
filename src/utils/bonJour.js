// Le bon jour pour chaque sortie : si une journée dehors tombe sous la pluie et qu'une autre s'annonce belle, on propose d'échanger
import { typeDe } from '../data/defaults'
import { ecart } from './texte'
import { insere, surJours } from './jours'
import { isThere } from './presence'

export const LOIN = 7 // au-delà, la pluie prévue change encore trop
const DEHORS = ['rando', 'sport', 'lac', 'cascade']
const FIXES = ['voyage', 'repas'] // un trajet ou une table ne change pas de jour tout seul
const mauvais = j => (j.code >= 95 ? 'Orages prévus' : j.neige < 1 && j.mm >= 3 && j.risque >= 55 ? 'Pluie prévue' : j.vent >= 60 ? 'Vent fort prévu' : '')
const beau = j => j.code < 95 && j.mm < 1 && j.risque <= 35 && j.vent < 45

const libre = a => !a.done && !a.skipped && !a.pour
const dehors = a => libre(a) && DEHORS.includes(typeDe(a.type))
const bouge = a => libre(a) && !FIXES.includes(typeDe(a.type))

// { id, de, vers, pourquoi, sorties, retours } ou null. Chaque ville garde ses journées.
export function echange(trip, jours, today, refus = []) {
  const de = new Map((jours || []).filter(j => j.date >= today && ecart(today, j.date) <= LOIN).map(j => [j.date, j]))
  // Une sortie déjà payée ou réservée a sa date : on n'y touche pas
  const payees = new Set([...(trip.expenses || []), ...Object.values(trip.voyageurData || {}).flatMap(v => v?.depenses || [])].map(e => e.activityId).filter(Boolean))
  const tenues = new Set((trip.resas || []).map(r => r.date).filter(Boolean))
  for (const e of trip.destinations?.length ? trip.destinations : [trip]) {
    const l = (e.days || []).filter(d => de.has(d.date) && !d.validated).sort((a, b) => a.date.localeCompare(b.date))
    for (const a of l) {
      const pourquoi = mauvais(de.get(a.date)), sorties = (a.activities || []).filter(dehors)
      if (!pourquoi || !sorties.length || tenues.has(a.date) || sorties.some(x => payees.has(x.id))) continue
      // « Laisser comme ça » vaut pour la journée entière, pas pour un seul des beaux jours
      const id = `${a.date}/${sorties.map(x => x.id).join()}`
      if (refus.includes(id)) continue
      const b = l.find(x => {
        const acts = x.activities || []
        return x.date !== a.date && x.date > today && beau(de.get(x.date)) && !acts.some(dehors) && !tenues.has(x.date)
          && !acts.some(y => typeDe(y.type) === 'voyage') && !acts.some(y => bouge(y) && payees.has(y.id))
          && (trip.voyageurs || []).every(v => isThere(v, a.date, trip) === isThere(v, x.date, trip))
      })
      if (b) return { id, de: a, vers: b, pourquoi, sorties, retours: (b.activities || []).filter(bouge) }
    }
  }
  return null
}

// Les sorties prennent le beau jour, ce qui s'y trouvait prend leur place. Repas et trajets ne bougent pas.
export function echangeJours(t, { de, vers, sorties, retours }) {
  const va = new Set(sorties.map(a => a.id)), vient = new Set(retours.map(a => a.id)), tout = new Map()
  surJours(t, l => { l.forEach(d => (d.activities || []).forEach(a => tout.set(a.id, a))); return l })
  const pose = (d, sans, avec) => ({ ...d, activities: [...avec].map(id => tout.get(id)).filter(Boolean).reduce(insere, (d.activities || []).filter(a => !sans.has(a.id))) })
  return surJours(t, l => l.map(d => (d.id === de.id ? pose(d, va, vient) : d.id === vers.id ? pose(d, vient, va) : d)))
}
