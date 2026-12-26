import { OPTIONS } from '../options'

// Le décor dessiné derrière le train : choisi par l'organisateur, sinon deviné d'après la destination et le programme
export const DECORS = [
  { id: 'montagne', nom: 'Montagne' },
  { id: 'falaise', nom: 'Falaises' },
  { id: 'mer', nom: 'Mer' },
  { id: 'ville', nom: 'Ville' },
  { id: 'campagne', nom: 'Campagne' },
]

const simple = t => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const mots = l => new RegExp(`(^|[^a-z])(${l})`)
// Du plus parlant au plus vague : l'activité passe avant le lieu
const INDICES = [
  ['falaise', mots('escalad|grimp|falaise|via ferrata|calanque|verdon|canyon|gorge|climb|cliff')],
  ['montagne', mots('ski|snowboard|raquette|glacier|alpinis|refuge|val d.isere|tignes|chamonix|les arcs|la plagne|courchevel|meribel|val thorens|alpe|deux alpes|megeve|annecy|grenoble|gavarnie|pyrenees|alpes|vosges|jura|montagne|mountain|mont |col du|lac de|alps|snow')],
  ['mer', mots('plage|beach|seaside|sea($|[^a-z])|coast|island|scuba|sailing|snorkel|sicily|corsica|brittany|greece|mer($|[^a-z])|surf|voile|plongee|ocean|ile($|[^a-z])|iles($|[^a-z])|cote d.azur|bretagne|corse|biarritz|nice($|[^a-z])|cannes|marseille|la rochelle|saint-malo|bali|santorin|grece|maldives|sardaigne|sicile|algarve|hossegor|arcachon|crete')],
  ['ville', mots('city|ville($|[^a-z])|paris|lyon|bordeaux|lille|nantes|toulouse|strasbourg|montpellier|londres|london|rome($|[^a-z])|madrid|barcelon|lisbonn|porto($|[^a-z])|berlin|amsterdam|bruxelles|prague|vienne|budapest|venise|florence|milan|turin|new york|tokyo|dublin|istanbul|copenhague|stockholm|musee|museum|town($|[^a-z])|lisbon|venice|vienna|brussels|copenhagen')],
  ['campagne', mots('campagne|countryside|farm|forest|woods|vineyard|tuscany|normandy|cycling|gite|ferme|velo|foret|vignoble|vigne|perigord|dordogne|provence|luberon|loire|normandie|alsace|auvergne|ardeche|toscane')],
]

export function decorDe(trip, lieu) {
  if (!trip) return 'montagne'
  if (DECORS.some(d => d.id === trip.decor)) return trip.decor
  const nom = simple([lieu || trip.destination, trip.name, trip.subtitle].join(' ')), prevu = simple((trip.days || []).flatMap(d => (d.activities || []).map(a => a.title)).join(' '))
  return (INDICES.find(([, r]) => r.test(nom)) || INDICES.find(([, r]) => r.test(prevu)) || ['montagne'])[0]
}

// Codes météo Open-Meteo : ce qui tombe du ciel
export const tombe = code => ([71, 73, 75, 77, 85, 86].includes(code) ? 'neige' : [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code) ? 'pluie' : null)

// Avant le départ, le train traverse le pays : la ville, puis la campagne, puis la destination.
// Un décor choisi à la main dans « Modifier » reste toujours affiché.
export function enChemin(trip, avant) {
  if (!OPTIONS.paysage || !(avant > 7) || trip?.options?.length || DECORS.some(d => d.id === trip?.decor)) return null
  return avant > 30 ? { decor: 'ville', dit: 'Le train est encore en ville.' } : { decor: 'campagne', dit: 'Le train traverse la campagne.' }
}
