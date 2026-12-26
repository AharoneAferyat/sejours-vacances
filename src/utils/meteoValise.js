// Ce que la météo du séjour demande de mettre dans la valise. Prévisions Open-Meteo : 16 jours au plus.
import { ecart, jourSemaine } from './texte'
import { datesOf } from './presence'
import { ajouteJours } from './importSejour'

// Plus tôt, les prévisions changent trop pour être utiles
export const JOURS_AVANT = 10
const nu = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// `deja` : ce qui, une fois dans les bagages, rend le conseil inutile
const AFFAIRES = [
  { id: 'bonnet', text: 'Bonnet', deja: /bonnet(?! de (bain|douche))|cagoule|chapka|beanie|(warm|woolly|wool|winter|ski) hat|balaclava/, si: m => m.min <= 3 },
  { id: 'gants', text: 'Gants chauds', deja: /\bgants?\b(?! de toilette)|moufle|gloves?\b|mittens?/, si: m => m.min <= 3 },
  { id: 'cou', text: 'Écharpe ou tour de cou', deja: /echarpe|tour de cou|cache[- ]cou|snood|\bbuff\b|scarf|neck ?(warmer|gaiter)/, si: m => m.min <= 1 },
  { id: 'manteau', text: 'Manteau chaud', deja: /manteau|doudoune|parka|anorak|(veste|blouson|combinaison) (de |du )?ski|veste (chaude|d hiver|d'hiver)|(warm|winter|ski|down|puffer) (coat|jacket)|\bcoat\b/, si: m => m.min <= 5 },
  { id: 'polaire', text: 'Pull ou polaire', deja: /polaire|\bpulls?\b|sweat|gilet chaud|\blaine|jumper|sweater|hoodie|fleece/, si: m => m.min <= 12 },
  { id: 'souscouche', text: 'Sous-couche chaude', deja: /sous[- ]?couche|thermique|collant|premiere couche|sous[- ]vetements? (chaud|techn)|base ?layer|thermal|thermals/, si: m => m.min <= -4 },
  { id: 'neige', text: 'Chaussures pour la neige', deja: /apres[- ]?ski|chaussures? (de |pour la )?(neige|rando|marche|montagne)|bottes?|chaussures? (impermeable|chaude|montante)|(snow|walking|hiking|winter|waterproof) ?(boots|shoes)|\bboots\b/, si: m => m.neige >= 2 },
  { id: 'pluie', text: 'Veste de pluie', deja: /pluie|impermeable|k[- ]?way|poncho|coupe[- ]vent|parapluie|gore|(veste|combinaison) (de )?ski|rain|waterproof|umbrella|ski jacket/, si: m => m.pluie },
  { id: 'vent', text: 'Coupe-vent', deja: /coupe[- ]vent|k[- ]?way|impermeable|manteau|doudoune|parka|veste|wind(proof|breaker)|waterproof|jacket|\bcoat\b/, si: m => m.vent >= 50 && !m.pluie },
  { id: 'soleil', text: 'Crème solaire', categorie: 'toilette', deja: /creme solaire|ecran total|protection solaire|\bspf\b|sun ?(cream|screen|block)/, si: m => m.uv >= 5 || (m.neige >= 2 && m.uv >= 2) },
  { id: 'lunettes', text: 'Lunettes de soleil', deja: /lunettes? (de |du )?(soleil|ski|glacier)|masque (de )?ski|solaires\b|sun ?glasses|goggles/, si: m => m.uv >= 5 || (m.neige >= 2 && m.uv >= 2) },
  { id: 'chapeau', text: 'Casquette ou chapeau', deja: /casquette|chapeau|\bbob\b|\bcap\b|(?<!warm |woolly |wool |winter |ski )\bhat\b/, si: m => m.uv >= 6 || m.max >= 27 },
  { id: 'leger', text: 'Vêtements légers', deja: /\bshorts?\b|debardeur|robe|t[- ]?shirt|tee[- ]?shirt|leger|dress|\blight cloth|\btops?\b/, si: m => m.max >= 25 },
  { id: 'gourde', text: 'Gourde', categorie: 'autre', deja: /gourde|bouteille|camelbak|poche a eau|bottle|flask/, si: m => m.max >= 27 },
]

// Ce que la personne a refusé dans les conseils de la météo, par son nom
export const refusMeteo = ids => AFFAIRES.filter(a => ids?.includes(a.id)).map(a => a.text)

// Les étapes du voyageur, avec leurs dates. Quelqu'un présent une partie du séjour n'a que ses jours.
export function lieuxDe(trip, vid, today) {
  const v = trip.voyageurs?.find(x => x.id === vid), partiel = v?.days || v?.destinationIds, mes = partiel && datesOf(v, trip)
  return (trip.destinations?.length ? trip.destinations : [trip]).map(e => {
    let { startDate: de, endDate: a } = e
    if (!de || !a || !e.lat || !e.lon) return null
    if (mes) { const l = mes.filter(d => d >= de && d <= a); if (!l.length) return null; de = l[0]; a = l.at(-1) }
    return a < today ? null : { nom: e.name && trip.destinations?.length ? e.name : e.destination || '', lat: e.lat, lon: e.lon, de: de < today ? today : de, a }
  }).filter(Boolean)
}

const memoire = new Map()
async function previsions({ lat, lon }) {
  const cle = `${(+lat).toFixed(2)},${(+lon).toFixed(2)}`, vu = memoire.get(cle)
  if (vu && Date.now() - vu.a < 3600000) return vu.jours
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,precipitation_probability_max,windspeed_10m_max,uv_index_max,weathercode&timezone=auto&forecast_days=16`)
  const { daily: d } = await r.json(), n = (k, i) => d[k]?.[i]
  // Le dernier jour revient parfois sans température
  const jours = (d?.time || []).map((date, i) => ({ date, max: n('temperature_2m_max', i), min: n('temperature_2m_min', i), mm: n('precipitation_sum', i) || 0, neige: n('snowfall_sum', i) || 0, risque: n('precipitation_probability_max', i) || 0, vent: n('windspeed_10m_max', i) || 0, uv: n('uv_index_max', i) || 0, code: n('weathercode', i) ?? 0 })).filter(j => Number.isFinite(j.max) && Number.isFinite(j.min))
  memoire.set(cle, { a: Date.now(), jours })
  return jours
}
export async function meteoDuSejour(lieux) {
  const l = await Promise.all(lieux.map(async x => (await previsions(x)).filter(j => j.date >= x.de && j.date <= x.a).map(j => ({ ...j, lieu: x.nom }))))
  return l.flat().sort((a, b) => a.date.localeCompare(b.date))
}

const liste = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0] || '')
const quand = l => { const d = [...new Set(l.map(j => j.date))]; return d.length === 1 ? jourSemaine(d[0]) : `${d.length} jours` }

// { phrase, manque, reserve } à partir des jours prévus et des noms de tout ce qui est déjà dans les bagages
export function conseille(jours, noms, refus = [], fin = '', today = '') {
  if (!jours.length) return null
  const neige = jours.filter(j => j.neige >= 1), pluie = jours.filter(j => j.risque >= 50 && j.mm >= 1 && j.neige < 1), vent = jours.filter(j => j.vent >= 50)
  const m = { min: Math.round(Math.min(...jours.map(j => j.min))), max: Math.round(Math.max(...jours.map(j => j.max))), neige: neige.reduce((s, j) => s + j.neige, 0), pluie: pluie.length > 0, vent: Math.max(...jours.map(j => j.vent)), uv: Math.max(...jours.map(j => j.uv)) }
  const ciel = liste([neige.length && `de la neige ${quand(neige)}`, pluie.length && `de la pluie ${quand(pluie)}`, vent.length && `du vent fort ${quand(vent)}`].filter(Boolean))
  const sacs = noms.map(nu)
  return {
    phrase: `${m.min === m.max ? `${m.min}°` : `Entre ${m.min}° et ${m.max}°`} pendant ton séjour${ciel ? `, avec ${ciel}` : ''}.`,
    manque: AFFAIRES.filter(a => a.si(m) && !refus.includes(a.id) && !sacs.some(n => a.deja.test(n))),
    // Loin dans le temps, ou séjour plus long que les prévisions
    reserve: jours.at(-1).date < fin ? `Prévisions connues jusqu'à ${jourSemaine(jours.at(-1).date)}.` : ecart(today, jours[0].date) > 5 ? 'Ça peut encore changer d\'ici là.' : '',
  }
}
export const dansCombien = (lieux, today) => (lieux.length ? ecart(today, lieux.map(l => l.de).sort()[0]) : null)
export const premierConseil = lieux => ajouteJours(lieux.map(l => l.de).sort()[0], -JOURS_AVANT)
