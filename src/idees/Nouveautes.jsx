import { useState } from 'react'
import { daysOf } from '../utils/presence'
import { jourNumero } from '../utils/texte'

// « Depuis ta dernière visite » : l'appareil garde un résumé du séjour, et le compare à ce qu'il reçoit en arrivant.
const cle = id => `q9_vu_${id}`
const lit = id => { try { return JSON.parse(localStorage.getItem(cle(id))) } catch { return null } }
const ecrit = (id, v) => { try { localStorage.setItem(cle(id), JSON.stringify(v)) } catch { /* mémoire pleine : tant pis */ } }

export const resume = t => ({
  g: Object.fromEntries((t.voyageurs || []).map(v => [v.id, v.name])),
  a: Object.fromEntries(daysOf(t).flatMap(d => (d.activities || []).map(a => [a.id, [a.title, d.date, a.startTime || '']]))),
  d: Object.fromEntries((t.expenses || []).filter(e => !e.settled).map(e => [e.id, e.label])),
  t: Object.fromEntries((t.taches || []).filter(x => x.vid).map(x => [x.id, [x.texte, x.vid]])),
  l: [t.accommodation || '', t.startDate || '', t.endDate || ''],
})

const liste = l => (l.length > 3 ? `${l.slice(0, 3).join(', ')} et ${l.length - 3} de plus` : l.join(', '))
export function compare(avant, apres, moi) {
  const neufs = k => Object.keys(apres[k]).filter(i => !(i in avant[k])), partis = k => Object.keys(avant[k]).filter(i => !(i in apres[k]))
  const change = Object.keys(apres.a).filter(i => avant.a[i] && (avant.a[i][1] !== apres.a[i][1] || avant.a[i][2] !== apres.a[i][2]))
  const taches = Object.keys(apres.t).filter(i => apres.t[i][1] === moi && avant.t[i]?.[1] !== moi)
  return [
    neufs('g').length && ['À bord', liste(neufs('g').map(i => apres.g[i]))],
    partis('g').length && ['Ne vient plus', liste(partis('g').map(i => avant.g[i]))],
    (apres.l[1] !== avant.l[1] || apres.l[2] !== avant.l[2]) && apres.l[1] && ['Nouvelles dates', `${jourNumero(apres.l[1])} au ${jourNumero(apres.l[2]).toLowerCase()}`],
    apres.l[0] !== avant.l[0] && apres.l[0] && ['Logement', apres.l[0]],
    neufs('a').length && ['Au programme', liste(neufs('a').map(i => apres.a[i][0]))],
    change.length && ['Déplacé', liste(change.map(i => `${apres.a[i][0]}, ${jourNumero(apres.a[i][1]).toLowerCase()}${apres.a[i][2] ? ` à ${apres.a[i][2]}` : ''}`))],
    partis('a').length && ['Annulé', liste(partis('a').map(i => avant.a[i][0]))],
    neufs('d').length && ['Dépenses', liste(neufs('d').map(i => apres.d[i]))],
    taches.length && ['Pour toi', liste(taches.map(i => apres.t[i][0]))],
  ].filter(Boolean)
}

// Ce que je change moi-même n'est pas une nouveauté : c'est reporté tout de suite dans le résumé gardé.
const reporte = (vu, avant, apres) => {
  const r = { ...vu, l: apres.l.map((x, i) => (x !== avant.l[i] ? x : vu.l[i])) }
  for (const k of ['g', 'a', 'd', 't']) {
    r[k] = { ...vu[k] }
    for (const i of new Set([...Object.keys(avant[k]), ...Object.keys(apres[k])])) if (JSON.stringify(avant[k][i]) !== JSON.stringify(apres[k][i])) { if (i in apres[k]) r[k][i] = apres[k][i]; else delete r[k][i] }
  }
  return r
}
export function monChangement(avant, apres) {
  for (const t of apres) {
    const a = avant.find(x => x.id === t.id), vu = a && a !== t && lit(t.id)
    if (vu) ecrit(t.id, reporte(vu, resume(a), resume(t)))
  }
}

export default function Nouveautes({ trip, moi }) {
  const [, rafraichit] = useState(0), r = resume(trip)
  let vu = lit(trip.id)
  if (!vu?.g) { vu = r; ecrit(trip.id, r) } // premier passage : tout est nouveau, donc rien à signaler
  const news = compare(vu, r, moi)
  if (!news.length) return null
  return (
    <section className="q9-bleu q9-neuf"><div className="q9-in">
      <h2>Depuis ta dernière visite</h2>
      <dl>{news.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <button className="q9-btn" onClick={() => { ecrit(trip.id, r); rafraichit(n => n + 1) }}>C'est vu</button>
    </div></section>
  )
}
