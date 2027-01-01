import { useState, useEffect, useRef, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { ecart, jourSemaine, enListe, nombre, sansAccents, cap, heureDite, jourMois, enMinutes, ajouteJours, getTodayStr, lis, retiens, lisTexte } from '../utils/base'
import { geocodeAddress, useWeather } from '../hooks/useWeather'
import { cleFuseau } from '../utils/monnaies'
import { exemple } from '../utils/exemple'
import { datesOf, daysOf, seulementMoi } from '../utils/sejour'
import { typeDe } from '../data/defaults'
import { montreBloc } from '../utils/appareil'
import { Icon } from './Elements'
import { cuisiniers } from './Organisation'
import '../styles/cartes.css'

// « Le plan du séjour » : chaque jour est une ligne de métro, le logement est la correspondance.
// Aucun lieu n'est nécessaire : c'est un schéma, pas une carte.

// ─── plan ───────────────────────────────────────────────────────────────

export const LIGNES = ['#ffc552', '#ff7450', '#bfe0f3', '#c4b5fd', '#8fe0b0']
const LARGE = 620 // en dessous, le plan est en hauteur
const minutes = h => { const m = /^(\d{1,2}):(\d{2})/.exec(h || ''); return m ? +m[1] * 60 + +m[2] : null }

// Les journées qui ont quelque chose de prévu, chacune avec sa couleur
export const lignesDe = days => (days || []).filter(d => d.date).map(d => ({ id: d.id, date: d.date, arrets: (d.activities || []).filter(a => !a.skipped) })).filter(d => d.arrets.length).map((d, i) => ({ ...d, couleur: LIGNES[i % LIGNES.length] }))

// Une ligne donne une ou deux branches : le premier jour, le trajet arrive au logement, puis la journée en repart
export function branchesDe(l, premier) {
  const dernierTrajet = premier ? l.arrets.findLastIndex(a => a.type === 'voyage') : -1
  const n = dernierTrajet + 1
  return [n > 0 && { ligne: l, sens: 'arrive', arrets: l.arrets.slice(0, n) }, n < l.arrets.length && { ligne: l, sens: 'part', arrets: l.arrets.slice(n) }].filter(Boolean)
}

// Sur ordinateur, une sixième branche tient à côté du nom du logement, si elle est courte
const court = b => b.arrets.length <= 2

// Un grand séjour est coupé en plusieurs plans, pour que chacun reste lisible
export function pagesDe(lignes, date0, large) {
  const pages = [], tient = b => b.length <= (large ? 5 : 4) || (large && b.length === 6 && b.some(court))
  for (const l of lignes) {
    const b = branchesDe(l, l.date === date0), p = pages.at(-1)
    if (p && tient([...p, ...b])) p.push(...b)
    else pages.push(b)
  }
  return pages
}

// Le prochain arrêt : pas encore fait, et pas encore passé. Sans heure, il attend la fin de la journée.
export function prochainArret(lignes, date, heure) {
  const la = minutes(heure)
  for (const l of lignes) {
    const e = ecart(date, l.date)
    if (e < 0) continue
    const a = l.arrets.find(x => !x.done && (e > 0 || minutes(x.startTime) === null || minutes(x.startTime) >= la))
    if (a) return { ligne: l, arret: a }
  }
  return null
}

const PLACES = { 1: ['HD'], 2: ['HG', 'BD'], 3: ['HG', 'HD', 'BD'], 4: ['HG', 'HD', 'BG', 'BD'], 5: ['HG', 'HD', 'MD', 'BG', 'BD'] }
function placesDe(branches) {
  if (branches.length < 6) return PLACES[branches.length]
  const mg = branches.findLastIndex(court), autres = [...PLACES[5]]
  return branches.map((_, i) => (i === mg ? 'MG' : autres.shift()))
}

// Les tracés et la place de chaque arrêt. `L` : la largeur disponible, en pixels.
export function dessine(branches, L) {
  const large = L >= LARGE, places = placesDe(branches)
  const max = !large ? 4 : L >= 900 ? 5 : L >= 760 ? 4 : 3 // arrêts par branche
  const coupees = branches.map(b => {
    if (b.arrets.length <= max) return { ...b, reste: 0 }
    const n = max - 1
    return { ...b, arrets: b.arrets.slice(0, n), reste: b.arrets.length - n, tous: b.arrets }
  })
  return large ? enLargeur(coupees, places, L) : enHauteur(coupees, places, L)
}

// De la correspondance vers le bout : le premier jour se lit dans l'autre sens
const ordre = b => { const l = [...b.arrets.map(arret => ({ arret })), ...(b.reste ? [{ reste: b.reste }] : [])]; return b.sens === 'arrive' ? l.reverse() : l }

function enLargeur(branches, places, L) {
  const milieu = places.includes('MD'), R = milieu ? 178 : 140, haut = places.some(p => p[0] === 'H'), bas = places.some(p => p[0] === 'B')
  const hub = { x: L / 2, y: haut ? R + 84 : 60 }, H = hub.y + (bas ? R + 84 : 90)
  return {
    L, H, hub, large: true, nomHub: { x: hub.x - 34, y: hub.y, cote: places.includes('MG') ? 'gauche dessus' : 'gauche', w: L / 2 - 70 },
    branches: branches.map((b, i) => {
      const p = places[i], s = p[1] === 'G' ? -1 : 1, v = p[0] === 'H' ? -1 : p[0] === 'B' ? 1 : 0
      const y = hub.y + v * R, x0 = hub.x + (v ? s * 7 : 0), coin = v ? hub.x + s * 67 : hub.x, bout = s < 0 ? 74 : L - 74
      const l = ordre(b), debut = coin + s * (v ? (l.length < 3 ? 72 : 64) : 120), pas = l.length > 1 ? (bout - debut) / (l.length - 1) : 0
      const alterne = l.length > 2, w = Math.min(148, Math.max(100, Math.abs(pas) * (alterne ? 2 : 1) - 14 || 148))
      const arrets = l.map((a, k) => ({ ...a, x: l.length > 1 ? debut + pas * k : (debut + bout) / 2, y, w, cote: alterne && (k % 2 === 0) === (v < 0) ? 'haut' : 'bas' }))
      const fin = arrets.at(-1).x
      return { ...b, arrets, d: v ? `M${x0} ${hub.y}V${y - v * 60}L${coin} ${y}H${fin}` : `M${hub.x} ${y}H${fin}` }
    }),
  }
}

function enHauteur(branches, places, L) {
  const pas = 82, h = c => Math.max(0, ...branches.map((b, i) => (places[i][0] === c ? ordre(b).length : 0)))
  const nH = h('H'), nB = h('B'), hub = { x: L / 2, y: nH ? 62 + nH * pas : 40 }, H = hub.y + (nB ? 100 + nB * pas : 96)
  return {
    L, H, hub, large: false, nomHub: { x: hub.x, y: hub.y + 30, cote: 'bas', w: L - 110 },
    branches: branches.map((b, i) => {
      const p = places[i], s = p[1] === 'G' ? -1 : 1, v = p[0] === 'H' ? -1 : 1
      const x = s < 0 ? 20 : L - 20, y0 = hub.y + v * 7, premier = hub.y + (v < 0 ? -72 : 118)
      const arrets = ordre(b).map((a, k) => ({ ...a, x, y: premier + v * pas * k, w: L / 2 - 50, cote: s < 0 ? 'droite' : 'gauche' }))
      return { ...b, arrets, d: `M${hub.x} ${y0}H${x - s * 34}L${x} ${y0 + v * 34}V${arrets.at(-1).y}`, quai: { x: (hub.x + s * 24 + x - s * 34) / 2, y: y0 } }
    }),
  }
}

// Où poser le train : juste avant le prochain arrêt, sinon à la correspondance
export function placeTrain(plan, id) {
  for (const b of plan.branches) {
    const k = b.arrets.findIndex(a => a.arret?.id === id)
    if (k < 0) continue
    if (b.quai) return { ...b.quai, dos: b.quai.x < plan.hub.x ? b.sens === 'part' : b.sens === 'arrive' }
    const a = b.arrets[k]
    // Entre l'arrêt d'avant et celui-ci. Le tout premier arrêt attend le train au bout de la ligne.
    const s = Math.sign(a.x - plan.hub.x), x = b.sens === 'part' ? (k ? (a.x + b.arrets[k - 1].x) / 2 : a.x - s * 44) : b.arrets[k + 1] ? (a.x + b.arrets[k + 1].x) / 2 : a.x + s * 44
    return { x, y: a.y, dos: (b.sens === 'part') === (a.x < plan.hub.x) }
  }
  return null
}

// Où c'est, et à combien de pas : coordonnées trouvées une fois, puis gardées sur l'appareil

// ─── lieux ──────────────────────────────────────────────────────────────

const CLE = 'q9_lieux'
const lit = () => lis(CLE, {})
let file = Promise.resolve() // une demande par seconde : c'est la règle de Nominatim

export function trouve(adresse) {
  const q = (adresse || '').trim().toLowerCase()
  if (!q) return Promise.resolve(null)
  const la = lit()[q]
  if (la) return Promise.resolve(la)
  const r = file.then(async () => {
    const vu = lit()[q]
    if (vu) return vu
    const g = await geocodeAddress(q)
    if (!g) return null
    const p = { lat: +g.lat.toFixed(5), lon: +g.lon.toFixed(5), nom: g.name }
    retiens(CLE, Object.fromEntries([...Object.entries(lit()), [q, p]].slice(-120)))
    return p
  })
  file = r.then(() => new Promise(f => setTimeout(f, 1100)))
  return r
}

export function distanceKm(a, b) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

// L'adresse d'abord avec la ville : « La Raclette » existe partout
async function pres(adresse, ville) {
  for (const q of [ville && !adresse.toLowerCase().includes(ville.toLowerCase()) && `${adresse}, ${ville}`, adresse].filter(Boolean)) { const p = await trouve(q); if (p) return p }
  return null
}

// « Environ 8 minutes à pied depuis le logement ». Vide si on ne sait pas, ou si c'est trop loin pour que ça aide.
export async function depuisLogement(lieu, logement, ville, pos) {
  if (!lieu || !logement) return ''
  let [a, b] = await Promise.all([pres(lieu, ville), pres(logement, ville)])
  // Rue inconnue sous cette écriture : la position du séjour sert, si elle a été trouvée plus finement que la ville
  if (!b && pos?.lat && ville) { const centre = await trouve(ville); if (centre && distanceKm(centre, pos) > .05) b = pos }
  if (!a || !b) return ''
  const km = distanceKm(a, b) * 1.3 // les rues ne vont pas tout droit
  if (km > 80) return ''
  if (km < .08) return 'Juste à côté du logement'
  if (km <= 3) return `Environ ${Math.max(2, Math.round(km / 4.6 * 60))} minutes à pied depuis le logement`
  return `À environ ${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km du logement`
}

export const itineraire = lieu => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lieu)}`
export const surLaCarte = lieu => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lieu)}`
// « La Raclette » devient « La Raclette, Val d'Isère », pour tomber au bon endroit
export const avecVille = (lieu, ville) => (ville && !lieu.toLowerCase().includes(ville.toLowerCase()) ? `${lieu}, ${ville}` : lieu)

