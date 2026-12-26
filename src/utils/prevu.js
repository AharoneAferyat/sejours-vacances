// Le budget prévu : trip.prevu = { poste: { m: montant, par: 'personne' | 'groupe' | 'jour' } }
import { daysOf, datesOf, nights } from './presence'
import { meConcerne } from './prive'
import { sharesOf } from './budget'

// Chaque poste regroupe les catégories des dépenses, pour comparer ce qui est prévu et ce qui est payé
export const POSTES = [
  ['transport', 'Le trajet', 'personne', ['transport']], ['hebergement', 'Le logement', 'groupe', ['hebergement']], ['repas', 'Les repas', 'jour', ['repas', 'courses']],
  ['activites', 'Les activités', 'personne', ['activites']], ['autre', 'Le reste', 'personne', ['autre']],
]
export const PAR = [['personne', 'Par personne'], ['groupe', 'Pour tout le groupe'], ['jour', 'Par jour et par personne']]
const nb = v => Math.max(0, parseFloat(v) || 0)

// Ce que chaque poste coûte à une personne : le logement suit ses nuits, les repas suivent ses jours
export function prevuDe(trip, vid) {
  const gens = trip.voyageurs || [], v = gens.find(x => x.id === vid), jours = Math.max(1, v ? datesOf(v, trip).length : 1)
  const l = POSTES.map(([id, , defaut]) => {
    const p = trip.prevu?.[id], m = nb(p?.m), par = p?.par || defaut
    if (!m) return [id, 0]
    if (par === 'jour') return [id, m * jours]
    if (par !== 'groupe') return [id, m]
    return [id, id === 'hebergement' && v ? m * nights(v, trip) / gens.reduce((s, x) => s + nights(x, trip), 0) : m / Math.max(1, gens.length)]
  })
  return { postes: Object.fromEntries(l), total: Math.round(l.reduce((s, [, n]) => s + n, 0) * 100) / 100 }
}
// Ce qui est déjà noté dans les dépenses, pour cette personne
export function notePar(trip, vid) {
  const l = [...(trip.voyageurData?.[vid]?.depenses || []).map(e => [e.category, parseFloat(e.amount) || 0]), ...(trip.expenses || []).filter(e => !e.settled).map(e => [e.category, sharesOf(e, trip.voyageurs || [], trip).find(p => p.id === vid)?.amount || 0])]
  return Object.fromEntries(POSTES.map(([id, , , cats]) => [id, l.filter(([c]) => cats.includes(c || 'autre')).reduce((s, [, n]) => s + n, 0)]))
}
// Les prix déjà écrits dans le planning, pour moi
export const prixPlanning = (trip, vid) => Math.round(daysOf(trip).flatMap(d => d.activities || []).filter(a => !a.skipped && meConcerne(a, vid)).reduce((s, a) => s + (parseFloat(a.price) || 0), 0))
