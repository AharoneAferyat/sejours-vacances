// Ce qu'il faut savoir avant de sortir : la météo prévue, croisée avec le programme. Prévisions, pas alertes officielles.
import { typeDe } from '../data/defaults'
import { ecart, jourSemaine, nombre } from './texte'

// Au-delà, les prévisions d'orage ou de vent ne valent plus grand-chose
export const HORIZON = 5
const DEHORS = ['rando', 'sport', 'visite']

const METEO = [
  { id: 'orage', grave: true, si: j => j.code >= 95, dit: (q, l, o) => `Orages prévus ${q}. ${o ? `Pour « ${o} », rentre avant 14 h.` : 'Évite les hauteurs l\'après-midi.'}` },
  { id: 'vent', grave: true, si: j => j.vent >= 60, dit: (q, l, o) => `Vent fort ${q}, jusqu'à ${Math.round(Math.max(...l.map(j => j.vent)))} km/h. ${o ? `Vérifie que « ${o} » est maintenu.` : 'Prudence dehors.'}` },
  { id: 'neige', si: j => j.neige >= 10, dit: (q, l) => `${Math.round(Math.max(...l.map(j => j.neige)))} cm de neige prévus ${q}. Vérifie l'état des routes avant de partir.` },
  { id: 'pluie', si: j => j.mm >= 5 && j.risque >= 60 && j.neige < 1, dit: (q, l, o) => `Pluie prévue ${q}. ${o ? `Pour « ${o} », prends l'imperméable.` : 'Imperméable dans le sac.'}` },
  { id: 'chaud', si: j => j.max >= 30, dit: (q, l) => `${Math.round(Math.max(...l.map(j => j.max)))}° ${q}. Pars tôt et prends plus d'eau.` },
  { id: 'froid', si: j => j.min <= -10, dit: (q, l) => `Grand froid ${q}, jusqu'à ${Math.round(Math.min(...l.map(j => j.min)))}°. Couvre-toi bien.` },
  { id: 'uv', si: j => j.uv >= 8, dit: q => `Soleil très fort ${q}. Crème et chapeau.` },
]
const quand = (d, today) => { const n = ecart(today, d); return n === 0 ? 'aujourd\'hui' : n === 1 ? 'demain' : jourSemaine(d) }
const liste = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0])

// `jours` : prévisions des jours où je suis là. `programme` : mes journées. Les plus sérieuses d'abord.
export function alertes(jours, programme, today, plusieurs) {
  const proches = (jours || []).filter(j => ecart(today, j.date) <= HORIZON), activites = d => (programme.find(x => x.date === d)?.activities || []).filter(a => !a.skipped)
  const meteo = METEO.flatMap(a => {
    // Une alerte par lieu, pour ne pas mélanger deux étapes
    return [...new Set(proches.map(j => j.lieu))].map(lieu => {
      const l = proches.filter(j => j.lieu === lieu && a.si(j))
      if (!l.length) return null
      const dehors = l.flatMap(j => activites(j.date)).find(x => DEHORS.includes(typeDe(x.type)))
      return { id: a.id + lieu, grave: a.grave, texte: `${plusieurs && lieu ? `${lieu} : ` : ''}${a.dit(liste(l.map(j => quand(j.date, today))), l, dehors?.title)}` }
    }).filter(Boolean)
  })
  const effort = programme.filter(d => { const n = ecart(today, d.date); return n === 0 || n === 1 }).map(d => {
    const l = activites(d.date).filter(a => !a.done && a.type !== 'voyage'), somme = k => l.reduce((s, a) => s + (parseFloat(a[k]) || 0), 0), km = somme('distanceKm'), m = somme('dplus')
    return l.some(a => typeDe(a.type) === 'rando') && (km >= 12 || m >= 700) ? { id: 'effort' + d.date, texte: `Grosse journée ${quand(d.date, today)} : ${[km > 0 && `${nombre(km)} km`, m > 0 && `${m} m de montée`].filter(Boolean).join(' et ')}. Prévois au moins 2 litres d'eau.` } : null
  }).filter(Boolean)
  return [...meteo, ...effort].sort((a, b) => !!b.grave - !!a.grave).slice(0, 4)
}