// Ce qu'il faut savoir avant de sortir : la météo prévue, croisée avec le programme. Prévisions, pas alertes officielles.

// ─── alertes ────────────────────────────────────────────────────────────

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

// `jours` : prévisions des jours où je suis là. `programme` : mes journées. Les plus sérieuses d'abord.
export function alertes(jours, programme, today, plusieurs) {
  const proches = (jours || []).filter(j => ecart(today, j.date) <= HORIZON), activites = d => (programme.find(x => x.date === d)?.activities || []).filter(a => !a.skipped)
  const meteo = METEO.flatMap(a => {
    // Une alerte par lieu, pour ne pas mélanger deux étapes
    return [...new Set(proches.map(j => j.lieu))].map(lieu => {
      const l = proches.filter(j => j.lieu === lieu && a.si(j))
      if (!l.length) return null
      const dehors = l.flatMap(j => activites(j.date)).find(x => DEHORS.includes(typeDe(x.type)))
      return { id: a.id + lieu, grave: a.grave, texte: `${plusieurs && lieu ? `${lieu} : ` : ''}${a.dit(enListe(l.map(j => quand(j.date, today))), l, dehors?.title)}` }
    }).filter(Boolean)
  })
  const effort = programme.filter(d => { const n = ecart(today, d.date); return n === 0 || n === 1 }).map(d => {
    const l = activites(d.date).filter(a => !a.done && a.type !== 'voyage'), somme = k => l.reduce((s, a) => s + (parseFloat(a[k]) || 0), 0), km = somme('distanceKm'), m = somme('dplus')
    return l.some(a => typeDe(a.type) === 'rando') && (km >= 12 || m >= 700) ? { id: 'effort' + d.date, texte: `Grosse journée ${quand(d.date, today)} : ${[km > 0 && `${nombre(km)} km`, m > 0 && `${m} m de montée`].filter(Boolean).join(' et ')}. Prévois au moins 2 litres d'eau.` } : null
  }).filter(Boolean)
  return [...meteo, ...effort].sort((a, b) => !!b.grave - !!a.grave).slice(0, 4)
}

