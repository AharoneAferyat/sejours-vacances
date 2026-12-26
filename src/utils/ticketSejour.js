// Le ticket de caisse du séjour : les dépenses du groupe, le total, qui doit quoi. L'image se fait sur l'appareil.
import { calcBalances } from './budget'
import { daysOf } from './presence'

const argent = n => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, ' ')
const MAX = 10

export function lignesDuTicket(trip) {
  const l = (trip.expenses || []).filter(e => !e.settled && e.type !== 'perso' && parseFloat(e.amount) > 0), somme = x => x.reduce((s, e) => s + parseFloat(e.amount), 0)
  // Deux fois « Courses » : une seule ligne, « Courses ×2 »
  const groupes = [...l.reduce((m, e) => { const k = (e.label || 'Dépense').trim(), c = k.toLowerCase(), g = m.get(c) || { nom: k, n: 0, total: 0 }; g.n++; g.total += parseFloat(e.amount); return m.set(c, g) }, new Map()).values()].sort((a, b) => b.total - a.total)
  const vus = groupes.length > MAX ? groupes.slice(0, MAX - 1) : groupes, reste = groupes.slice(vus.length)
  const gens = trip.voyageurs || [], { balances, debts } = calcBalances(trip.expenses || [], gens, trip), total = somme(l)
  const faites = daysOf(trip).flatMap(d => d.activities || []).filter(a => !a.pour && !a.skipped), km = faites.reduce((s, a) => s + (parseFloat(a.distanceKm) || 0), 0), montee = faites.reduce((s, a) => s + (parseFloat(a.dplus) || 0), 0)
  return {
    achats: [...vus.map(g => [g.nom + (g.n > 1 ? ` ×${g.n}` : ''), argent(g.total)]), ...(reste.length ? [[`${reste.length} autres achats`, argent(reste.reduce((s, g) => s + g.total, 0))]] : [])],
    total: argent(total) + ' €', chacun: gens.length > 1 ? argent(total / gens.length) + ' €' : '',
    dettes: gens.length > 1 && total > 0 ? [...debts.map(d => [`${d.from.name} doit à ${d.to.name}`, argent(d.amount)]), ...gens.filter(v => !debts.some(d => d.from.id === v.id || d.to.id === v.id) && Math.abs(balances[v.id] || 0) <= .05).map(v => [v.name, 'à jour'])].slice(0, 12) : [],
    exploits: [km > 0 && ['Km parcourus', String(Math.round(km))], montee > 0 && ['Mètres de montée', String(Math.round(montee))], ['Activités', String(faites.length)], ['Fous rires', 'trop']].filter(Boolean),
  }
}

const fr = (d, o) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', o)
const dates = t => (!t.startDate ? '' : !t.endDate || t.endDate === t.startDate ? fr(t.startDate, { day: 'numeric', month: 'long', year: 'numeric' }) : `${fr(t.startDate, t.startDate.slice(0, 7) === t.endDate.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} au ${fr(t.endDate, { day: 'numeric', month: 'long', year: 'numeric' })}`)

export async function imageTicket(trip) {
  await Promise.all([document.fonts.load("800 60px 'Big Shoulders Display'"), document.fonts.load('600 30px Figtree')]).catch(() => {})
  const t = lignesDuTicket(trip), W = 1080, X = 130, L = W - 2 * X, M = X + 56, D = X + L - 56, N = '#1d1838', titre = n => `800 ${n}px 'Big Shoulders Display', Impact, sans-serif`, texte = (g, n) => `${g} ${n}px Figtree, sans-serif`
  const blocs = [t.achats, t.dettes, t.exploits].filter(l => l.length), H = 330 + blocs.reduce((s, l) => s + l.length * 50 + 66, 0) + (t.chacun ? 200 : 136) + 330
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d')
  x.fillStyle = '#c93a1b'; x.fillRect(0, 0, W, H); x.fillStyle = N; x.fillRect(0, 0, W, 86)
  const bas = H - 70, dents = 20, pas = L / dents
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(X, 56); x.lineTo(X + L, 56); x.lineTo(X + L, bas); for (let i = 1; i <= dents; i++) x.lineTo(X + L - i * pas, bas + (i % 2 ? -22 : 0)); x.fill()
  x.fillStyle = N
  const coupe = (s, max) => { if (x.measureText(s).width <= max) return s; let r = s; while (r && x.measureText(r + '…').width > max) r = r.slice(0, -1); return r.trimEnd() + '…' }
  const centre = (s, y, police) => { x.font = police; x.textAlign = 'center'; x.fillText(coupe(s, L - 112), W / 2, y); x.textAlign = 'left' }
  const ligne = (a, b, y, police) => { x.font = police; const w = x.measureText(b).width; x.fillText(coupe(a, D - M - w - 30), M, y); x.textAlign = 'right'; x.fillText(b, D, y); x.textAlign = 'left' }
  const tirets = y => { x.strokeStyle = N; x.lineWidth = 3; x.setLineDash([12, 9]); x.beginPath(); x.moveTo(M, y); x.lineTo(D, y); x.stroke(); x.setLineDash([]) }
  centre('Wagon 9', 150, titre(84)); centre(trip.name, 204, texte(700, 34)); centre(dates(trip), 250, texte(500, 30))
  let y = 290
  const bloc = l => { tirets(y); y += 58; l.forEach(([a, b]) => { ligne(a, b, y, texte(500, 32)); y += 50 }); y += 8 }
  if (t.achats.length) bloc(t.achats)
  tirets(y); y += 74; ligne('Total du groupe', t.total, y, titre(54)); y += 64
  if (t.chacun) { ligne('En moyenne par personne', t.chacun, y, titre(44)); y += 64 }
  y -= 22
  if (t.dettes.length) bloc(t.dettes)
  bloc(t.exploits)
  y += 8
  for (let i = 0, p = M; p < D - 12; i++) { const w = [6, 12, 9, 4, 15][i * 7 % 5]; x.fillRect(p, y, w, 110); p += w + [6, 9, 5][i % 3] }
  centre('Merci de votre visite, à bientôt sur le quai.', y + 160, texte(500, 28))
  return new Promise((oui, non) => c.toBlob(b => (b ? oui(b) : non(new Error('image'))), 'image/png'))
}
