// Les journées d'un séjour, avec ou sans étapes
import { genId, formatDate, getDaysBetween } from './index'
import { rangeEtapes } from './importSejour'

// Applique fn à chaque liste de journées et renvoie seulement ce qui change
export const surJours = (t, fn) => (t.destinations?.length ? { destinations: t.destinations.map(e => ({ ...e, days: fn(e.days || []) })) } : { days: fn(t.days || []) })

// Range une activité à sa place dans la journée, selon son heure
export function insere(activites, a) {
  const l = (activites || []).filter(x => x.id !== a.id), i = a.startTime ? l.findIndex(x => x.startTime && x.startTime > a.startTime) : -1
  return i < 0 ? [...l, a] : [...l.slice(0, i), a, ...l.slice(i)]
}

const contenant = (t, dayId) => (t.destinations?.length ? t.destinations.find(e => e.days?.some(d => d.id === dayId)) : t)

// Le premier ou le dernier jour peut disparaître. Au milieu, on ne peut que vider : le séjour ne saute pas une date.
export function estAuBord(t, dayId) {
  const l = [...(contenant(t, dayId)?.days || [])].sort((a, b) => a.date.localeCompare(b.date))
  return l.length > 1 && (l[0].id === dayId || l.at(-1).id === dayId)
}
export function enleveJour(t, dayId) {
  if (!estAuBord(t, dayId)) return surJours(t, l => l.map(d => (d.id === dayId ? { ...d, activities: [], validated: false } : d)))
  const e = contenant(t, dayId), days = e.days.filter(d => d.id !== dayId), dates = days.map(d => d.date).sort()
  const court = { days, startDate: dates[0], endDate: dates.at(-1) }
  return t.destinations?.length ? rangeEtapes(t.destinations.map(x => (x === e ? { ...e, ...court } : x))) : court
}

// Déplace une activité. Hors des dates, le séjour (sans étape) s'allonge jusque-là.
export function deplace(t, dayId, actId, date) {
  const act = contenant(t, dayId)?.days.find(d => d.id === dayId)?.activities.find(a => a.id === actId)
  if (!act) return {}
  let suite = {}, base = t
  if (!t.destinations?.length && !(t.days || []).some(d => d.date === date)) {
    const startDate = date < t.startDate ? date : t.startDate, endDate = date > t.endDate ? date : t.endDate
    suite = { startDate, endDate }
    base = { ...t, days: getDaysBetween(startDate, endDate).map(j => t.days.find(d => d.date === j) || { id: genId('day'), date: j, label: formatDate(j), type: 'rando', validated: false, activities: [] }) }
  }
  let pose = false // une date peut être dans deux étapes : l'activité ne va que dans une
  return { ...suite, ...surJours(base, l => l.map(d => {
    const sans = (d.activities || []).filter(a => a.id !== actId)
    if (d.date === date && !pose) { pose = true; return { ...d, activities: insere(sans, act) } }
    return sans.length === (d.activities || []).length ? d : { ...d, activities: sans }
  })) }
}