// Ce que la météo du séjour demande de mettre dans la valise. Prévisions Open-Meteo : 16 jours au plus.

// ─── meteoValise ────────────────────────────────────────────────────────

// Plus tôt, les prévisions changent trop pour être utiles
export const JOURS_AVANT = 10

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

const lesquels = l => { const d = [...new Set(l.map(j => j.date))]; return d.length === 1 ? jourSemaine(d[0]) : `${d.length} jours` }

// { phrase, manque, reserve } à partir des jours prévus et des noms de tout ce qui est déjà dans les bagages
export function conseille(jours, noms, refus = [], fin = '', today = '') {
  if (!jours.length) return null
  const neige = jours.filter(j => j.neige >= 1), pluie = jours.filter(j => j.risque >= 50 && j.mm >= 1 && j.neige < 1), vent = jours.filter(j => j.vent >= 50)
  const m = { min: Math.round(Math.min(...jours.map(j => j.min))), max: Math.round(Math.max(...jours.map(j => j.max))), neige: neige.reduce((s, j) => s + j.neige, 0), pluie: pluie.length > 0, vent: Math.max(...jours.map(j => j.vent)), uv: Math.max(...jours.map(j => j.uv)) }
  const ciel = enListe([neige.length && `de la neige ${lesquels(neige)}`, pluie.length && `de la pluie ${lesquels(pluie)}`, vent.length && `du vent fort ${lesquels(vent)}`].filter(Boolean))
  const sacs = noms.map(sansAccents)
  return {
    phrase: `${m.min === m.max ? `${m.min}°` : `Entre ${m.min}° et ${m.max}°`} pendant ton séjour${ciel ? `, avec ${ciel}` : ''}.`,
    manque: AFFAIRES.filter(a => a.si(m) && !refus.includes(a.id) && !sacs.some(n => a.deja.test(n))),
    // Loin dans le temps, ou séjour plus long que les prévisions
    reserve: jours.at(-1).date < fin ? `Prévisions connues jusqu'à ${jourSemaine(jours.at(-1).date)}.` : ecart(today, jours[0].date) > 5 ? 'Ça peut encore changer d\'ici là.' : '',
  }
}
export const dansCombien = (lieux, today) => (lieux.length ? ecart(today, lieux.map(l => l.de).sort()[0]) : null)
export const premierConseil = lieux => ajouteJours(lieux.map(l => l.de).sort()[0], -JOURS_AVANT)

// ─── usePrevisions ──────────────────────────────────────────────────────

// Les jours prévus pour ces lieux, ou null tant qu'on ne sait pas. Sans réseau : null aussi, plutôt qu'une erreur.
export function usePrevisions(lieux, actif) {
  const cle = JSON.stringify(lieux)
  const [lu, setLu] = useState(null)
  useEffect(() => {
    if (!actif || !lieux.length) return
    let ici = true
    meteoDuSejour(JSON.parse(cle)).then(jours => ici && setLu({ cle, jours })).catch(() => {})
    return () => { ici = false }
  }, [cle, actif])
  return lu?.cle === cle ? lu.jours : null
}

