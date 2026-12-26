// Les repas du séjour : trip.repas = [{ id, date, moment, plat, qui: [voyageurs], ingredients }]
import { daysOf, datesOf, isThere, tripDates } from './presence'
import { EN } from '../langue'
import { meConcerne } from './prive'
import { jourSemaine, cap } from './texte'
import { texteRegime, videRegime } from './regime'

export const MOMENTS = [['matin', 'Petit-déjeuner'], ['midi', 'Déjeuner'], ['soir', 'Dîner']]
const rang = m => MOMENTS.findIndex(([id]) => id === m)
export const nomMoment = r => cap(`${jourSemaine(r.date)} ${EN ? { matin: 'morning', midi: 'lunchtime', soir: 'evening' }[r.moment] : r.moment}`)
export const rangeRepas = l => [...(l || [])].sort((a, b) => a.date.localeCompare(b.date) || rang(a.moment) - rang(b.moment))

// Le soir de son départ, on n'est plus à table ; le matin de son arrivée, pas encore
export function aTable(v, r, trip) {
  if (!isThere(v, r.date, trip)) return false
  const l = datesOf(v, trip)
  return l.length < 2 || !((r.moment === 'soir' && l.at(-1) === r.date) || (r.moment === 'matin' && l[0] === r.date))
}
export const convives = (trip, r) => (trip.voyageurs || []).filter(v => aTable(v, r, trip))
// Ce que les convives ont choisi de montrer
export const regimesDe = gens => gens.filter(v => !videRegime(v.regime)).map(v => ({ id: v.id, nom: v.name, texte: texteRegime(v.regime) }))

// Un repas déjà au programme (restaurant, pique-nique) : personne n'a besoin de cuisiner
export const sortie = (trip, date, moment, vid) => daysOf(trip).filter(d => d.date === date).flatMap(d => d.activities || []).find(a => a.type === 'repas' && !a.skipped && meConcerne(a, vid) && a.startTime && (moment === 'soir' ? a.startTime >= '18:00' : a.startTime >= '11:00' && a.startTime < '15:00'))

// Les repas notés, et les soirs où rien n'est prévu. Le dernier soir, on est déjà reparti.
export function tablee(trip, vid, depuis) {
  const dates = tripDates(trip).filter(d => d >= depuis), notes = rangeRepas((trip.repas || []).filter(r => r.date >= depuis))
  const soirs = dates.filter(d => d !== tripDates(trip).at(-1) && !notes.some(r => r.date === d && r.moment === 'soir')).map(date => ({ date, moment: 'soir', libre: true, dehors: sortie(trip, date, 'soir', vid) }))
  return rangeRepas([...notes, ...soirs])
}
export const cuisiniers = (trip, r, moi) => (r.qui || []).map(id => (id === moi ? 'toi' : trip.voyageurs?.find(v => v.id === id)?.name)).filter(Boolean)
export const enListe = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0] || '')
// « Ce soir : raclette, par Léa », dans la journée
export const repasDu = (trip, date, moi) => rangeRepas((trip.repas || []).filter(r => r.date === date)).map(r => { const q = enListe(cuisiniers(trip, r, moi)); return `${MOMENTS[rang(r.moment)]?.[1] || 'Repas'} : ${r.plat || 'à décider'}${q ? `, par ${q}` : ''}` })
export const ingredientsDe = t => [...new Map((t || '').split(/[,;\n]/).map(x => x.trim().slice(0, 60)).filter(Boolean).map(x => [x.toLowerCase(), x])).values()]
