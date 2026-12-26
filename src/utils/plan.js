// « Le plan du séjour » : chaque jour est une ligne de métro, le logement est la correspondance.
// Aucun lieu n'est nécessaire : c'est un schéma, pas une carte.
import { ecart } from './texte'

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