// ─── WeatherStrip ──────────────────────────────────────────────────────

const NUAGE = 'M14 38h24a9 9 0 0 0 1-18 13 13 0 0 0-25-2 10 10 0 0 0 0 20Z'
const genre = c => (c === 0 ? 'soleil' : c <= 2 ? 'eclaircie' : c === 3 ? 'nuage' : c <= 48 ? 'brume' : c >= 95 ? 'orage' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'neige' : 'pluie')

// Le ciel, dessiné avec les couleurs du site
export function Ciel({ code, nuit, size = 40 }) {
  const g = genre(code), astre = nuit ? '#8fb4d9' : '#ffc552'
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 52 52" style={{ display: 'block', flex: 'none' }}>
      {g === 'soleil' && (nuit ? <path d="M33 8a19 19 0 1 0 12 28A17 17 0 0 1 33 8Z" fill={astre} /> : <><circle cx="26" cy="26" r="11" fill={astre} /><path d="M26 5v5M26 42v5M5 26h5M42 26h5M11 11l3.500 3.500M37.500 37.500 41 41M41 11l-3.500 3.500M14.500 37.500 11 41" stroke="#d13f1f" strokeWidth="3.500" strokeLinecap="round" /></>)}
      {g === 'eclaircie' && <circle cx="37" cy="15" r="12" fill="#ffc552" />}
      {g === 'brume' ? <path d="M8 16h28M16 25h28M8 34h24M20 43h22" stroke="#7da7cc" strokeWidth="4.500" strokeLinecap="round" /> : g !== 'soleil' && <path d={NUAGE} fill={['nuage', 'eclaircie', 'neige'].includes(g) ? '#8fb9dc' : '#1c5f98'} />}
      {g === 'pluie' && <path d="m17 42-2 6M27 42l-2 6M37 42l-2 6" stroke="#2f7fc4" strokeWidth="3.500" strokeLinecap="round" />}
      {g === 'neige' && <g fill="#1c5f98"><circle cx="16" cy="45" r="2.600" /><circle cx="26" cy="48" r="2.600" /><circle cx="36" cy="45" r="2.600" /></g>}
      {g === 'orage' && <path d="m28 32-8 10h6l-2 9 9-12h-6l3-7Z" fill="#ffc552" stroke="#1d1838" strokeWidth="1.500" strokeLinejoin="round" />}
    </svg>
  )
}

export function WeatherStrip({ lat, lon }) {
  const { weather, loading } = useWeather(lat, lon)
  if (!lat || !lon) return <p className="q9-vide-liste">Indique la ville du séjour pour voir la météo.</p>
  if (loading) return <p className="q9-vide-liste">Je regarde le ciel…</p>
  if (!weather) return <p className="q9-vide-liste">La météo ne répond pas pour le moment.</p>

  const maintenant = weather.hours.find(h => h.isNow)
  const suite = weather.hours.filter(h => h.h >= (maintenant ? maintenant.h : 6))
  const nuit = h => h < parseInt(weather.sunrise) || h > parseInt(weather.sunset)

  return (
    <div className="q9-meteo">
      <div className="q9-meteo-tete">
        <Ciel code={weather.wc ?? maintenant?.wc ?? 3} nuit={maintenant && nuit(maintenant.h)} size={92} />
        <strong>{weather.temp}°</strong>
        <p><b>{weather.label}</b><br />Ressenti {weather.feelsLike}°</p>
      </div>
      <dl>
        {[['Mini, maxi', `${weather.tempMin}° / ${weather.tempMax}°`], ['Vent', `${weather.wind} km/h`], ['Risque de pluie', `${weather.rainProb} %`], ['Soleil', `${weather.sunrise} à ${weather.sunset}`]].map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}
      </dl>
      <ul tabIndex={0} aria-label="Prévisions heure par heure">
        {suite.map((h, i) => <li key={i} className={h.isNow ? 'la' : undefined}><span>{h.isNow ? 'Là' : `${h.h} h`}</span><Ciel code={h.wc} nuit={nuit(h.h)} /><b>{h.temp}°</b></li>)}
      </ul>
      {weather.hasStorm && <p className="q9-alerte">Orages prévus : prudence en montagne.</p>}
    </div>
  )
}

// ─── SurPlace ──────────────────────────────────────────────────────────

const ICI = Intl.DateTimeFormat().resolvedOptions().timeZone
const heure = (d, timeZone) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone })
const date = (d, timeZone) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone })
// Minutes d'avance d'un fuseau sur l'heure universelle, à cet instant (l'heure d'été est comprise)
const avance = (d, timeZone) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map(x => [x.type, +x.value])); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d / 60000) * 60000) / 60000) }
const ecartDit = m => { const a = Math.abs(m), h = Math.floor(a / 60), mn = a % 60; return `${h ? h + ' h' : ''}${h && mn ? ' ' : ''}${mn ? `${mn} min` : ''} ${m > 0 ? 'de plus' : 'de moins'} que là-bas` }

function useHeure() {
  const [d, setD] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setD(x => { const n = new Date(); return n.getMinutes() === x.getMinutes() && n - x < 60000 ? x : n }), 1000); return () => clearInterval(id) }, [])
  return d
}

