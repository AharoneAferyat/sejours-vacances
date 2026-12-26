// « Ton réseau » : chaque séjour terminé ouvre une gare, à sa vraie place sur la carte
import { distanceKm } from './lieux'

const PAS = 50 // le fichier garde des cinquantièmes de degré, chaque point compté depuis le précédent
export const lisPays = brut => brut.map(([nom, ...anneaux]) => ({
  nom, anneaux: anneaux.map(l => {
    const pts = []
    let x = 0, y = 0, x0 = 999, x1 = -999, y0 = 999, y1 = -999
    for (let i = 0; i < l.length; i += 2) { x += l[i]; y += l[i + 1]; const a = x / PAS, b = y / PAS; pts.push([a, b]); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b) }
    return { pts, x0, x1, y0, y1 }
  }),
}))

const dedans = ({ pts }, x, y) => {
  let la = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) la = !la }
  return la
}
// Sur une côte, le contour allégé peut passer à côté de la ville : on regarde un peu autour
export function paysDe(pays, { lat, lon }) {
  for (const e of [0, .1, .3]) for (const [dx, dy] of e ? [[e, 0], [-e, 0], [0, e], [0, -e]] : [[0, 0]]) {
    const p = pays.find(c => c.anneaux.some(a => lon + dx >= a.x0 && lon + dx <= a.x1 && lat + dy >= a.y0 && lat + dy <= a.y1 && dedans(a, lon + dx, lat + dy)))
    if (p) return p.nom
  }
  return ''
}

// Les lieux d'un séjour, dans l'ordre du voyage
export const lieuxDuSejour = t => (t.destinations?.length ? t.destinations.map(d => ({ nom: d.name || '', lat: d.lat, lon: d.lon })) : [{ nom: t.destination || t.name || '', lat: t.lat, lon: t.lon }])
const court = n => n.split(/[,(]/)[0].trim()

// Une gare par lieu. Revenir au même endroit ne crée pas une deuxième gare. `lieux(t)` : les lieux dont on connaît la place.
export function garesDe(trips, lieux) {
  const gares = [], trajets = []
  for (const t of trips) {
    const l = lieux(t).map(p => {
      let g = gares.find(x => distanceKm(x, p) < 12)
      if (!g) gares.push(g = { id: `${p.lat},${p.lon}`, nom: court(p.nom), lat: p.lat, lon: p.lon, trips: [] })
      if (!g.trips.includes(t)) g.trips.push(t)
      return g
    })
    if (l.length) trajets.push({ trip: t, gares: l })
  }
  return { gares, trajets }
}

const R = 180 / Math.PI, merc = lat => R * Math.log(Math.tan(Math.PI / 4 + Math.max(-80, Math.min(80, lat)) / R / 2))

// Le cadrage : toutes les gares visibles, sans zoomer jusqu'à la rue
export function cadre(points, L, H) {
  const xs = points.map(p => p.lon), ys = points.map(p => merc(p.lat)), marge = L < 500 ? 46 : 80
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const k = Math.min((L - marge * 2) / Math.max(x1 - x0, .01), (H - marge * 2) / Math.max(y1 - y0, .01), L / 9), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  return { L, H, k, x: lon => L / 2 + (lon - cx) * k, y: lat => H / 2 - (merc(lat) - cy) * k }
}

export function dessinePays(pays, c) {
  const vu = a => c.x(a.x1) > -5 && c.x(a.x0) < c.L + 5 && c.y(a.y0) > -5 && c.y(a.y1) < c.H + 5
  return pays.map(p => p.anneaux.filter(vu).map(a => {
    let d = '', ax = 0, ay = 0
    a.pts.forEach(([lon, lat], i) => {
      const x = Math.round(c.x(lon) * 10) / 10, y = Math.round(c.y(lat) * 10) / 10
      if (i && Math.abs(x - ax) + Math.abs(y - ay) < 1) return // moins d'un pixel : ça ne se voit pas
      d += `${i ? 'L' : 'M'}${x} ${y}`; ax = x; ay = y
    })
    return d + 'Z'
  }).join('')).filter(Boolean).join('')
}

export function rail(a, b) {
  const k = .13, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
  return `M${a.x} ${a.y}Q${(mx - (b.y - a.y) * k).toFixed(1)} ${(my + (b.x - a.x) * k).toFixed(1)} ${b.x} ${b.y}`
}

// Un nom à côté de chaque gare, sans qu'ils se touchent. Un nom qui n'a pas de place attend qu'on touche sa gare.
export function poseNoms(points, L, H, police) {
  const pris = points.map(p => ({ x0: p.x - 15, x1: p.x + 15, y0: p.y - 15, y1: p.y + 15 })), libre = r => r.x0 > 4 && r.x1 < L - 4 && r.y0 > 4 && r.y1 < H - 4 && !pris.some(q => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0)
  return points.map(p => {
    const w = Math.max(p.nom.length * police * .47, (p.sous || '').length * 7.6) + 4, h = police + (p.sous ? 18 : 0), e = p.maison ? 28 : 17
    const essais = { droite: [p.x + e, p.y - h / 2], gauche: [p.x - e - w, p.y - h / 2], haut: [p.x - w / 2, p.y - e - h], bas: [p.x - w / 2, p.y + e], 'bas-gauche': [p.x + 10 - w, p.y + e], 'bas-droite': [p.x - 10, p.y + e], 'haut-gauche': [p.x + 10 - w, p.y - e - h], 'haut-droite': [p.x - 10, p.y - e - h] }
    for (const [cote, [x, y]] of Object.entries(essais)) { const r = { x0: x, x1: x + w, y0: y, y1: y + h }; if (libre(r)) { pris.push(r); return cote } }
    return ''
  })
}
