import { typeDe } from '../data/defaults'
import { loadImage } from './ticketImage'
import { datesOf, tripDates } from './presence'
import { meConcerne } from './prive'
import { nombre } from './texte'

export const FORMATS = { story: { nom: 'Story', w: 1080, h: 1920 }, carre: { nom: 'Carré', w: 1080, h: 1080 } }
// Le ciel et les collines prennent la couleur de la saison du voyage
const SAISONS = {
  hiver: { ciel: ['#1b629f', '#9fd0ea', '#fdebc4'], loin: '#8fb3d1', pres: '#1d4468' },
  printemps: { ciel: ['#1b629f', '#a9dcd6', '#fdebc4'], loin: '#7db59a', pres: '#17503f' },
  ete: { ciel: ['#2b2350', '#b8446a', '#f59a4c'], loin: '#96456f', pres: '#2a1b44' },
  automne: { ciel: ['#8a3465', '#e0803f', '#ffd79a'], loin: '#c9956a', pres: '#4d2a2a' },
}
const saisonDe = d => ['hiver', 'hiver', 'printemps', 'printemps', 'printemps', 'ete', 'ete', 'ete', 'automne', 'automne', 'automne', 'hiver'][+d.slice(5, 7) - 1]
const s = n => (n > 1 ? 's' : '')

// Mes chiffres à moi : mes jours, et les activités faites pendant que j'étais là
export function chiffres(trip, moi) {
  const v = trip.voyageurs?.find(x => x.id === moi), dates = v ? datesOf(v, trip) : tripDates(trip)
  const jours = (trip.destinations?.length ? trip.destinations : [trip]).flatMap(e => e.days || []).filter(d => dates.includes(d.date)).sort((a, b) => a.date.localeCompare(b.date))
  const faites = jours.flatMap(d => (d.activities || []).filter(a => !a.skipped && meConcerne(a, moi))), somme = k => faites.reduce((t, a) => t + (parseFloat(a[k]) || 0), 0)
  // Les trajets et les repas ne sont pas des souvenirs à mettre en avant
  const sorties = faites.filter(a => !['voyage', 'repas', 'repos'].includes(typeDe(a.type))), km = somme('distanceKm'), montee = somme('dplus')
  const force = a => (parseFloat(a.distanceKm) || 0) + (parseFloat(a.dplus) || 0) / 50 + (a.notes?.length || 0) * 3
  return {
    dates,
    cases: [[dates.length, `jour${s(dates.length)}`], km > 0 && [nombre(Math.round(km)), 'km parcourus'], montee > 0 && [nombre(Math.round(montee)), 'm de montée'], sorties.length > 0 && [sorties.length, `sortie${s(sorties.length)}`], trip.voyageurs?.length > 1 && [trip.voyageurs.length, 'à bord']].filter(Boolean).slice(0, 4),
    moments: [...new Map([...sorties].sort((a, b) => force(b) - force(a)).map(a => [a.title.trim().toLowerCase(), a.title.trim()])).values()].slice(0, 12),
  }
}
const periode = d => {
  const f = (x, o) => new Date(x + 'T00:00:00').toLocaleDateString('fr-FR', o), a = d[0], b = d.at(-1)
  if (!a) return ''
  return a === b ? f(a, { day: 'numeric', month: 'long', year: 'numeric' }) : `${f(a, a.slice(0, 7) === b.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} au ${f(b, { day: 'numeric', month: 'long', year: 'numeric' })}`
}