// Le fuseau du lieu vient avec la météo. On le garde pour que l'heure reste juste sans réseau.
export function useFuseau(lat, lon, zone) {
  const cle = cleFuseau(lat, lon)
  useEffect(() => { if (cle && zone) retiens(cle, zone) }, [cle, zone])
  if (zone || !cle) return zone || ''
  return lisTexte(cle)
}

export function useAlertes(trip, vid) {
  const today = getTodayStr(), lieux = lieuxDe(trip, vid, today), avant = dansCombien(lieux, today), moi = trip.voyageurs?.find(v => v.id === vid), mes = moi ? datesOf(moi, trip) : null
  const jours = usePrevisions(lieux, avant !== null && avant <= HORIZON)
  const programme = seulementMoi(daysOf(trip), vid).filter(d => d.date && (!mes || mes.includes(d.date)))
  return alertes(jours, programme, today, (trip.destinations?.length || 0) > 1)
}

const ListeAlertes = ({ l }) => <>
  <ul>{l.map(a => <li key={a.id} className={a.grave ? 'grave' : undefined}><Icon name="alerte" size={22} />{a.texte}</li>)}</ul>
  <small>D'après les prévisions Open-Meteo. En France, les alertes officielles sont sur <a href="https://vigilance.meteofrance.fr" target="_blank" rel="noreferrer">Météo France Vigilance</a>.</small>
</>

export function Alertes({ trip, vid }) {
  const l = useAlertes(trip, vid)
  return l.length > 0 && <div className="q9-alertes" role="status"><ListeAlertes l={l} /></div>
}

// Un mot en volets : une lettre qui change fait tourner son volet, comme sur les vieux panneaux
// `large` : un nom de lieu, dont les volets rétrécissent quand un mot est trop long pour la ligne
export function Volets({ texte, large }) {
  const mots = (texte.length > 28 ? texte.slice(0, 27).trimEnd() + '.' : texte).toUpperCase().match(/[^\s-]+-?|-/g) || []
  return <span className={`q9-volets${large ? ' large' : ''}`} style={{ '--long': Math.max(...mots.map(m => m.length)) }}><span className="q9-lu">{texte}</span><span aria-hidden="true">{mots.map((mot, m) => <span key={m}>{[...mot].map((c, i) => <i key={i + c} className={c === ':' ? 'deux' : c === '-' ? 'trait' : undefined} style={{ '--n': m * 3 + i }}>{c}</i>)}</span>)}</span></span>
}

// L'horloge ronde du quai. La trotteuse avance toute seule, sans redessiner la page.
function Horloge({ d, zone }) {
  const [h, m] = heure(d, zone).split(':').map(Number), aiguille = useRef(null)
  useEffect(() => { const tourne = () => aiguille.current?.setAttribute('transform', `rotate(${new Date().getSeconds() * 6} 50 50)`); tourne(); const id = setInterval(tourne, 1000); return () => clearInterval(id) }, [])
  return (
    <svg className="q9-horloge-quai" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="#fff" stroke="#cfcbe2" strokeWidth="5" />
      {[...Array(60)].map((_, i) => <path key={i} d={i % 5 ? 'M50 9v3' : 'M50 9v9'} stroke="#1d1838" strokeWidth={i % 5 ? 1.2 : 3.4} transform={`rotate(${i * 6} 50 50)`} />)}
      <path d="M50 57V28" stroke="#1d1838" strokeWidth="6" transform={`rotate(${h * 30 + m / 2} 50 50)`} />
      <path d="M50 58V14" stroke="#1d1838" strokeWidth="4.5" transform={`rotate(${m * 6} 50 50)`} />
      <g ref={aiguille} fill="#d13f1f" stroke="#d13f1f"><path d="M50 60V26" strokeWidth="1.8" /><circle cx="50" cy="24" r="4.5" /><circle cx="50" cy="50" r="2" /></g>
    </svg>
  )
}

// En haut du séjour : l'heure et le temps qu'il fait là-bas, sur un panneau de gare
export function SurPlace({ trip, complet, vid, lieu }) {
  const d = useHeure(), { weather } = useWeather(trip.lat, trip.lon), zone = useFuseau(trip.lat, trip.lon, weather?.zone), infos = useAlertes(complet, vid)
  const diff = zone ? avance(d, zone) - avance(d, ICI) : 0, jour = date(d, zone || undefined), chez = date(d)
  const versMeteo = () => montreBloc('meteo')
  return (
    <section className="q9-surplace">
      <div className="q9-in">
        <div className="q9-tableau">
          <div className="q9-tableau-tete"><b>{jour}</b><Horloge d={d} zone={zone || undefined} /></div>
          <ul>
            <li>
              <time><Volets texte={heure(d, zone || undefined)} /></time>
              <Volets large texte={zone ? lieu : 'Heure locale'} />
              {weather && <button className="q9-tableau-ciel" onClick={versMeteo} aria-label={`${weather.temp} degrés, ${weather.label || 'en ce moment'}. Voir la météo heure par heure`}><Ciel code={weather.wc ?? 3} nuit={weather.nuit} size={46} /><Volets texte={`${weather.temp}°`} /><small><u>{weather.label || 'Heure par heure'}</u>Ressenti {weather.feelsLike}°</small></button>}
            </li>
            {diff !== 0 && <li><time><Volets texte={heure(d)} /></time><Volets large texte="Chez toi" /><small>{ecartDit(-diff)}{chez !== jour && `, ${chez.replace(/ \d{4}$/, '')}`}</small></li>}
            <li className="petit"><time><Volets texte={heure(d, 'UTC')} /></time><Volets large texte="UTC" /><small>Heure universelle</small></li>
          </ul>
          {infos.length > 0 && <div className="q9-tableau-infos" role="status"><b>Info voyageurs</b><ListeAlertes l={infos} /></div>}
        </div>
      </div>
    </section>
  )
}

