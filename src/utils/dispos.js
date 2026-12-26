// « Quand est-ce qu'on part ? » : trip.dispos = { du, au, jours, oui: { voyageur: [dates où il est libre] } }
import { formatDate, genId, getDaysBetween } from './index'
import { ajouteJours, rangeEtapes } from './importSejour'
import { ecart } from './texte'
import { tripDates } from './presence'

export const MAX_JOURS = 124 // quatre mois au plus
export const aRepondu = (dispos, vid) => Array.isArray(dispos?.oui?.[vid])

// Les meilleures périodes : d'abord le plus de monde du début à la fin, puis le plus de jours en commun.
// Deux propositions ne se chevauchent pas : la même semaine décalée d'un jour n'aide personne.
export function meilleures(dispos, gens, depuis, max = 3) {
  const jours = Math.max(1, +dispos.jours || 1), l = getDaysBetween(dispos.du, dispos.au), sets = gens.filter(v => aRepondu(dispos, v.id)).map(v => [v, new Set(dispos.oui[v.id])])
  if (!sets.length) return []
  const notes = l.slice(0, Math.max(0, l.length - jours + 1)).filter(d => d >= depuis).map(debut => {
    const dates = l.slice(l.indexOf(debut), l.indexOf(debut) + jours)
    const libres = sets.map(([v, s]) => [v, dates.filter(d => s.has(d))])
    return { debut, fin: dates.at(-1), complets: libres.filter(([, x]) => x.length === jours).map(([v]) => v), partiels: libres.filter(([, x]) => x.length && x.length < jours).map(([v, x]) => ({ v, dates: x })), absents: libres.filter(([, x]) => !x.length).map(([v]) => v), total: libres.reduce((s, [, x]) => s + x.length, 0) }
  }).filter(x => x.total).sort((a, b) => b.complets.length - a.complets.length || b.total - a.total || a.debut.localeCompare(b.debut))
  const garde = []
  for (const x of notes) if (garde.length < max && !garde.some(g => x.debut <= g.fin && x.fin >= g.debut)) garde.push(x)
  return garde
}

// Le séjour part aux dates choisies : le programme, les rendez-vous et la présence de chacun suivent.
export function poseDates(t, { debut, partiels = [] }, jours) {
  const avant = tripDates(t), n = t.startDate || avant[0] ? ecart(avant[0] || t.startDate, debut) : 0, decale = d => (d ? ajouteJours(d, n) : d)
  const bouge = l => (l || []).map(d => ({ ...d, date: decale(d.date), label: formatDate(decale(d.date)) }))
  let dates
  if (t.destinations?.length) dates = rangeEtapes(t.destinations.map(d => ({ ...d, startDate: decale(d.startDate), endDate: decale(d.endDate), days: bouge(d.days) })))
  else {
    const voulus = getDaysBetween(debut, ajouteJours(debut, jours - 1)), la = bouge(t.days), fin = voulus.at(-1)
    const days = voulus.map((date, i) => la.find(d => d.date === date) || { id: genId('day'), date, label: formatDate(date), type: i && date !== fin ? 'rando' : 'voyage', validated: false, activities: [] })
    // Séjour plus court : rien n'est perdu, les activités de trop vont au dernier jour
    const enTrop = la.filter(d => d.date > fin).flatMap(d => d.activities || [])
    if (enTrop.length) days[days.length - 1] = { ...days.at(-1), activities: [...days.at(-1).activities, ...enTrop] }
    dates = { startDate: debut, endDate: fin, days }
  }
  const fin = dates.endDate, dedans = l => l?.map(decale).filter(d => d >= debut && d <= fin)
  const suit = l => l?.map(x => (x.date ? { ...x, date: decale(x.date) < debut || decale(x.date) > fin ? fin : decale(x.date) } : x))
  return {
    ...dates, dispos: null,
    voyageurs: (t.voyageurs || []).map(v => {
      const p = partiels.find(x => x.v.id === v.id)
      if (p) return { ...v, days: p.dates, destinationIds: null }
      if (aRepondu(t.dispos, v.id)) return { ...v, days: null, destinationIds: null }
      const l = dedans(v.days)
      return v.days ? { ...v, days: l.length ? l : null } : v
    }),
    ...(t.rdv && { rdv: Object.fromEntries(Object.entries(t.rdv).map(([d, r]) => [decale(d), r]).filter(([d]) => d >= debut && d <= fin)) }),
    ...(t.repas && { repas: suit(t.repas) }), ...(t.voitures && { voitures: suit(t.voitures) }),
    ...(t.corvees && { corvees: { ...t.corvees, tours: (t.corvees.tours || []).map(x => ({ ...x, date: decale(x.date) })).filter(x => x.date <= fin) } }),
  }
}
