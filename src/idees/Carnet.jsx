import { useState } from 'react'
import { OPTIONS } from '../options'
import Reseau from './Reseau'
import Tampons from './Tampons'
import { entreBillet } from '../utils/passage'
import { getTodayStr } from '../utils'
import { daysOf, datesOf } from '../utils/presence'
import { tripPhoto } from '../utils/tripPhoto'
import { jourMois, nombre } from '../utils/texte'

// Tous mes voyages terminés, comme un carnet de billets
export default function Carnet({ trips, uid, onOuvrir, onNew }) {
  const [pays, setPays] = useState(0)
  const finis = trips.filter(t => t.endDate && t.endDate < getTodayStr()).sort((a, b) => b.startDate.localeCompare(a.startDate))
  const moi = t => t.voyageurs?.find(v => v.uid === uid)
  const jours = finis.reduce((s, t) => s + (moi(t) ? datesOf(moi(t), t).length : daysOf(t).length), 0)
  const faites = finis.flatMap(t => daysOf(t).flatMap(d => d.activities || [])).filter(a => !a.skipped), km = faites.reduce((s, a) => s + (parseFloat(a.distanceKm) || 0), 0)
  const amis = new Set(finis.flatMap(t => (t.voyageurs || []).filter(v => v.uid !== uid).map(v => v.uid || v.name.trim().toLowerCase()))).size
  const reseau = OPTIONS.reseau && <Reseau trips={trips} uid={uid} onOuvrir={onOuvrir} onPays={setPays} />
  if (!finis.length) return <div className="q9-carnet">{reseau}<h2>Ton carnet est encore vide</h2><p>Chaque séjour terminé y laisse son billet, même archivé.</p><button className="q9-btn q9-jaune" onClick={onNew}>Préparer un séjour</button></div>
  const annees = [...new Set(finis.map(t => t.startDate.slice(0, 4)))]
  return (
    <div className="q9-carnet">
      {reseau}
      <dl className="q9-chiffres">{[[finis.length, `voyage${finis.length > 1 ? 's' : ''}`], [jours, `jour${jours > 1 ? 's' : ''} ailleurs`], pays > 0 && [pays, 'pays'], amis > 0 && [amis, amis > 1 ? 'compagnons de route' : 'compagnon de route'], km > 0 && [nombre(km), 'km à pied, à ski, à vélo']].filter(Boolean).map(([n, t]) => <div key={t}><dd>{n}</dd><dt>{t}</dt></div>)}</dl>
      {OPTIONS.tampons && <Tampons finis={finis} uid={uid} pays={pays} onOuvrir={onOuvrir} />}
      {annees.map(an => <section key={an}><h2>{an}</h2><ul>{finis.filter(t => t.startDate.startsWith(an)).map(t => (
        <li key={t.id}><button onClick={e => entreBillet(e.currentTarget, { photo: tripPhoto(t), nom: t.name }, () => onOuvrir(t.id))}><img src={tripPhoto(t)} alt="" /><span><b>{t.name}</b><small>{jourMois(t.startDate)} au {jourMois(t.endDate)}</small><small>{(t.voyageurs || []).map(v => v.name).join(', ')}</small></span></button></li>))}</ul></section>)}
    </div>
  )
}