// ─── Plan ──────────────────────────────────────────────────────────────

const abrege = d => cap(jourSemaine(d).slice(0, 3)) + '.'
// « Chalet des Pins, 12 rue du Lac » : le nom suffit sur le plan. Une adresse seule devient « Le logement ».
const nomLogement = a => { const n = (a || '').split(/[,;\n(]| - | – /)[0].trim(); return !n || /^\d/.test(n) ? 'Le logement' : n }

export function useLargeur() {
  // L'élément peut apparaître plus tard, ou disparaître : on suit celui qui est là
  const [el, ref] = useState(null), [[L, H], setTaille] = useState([0, 0])
  useEffect(() => {
    if (!el) return
    const o = new ResizeObserver(([e]) => setTaille([Math.round(e.contentRect.width), Math.round(e.contentRect.height)]))
    o.observe(el)
    return () => o.disconnect()
  }, [el])
  return [ref, L, H]
}

export const PetitTrain = ({ x, y, dos, k = 1 }) => (
  <g className="q9-plan-train" style={{ transform: `translate(${x}px, ${y}px) scale(${dos ? -k : k}, ${k})` }}>
    <g transform="translate(-26 -14)"><path d="M2 20V5Q2 2 5 2H34C43 2 48 10 50 20Z" fill="#ffc552" stroke="#0b1137" strokeWidth="2" /><path d="M7 7H14V12H7ZM18 7H25V12H18ZM29 7H35C38 7 41 9 42 12H29Z" fill="#0b1137" /></g>
  </g>
)
export const Maison = ({ x, y, r = 24 }) => <g><circle cx={x} cy={y} r={r} fill="#fff" /><path d={`M${x - 11} ${y + 1}L${x} ${y - 10}L${x + 11} ${y + 1}V${y + 11}H${x - 11}Z`} fill="#1d1838" /></g>

function Carte({ trip, monDebut, lieu, choisi, prochain, onDetail }) {
  const { ligne, arret } = choisi, [pied, setPied] = useState('')
  const ou = arret.lieu?.trim()
  useEffect(() => {
    let la = true
    setPied('')
    if (ou && !exemple.actif) depuisLogement(ou, trip.accommodation, lieu, { lat: trip.lat, lon: trip.lon }).then(t => la && setPied(t))
    return () => { la = false }
  }, [ou, trip.accommodation, lieu])
  const quand = `${jourSemaine(ligne.date)}${arret.startTime ? ` ${heureDite(arret.startTime)}` : ''}`
  return (
    <div className="q9-plan-fiche" aria-live="polite">
      <small>{prochain ? `Prochain arrêt, ${quand}` : arret.done ? `${cap(quand)}, déjà fait` : cap(quand)}</small>
      <h3>{arret.title}</h3>
      {(ou || arret.subtitle) && <p>{ou || arret.subtitle}</p>}
      {(pied || (exemple.actif && arret.pied)) && <p>{pied || arret.pied}</p>}
      <div>
        {ou ? <a className="q9-btn q9-jaune" href={itineraire(avecVille(ou, arret.type === 'voyage' ? '' : lieu))} target="_blank" rel="noreferrer">Y aller</a>
          : arret.type !== 'voyage' && <a className="q9-btn q9-jaune" href={surLaCarte(avecVille(arret.title, lieu))} target="_blank" rel="noreferrer">Chercher sur la carte</a>}
        <button className="q9-btn" onClick={() => onDetail(arret, ligne)}>Voir le détail</button>
      </div>
    </div>
  )
}

// `monDebut` : mon premier jour, où le trajet arrive au logement
export function Plan({ trip, monDebut, lieu, onDetail, onJour }) {
  const [ref, L] = useLargeur()
  const lignes = useMemo(() => lignesDe(trip.days), [trip.days])
  const zone = useFuseau(trip.lat, trip.lon, '')
  const [, tic] = useState(0)
  useEffect(() => { const id = setInterval(() => tic(n => n + 1), 60000); return () => clearInterval(id) }, [])
  const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: zone || undefined })
  const suivant = prochainArret(lignes, getTodayStr(), heure)

  const large = L >= 620, date0 = trip.days?.some(d => d.date === monDebut) ? monDebut : trip.days?.[0]?.date
  const pages = useMemo(() => pagesDe(lignes, date0, large), [lignes, date0, large])
  const pageDe = id => Math.max(0, pages.findIndex(p => p.some(b => b.ligne.id === id)))
  const [page, setPage] = useState(null) // null : celle du prochain arrêt
  const n = Math.min(page ?? pageDe(suivant?.ligne.id), pages.length - 1)
  const [jour, setJour] = useState('')
  const [touche, setTouche] = useState(null) // { jour, id }

  const plan = useMemo(() => (L && pages[n] ? dessine(pages[n], L) : null), [pages, n, L])
  if (!lignes.length) return null

  const jours = [...new Set((pages[n] || []).map(b => b.ligne))]
  const trouveArret = t => { const ligne = t && jours.find(l => l.id === t.jour), arret = ligne?.arrets.find(a => a.id === t.id); return arret && { ligne, arret } }
  const premier = l => { const libre = l.arrets.find(a => !a.done) || l.arrets[0]; return { ligne: l, arret: suivant?.ligne === l ? suivant.arret : libre } }
  const actif = jours.some(l => l.id === jour) ? jour : ''
  const choisi = trouveArret(touche) || (actif ? premier(jours.find(l => l.id === actif)) : jours.includes(suivant?.ligne) ? suivant : premier(jours[0]))
  const train = plan && suivant && placeTrain(plan, suivant.arret.id)
  const va = p => { setPage(p); setJour(''); setTouche(null) }
  const nomJour = l => (lignes.length > 6 ? `${abrege(l.date)} ${+l.date.slice(8)}` : cap(jourSemaine(l.date)))

  return (
    <section className="q9-plan" id="plan">
      <svg className="q9-plan-monts" aria-hidden="true" viewBox="0 0 1280 300" preserveAspectRatio="xMidYMax slice"><path d="M0 210L170 90L260 150L430 20L560 150L700 70L860 190L1010 60L1140 160L1280 100V300H0Z" fill="#182257" /><path d="M0 260C200 190 340 250 520 220S900 200 1280 250V300H0Z" fill="#26387a" /></svg>
      <div className="q9-in">
        <div className="q9-plan-texte">
          <h2>Le plan du séjour</h2>
          <p>Chaque jour est une ligne. Le logement est la correspondance.</p>
          {pages.length > 1 && (
            <div className="q9-plan-pages">
              <button aria-label="Les jours d'avant" disabled={!n} onClick={() => va(n - 1)}><Icon name="gauche" size={20} /></button>
              <span>{jours.length > 1 ? `${jours[0].date.slice(0, 7) === jours.at(-1).date.slice(0, 7) ? +jours[0].date.slice(8) : jourMois(jours[0].date)} au ${jourMois(jours.at(-1).date)}` : jourMois(jours[0].date)}</span>
              <button aria-label="Les jours d'après" disabled={n === pages.length - 1} onClick={() => va(n + 1)}><Icon name="droite" size={20} /></button>
            </div>
          )}
          {jours.length > 1 && (
            <div className="q9-plan-puces" role="group" aria-label="Voir un seul jour">
              <button aria-pressed={!actif} onClick={() => { setJour(''); setTouche(null) }}>Tout</button>
              {jours.map(l => <button key={l.id} aria-pressed={actif === l.id} onClick={() => { setJour(l.id); setTouche(null) }}><i style={{ background: l.couleur }} />{nomJour(l)}</button>)}
            </div>
          )}
        </div>
        <div className="q9-plan-carte" ref={ref} style={{ height: plan?.H || 440 }}>
          {plan && <>
            <svg width={plan.L} height={plan.H} viewBox={`0 0 ${plan.L} ${plan.H}`} aria-hidden="true">
              {plan.branches.map((b, i) => <path key={i} className={actif && b.ligne.id !== actif ? 'pale' : undefined} d={b.d} fill="none" stroke={b.ligne.couleur} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />)}
              {plan.branches.flatMap((b, i) => b.arrets.map((a, k) => <circle key={`${i}-${k}`} className={actif && b.ligne.id !== actif ? 'pale' : undefined} cx={a.x} cy={a.y} r={choisi.arret === a.arret ? 13 : 10} fill={a.arret?.done || choisi.arret === a.arret ? b.ligne.couleur : '#0b1137'} stroke={choisi.arret === a.arret ? '#fff' : b.ligne.couleur} strokeWidth="5" />))}
              <Maison {...plan.hub} />
              {train && !(actif && suivant.ligne.id !== actif) && <PetitTrain {...train} k={plan.large ? 1.25 : 1} />}
            </svg>
            <b className={`q9-plan-hub ${plan.nomHub.cote}`} style={{ left: plan.nomHub.x, top: plan.nomHub.y, maxWidth: plan.nomHub.w }}>{nomLogement(trip.accommodation)}</b>
            {plan.branches.flatMap((b, i) => b.arrets.map((a, k) => (
              <button key={`${i}-${k}`} className={`q9-plan-arret ${a.cote}${actif && b.ligne.id !== actif ? ' pale' : ''}`} style={{ left: a.x, top: a.y, '--w': `${a.w}px` }} aria-pressed={a.arret ? choisi.arret === a.arret : undefined}
                onClick={() => (a.arret ? setTouche({ jour: b.ligne.id, id: a.arret.id }) : onJour(b.ligne.id))}>
                <span>{a.arret ? a.arret.title : `Et ${a.reste} autres`}</span>
                <small>{a.arret ? [abrege(b.ligne.date), heureDite(a.arret.startTime)].filter(Boolean).join(' ') : 'Voir le jour'}</small>
              </button>
            )))}
          </>}
        </div>
        <Carte trip={trip} lieu={lieu} choisi={choisi} prochain={choisi.arret === suivant?.arret} onDetail={onDetail} />
      </div>
    </section>
  )
}