// Le souvenir à partager. `photo` : adresse ou image du groupe. `credit` : auteur de la photo, si elle vient d'Unsplash.
export async function bilanImage(trip, { moi, format, photo, credit, moments, prenoms }) {
  await Promise.all([document.fonts.load("800 100px 'Big Shoulders Display'"), document.fonts.load('700 40px Figtree')]).catch(() => {})
  const image = await loadImage(photo), { w, h } = FORMATS[format], story = format === 'story', { dates, cases } = chiffres(trip, moi)
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'), teinte = SAISONS[dates[0] ? saisonDe(dates[0]) : 'ete']
  const titre = n => `800 ${n}px 'Big Shoulders Display', Impact, sans-serif`, texte = (g, n) => `${g} ${n}px Figtree, sans-serif`
  const ecrit = (t, px, py, font, couleur, max = 840) => { x.font = font; x.fillStyle = couleur; x.fillText(t, px, py, max) }
  const coupe = (t, font, max) => { x.font = font; if (x.measureText(t).width <= max) return t; let r = t; while (r && x.measureText(r + '…').width > max) r = r.slice(0, -1); return r.trimEnd() + '…' }

  const ciel = x.createLinearGradient(0, 0, 0, h); teinte.ciel.forEach((k, i) => ciel.addColorStop(i / 2, k)); x.fillStyle = ciel; x.fillRect(0, 0, w, h)
  ;[[teinte.loin, .8, [.72, .86, .7, .84, .74]], [teinte.pres, .9, [.9, .82, .93, .85, .92]]].forEach(([k, , p]) => {
    x.fillStyle = k; x.beginPath(); x.moveTo(0, h); p.forEach((y, i) => x.lineTo(w * i / 4, h * y)); x.lineTo(w, h); x.fill()
  })

  // Dans une story, le haut et le bas sont cachés par les boutons de l'appli : le billet reste au milieu
  const X = story ? 70 : 60, Y = story ? 250 : 50, L = w - 2 * X, H = story ? 1290 : 880, P = story ? 620 : 420, M = X + 50, U = L - 100
  x.save(); x.beginPath(); x.roundRect(X, Y, L, H, 40); x.clip()
  x.fillStyle = '#fff'; x.fillRect(X, Y, L, H); x.fillStyle = '#d13f1f'; x.fillRect(X, Y, L, 90)
  ecrit('Voyage terminé', M, Y + 59, texte(700, 38), '#fff'); x.textAlign = 'right'; ecrit(periode(dates), X + L - 50, Y + 59, texte(700, 34), '#fff', 520); x.textAlign = 'left'
  const py = Y + 90; x.fillStyle = teinte.pres; x.fillRect(X, py, L, P)
  if (image) { const k = Math.max(L / image.width, P / image.height), iw = L / k, ih = P / k; x.drawImage(image, (image.width - iw) / 2, (image.height - ih) * .4, iw, ih, X, py, L, P) }
  const ombre = x.createLinearGradient(0, py + P * .4, 0, py + P); ombre.addColorStop(0, 'rgba(12,10,30,0)'); ombre.addColorStop(1, 'rgba(12,10,30,.85)'); x.fillStyle = ombre; x.fillRect(X, py + P * .4, L, P * .6)
  let n = story ? 140 : 110; for (x.font = titre(n); n > 60 && x.measureText(trip.name).width > U; x.font = titre(n)) n -= 6
  ecrit(coupe(trip.name, titre(n), U), M, py + P - 40, titre(n), '#fff', U)
  if (credit && image) { x.textAlign = 'right'; ecrit(`Photo : ${credit}, Unsplash`, X + L - 24, py + 36, texte(500, 22), 'rgba(255,255,255,.9)', 500); x.textAlign = 'left' }

  let y = py + P + (story ? 140 : 112); const pas = U / cases.length
  cases.forEach(([v, l], i) => { ecrit(String(v), M + pas * i, y, titre(story ? 118 : 92), '#d13f1f', pas - 20); ecrit(l, M + pas * i, y + (story ? 44 : 38), texte(600, 30), '#1d1838', pas - 16) })
  y += story ? 92 : 72
  // La ligne à détacher, avec ses deux encoches
  x.strokeStyle = '#bdb8cf'; x.lineWidth = 4; x.setLineDash([14, 12]); x.beginPath(); x.moveTo(M, y); x.lineTo(X + L - 50, y); x.stroke(); x.setLineDash([])
  const noms = prenoms ? (trip.voyageurs || []).filter(v => v.id !== moi).map(v => v.name) : [], avec = noms.length > 4 ? `${noms.slice(0, 3).join(', ')} et ${noms.length - 3} autres` : noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}` : noms[0]
  y += story ? 70 : 54
  moments.slice(0, story ? 3 : 2).forEach(m => { x.fillStyle = '#ffc552'; x.beginPath(); x.arc(M + 14, y - 13, 14, 0, 7); x.fill(); ecrit(coupe(m, texte(700, story ? 40 : 34), U - 60), M + 48, y, texte(700, story ? 40 : 34), '#1d1838', U - 48); y += story ? 66 : 50 })
  if (avec) ecrit(coupe(`Avec ${avec}`, texte(500, story ? 36 : 30), U), M, y + (story ? 8 : 2), texte(500, story ? 36 : 30), '#514b69', U)
  // Un trou de poinçon par journée
  if (story && dates.length <= 21) { const t = Math.min(60, U / dates.length); dates.forEach((_, i) => { x.beginPath(); x.arc(M + 17 + t * i, Y + H - 52, 15, 0, 7); x.fillStyle = teinte.pres; x.fill() }) }
  x.restore()

  const ly = story ? Y + H + 130 : h - 46, g = story ? 88 : 64; x.font = titre(g); const q = x.measureText('Wagon').width, d = (w - q - g * 1.1) / 2
  ecrit('Wagon', d, ly, titre(g), '#fff'); x.fillStyle = '#ffc552'; x.beginPath(); x.roundRect(d + q + g * .22, ly - g * .88, g * .92, g * 1.05, 14); x.fill(); x.textAlign = 'center'; ecrit('9', d + q + g * .68, ly, titre(g * .95), '#1d1838')
  return new Promise((oui, non) => c.toBlob(b => (b ? oui(b) : non(new Error('image'))), 'image/png'))
}