// ─── Bord ──────────────────────────────────────────────────────────────

const attente = n => (n < 1 ? 'maintenant' : n < 60 ? `dans ${n} minute${n > 1 ? 's' : ''}` : `dans ${Math.floor(n / 60)} h${n % 60 ? ` ${String(n % 60).padStart(2, '0')}` : ''}`)

// Où en est la journée. L'écran est posé devant tout le monde : rien de ce qui est « pour moi » n'y passe.
export function bordDe(trip, date, now) {
  const days = daysOf(trip).filter(d => d.date).sort((a, b) => a.date.localeCompare(b.date)), n = days.findIndex(d => d.date === date), jour = days[n]
  const suite = d => (d?.activities || []).filter(a => !a.pour && !a.skipped).sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'))
  const l = suite(jour), arrets = l.filter(a => a.startTime), i = arrets.findIndex(a => !a.done && enMinutes(a.startTime) >= now)
  const encours = i < 0 ? arrets.findLast(a => !a.done && enMinutes(a.startTime) <= now && now < (a.endTime ? enMinutes(a.endTime) : enMinutes(a.startTime) + (a.durationMin || 60))) : null
  // Entre deux arrêts, le train avance avec l'heure
  const place = i < 0 ? arrets.length - 1 : i === 0 ? 0 : i - 1 + Math.min(1, Math.max(0, (now - enMinutes(arrets[i - 1].startTime)) / Math.max(1, enMinutes(arrets[i].startTime) - enMinutes(arrets[i - 1].startTime))))
  return { n, total: days.length, arrets, prochain: arrets[i] || null, encours: encours || null, i, place, libres: l.filter(a => !a.startTime), demain: suite(days[n + 1])[0], matos: [...new Map(l.filter(a => !a.done).flatMap(a => a.gear || []).map(x => [x.toLowerCase(), x])).values()], soir: (trip.repas || []).find(r => r.date === date && r.moment === 'soir') }
}

export function Bord({ trip, complet, lieu, onClose }) {
  const [d, setD] = useState(() => new Date()), boite = useRef(null), quitter = useRef(onClose), { weather } = useWeather(trip.lat, trip.lon)
  quitter.current = onClose
  useEffect(() => { const id = setInterval(() => setD(new Date()), 5000); return () => clearInterval(id) }, [])
  // Plein écran quand l'appareil le permet, et l'écran reste allumé
  useEffect(() => {
    let verrou, parti = false, plein = false
    const allume = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then(v => { if (parti) v.release(); else verrou = v }).catch(() => {})
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); quitter.current() } }
    const change = () => { if (document.fullscreenElement) plein = true; else if (plein) quitter.current() }
    allume(); boite.current.focus()
    boite.current.requestFullscreen?.().catch(() => {})
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('visibilitychange', allume); document.addEventListener('keydown', touche, true); document.addEventListener('fullscreenchange', change)
    return () => {
      parti = true; verrou?.release().catch(() => {}); document.body.style.overflow = avant
      document.removeEventListener('visibilitychange', allume); document.removeEventListener('keydown', touche, true); document.removeEventListener('fullscreenchange', change)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [])
  const date = getTodayStr(), b = bordDe(complet, date, d.getHours() * 60 + d.getMinutes())
  const [sur, titre] = b.prochain ? [`Prochain arrêt, ${attente(enMinutes(b.prochain.startTime) - d.getHours() * 60 - d.getMinutes())}`, b.prochain.title]
    : b.encours ? ['En ce moment', b.encours.title]
      : b.arrets.length ? ['Terminus pour aujourd\'hui', b.demain ? `Demain, ${b.demain.title}` : 'Bonne soirée'] : ['Aucune heure fixée', b.libres[0]?.title || 'La journée est à vous']
  const cuisine = b.soir && enListe(cuisiniers(complet, b.soir)), sorte = b.arrets.length < 2 ? ' seul' : ''
  return createPortal(
    <div className="q9 q9-bord" role="dialog" aria-modal="true" aria-label="Écran de bord" tabIndex={-1} ref={boite}>
      <header>
        <div><p>{cap(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}{b.n >= 0 && `, jour ${b.n + 1} sur ${b.total}`}</p><h2>{lieu}</h2></div>
        {weather && <span className="q9-bord-ciel"><Ciel code={weather.wc ?? 3} nuit={weather.nuit} size={52} />{weather.temp}°</span>}
        <time>{d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time>
        <button onClick={onClose} aria-label="Fermer l'écran de bord"><Icon name="croix" size={26} /></button>
      </header>
      <div className="q9-bord-suite" aria-live="polite"><p>{sur}</p><h1 className={titre.length > 34 ? 'long' : undefined}>{titre}</h1>{(b.prochain || b.encours)?.lieu && <span>{(b.prochain || b.encours).lieu}</span>}</div>
      {b.arrets.length > 0 && <ol className={`q9-bord-ligne${sorte}`} style={{ '--nb': b.arrets.length, '--ou': b.place }}>
        {b.arrets.map((a, i) => <li key={a.id} className={a.done || (b.i < 0 ? a !== b.encours : i < b.i) ? 'passe' : i === b.i || a === b.encours ? 'la' : undefined}><b>{a.title}</b><time>{heureDite(a.startTime)}</time></li>)}
        <li className="q9-bord-train" aria-hidden="true"><svg viewBox="0 0 52 22"><path d="M2 20V5Q2 2 5 2H34C43 2 48 10 50 20Z" fill="#fff" stroke="#0b1137" strokeWidth="2" /><path d="M7 7H14V12H7ZM18 7H25V12H18ZM29 7H35C38 7 41 9 42 12H29Z" fill="#0b1137" /></svg></li>
      </ol>}
      <footer>{b.matos.length > 0 && <span>Dans le sac : {b.matos.slice(0, 5).join(', ').toLowerCase()}</span>}{b.soir && <span>Ce soir : {b.soir.plat || 'le dîner'}{cuisine && `, par ${cuisine}`}</span>}</footer>
    </div>, document.body)
}
