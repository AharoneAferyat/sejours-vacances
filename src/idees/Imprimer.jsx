import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import Logo from '../components/Logo'
import { daysOf, isThere, tripDates } from '../utils/presence'
import { aussiDu } from '../utils/aussi'
import { rdvDu, texteRdv } from '../utils/rendezvous'
import { avantHeure, rangeResas } from '../utils/resas'
import { meConcerne } from '../utils/prive'
import { pourMoi, estFaite, rangeTaches } from '../utils/taches'
import { Code } from '../components/MonBillet'
import { cap, jourCourt, jourNumero, periode } from '../utils/texte'

const simple = t => (t || '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/_(.+?)_/g, '$1')

// Une feuille claire, à imprimer ou à enregistrer en PDF. Celle du groupe ne montre rien de privé : elle est faite pour être donnée.
// Celle « Pour moi » suit mes jours, et ajoute mes billets, mes infos, mes tâches et ma valise.
export default function Imprimer({ trip, moi, onClose }) {
  const [perso, setPerso] = useState(false), vid = perso ? moi.id : null
  useEffect(() => {
    document.body.classList.add('q9-impression')
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', touche, true)
    return () => { document.body.classList.remove('q9-impression'); window.removeEventListener('keydown', touche, true) }
  }, [])
  const la = d => !perso || isThere(moi, d, trip), dates = tripDates(trip).filter(la), jours = daysOf(trip).filter(d => d.date && la(d.date)).sort((a, b) => a.date.localeCompare(b.date)), lieux = trip.destinations?.length ? trip.destinations : [{ name: trip.destination, accommodation: trip.accommodation, accommodationPhone: trip.accommodationPhone }]
  const resas = rangeResas((trip.resas || []).filter(r => (perso ? r.prive || !r.vid || r.vid === vid : !r.prive))), infos = (trip.infoBlocks || []).filter(b => perso || !b.prive)
  const taches = perso ? rangeTaches((trip.taches || []).filter(t => pourMoi(t, vid) && !estFaite(t, vid)), vid) : [], valise = (perso && trip.voyageurData?.[vid]?.valise) || [], achats = perso ? (trip.courses || []).filter(c => c.prive && !c.pris) : []
  const cases = l => <ul className="q9-feuille-cases">{l.map(x => <li key={x.id}><i className={x.fait ? 'fait' : undefined} /><span>{x.nom}</span></li>)}</ul>
  return createPortal(
    <div className="q9 q9-feuille" role="dialog" aria-modal="true" aria-label="Programme à imprimer">
      <div className="q9-feuille-barre"><button className="q9-btn q9-jaune" autoFocus onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button><button className="q9-btn" onClick={onClose}>Fermer</button>
        {moi && <div className="q9-feuille-choix" role="group" aria-label="Quel programme">{[[false, 'Pour le groupe'], [true, 'Pour moi']].map(([v, t]) => <button key={t} aria-pressed={perso === v} onClick={() => setPerso(v)}>{t}</button>)}</div>}
        {perso && <p>Cette feuille contient tes billets et tes infos à toi. Ne la donne pas au groupe.</p>}</div>
      <article>
        <header><div><h1>{trip.name}</h1>{dates.length > 0 && <p>{periode(dates[0], dates.at(-1))}</p>}<p>{perso ? `Le programme de ${moi.name}` : (trip.voyageurs || []).map(v => v.name).join(', ')}</p></div><Logo size={34} color="#1d1838" /></header>
        {lieux.some(l => l.accommodation) && <section><h2>Où on dort</h2>{lieux.filter(l => l.accommodation).map(l => <p key={l.name + l.accommodation}><b>{lieux.length > 1 && `${l.name} : `}</b>{[l.accommodation, l.accommodationPhone].filter(Boolean).join(', ')}</p>)}</section>}
        <section><h2>Le programme</h2>
          {jours.map(d => {
            const l = (d.activities || []).filter(a => !a.skipped && meConcerne(a, vid)), sans = (trip.voyageurs || []).filter(v => !isThere(v, d.date, trip)).map(v => v.name), r = rdvDu(trip, d.date), aussi = aussiDu(trip, d.date, vid)
            return <div className="q9-feuille-jour" key={d.id}><h3>{jourNumero(d.date)}</h3><ul>
              {r && <li><time /><span><b>Rendez-vous</b> {texteRdv(r)}</span></li>}
              {l.map(a => <li key={a.id}><time>{a.startTime}</time><span><b>{a.title}</b>{a.subtitle && ` ${a.subtitle}`}{a.pour && !perso && ` (pour ${trip.voyageurs?.find(v => v.id === a.pour)?.name || 'un voyageur'})`}</span></li>)}
              {aussi.map(t => <li key={t}><time /><span>{t}</span></li>)}{!l.length && !r && !aussi.length && <li><time /><span>Libre</span></li>}{sans.length > 0 && <li><time /><span><small>Sans {sans.join(', ')}</small></span></li>}</ul></div>
          })}
        </section>
        {resas.length > 0 && <section><h2>{perso ? 'Mes billets et réservations' : 'Réservations du groupe'}</h2>{resas.map(r => (
          <div key={r.id} className="q9-feuille-resa"><p><b>{r.titre}</b> {[r.date && cap(jourCourt(r.date)), r.heure, r.lieu, r.ligne && `ligne ${r.ligne}`, r.place && `place ${r.place}`, avantHeure(r) && `sois là à ${avantHeure(r)}`, r.ref && `référence ${r.ref}`].filter(Boolean).join(', ')}</p>
            {perso && r.codes?.map((c, i) => <Code key={i} code={c} />)}</div>))}</section>}
        {taches.length > 0 && <section><h2>À faire avant de partir</h2>{cases(taches.map(t => ({ id: t.id, nom: t.texte + (t.pour ? `, avant le ${jourNumero(t.pour).toLowerCase()}` : '') })))}</section>}
        {infos.length > 0 && <section><h2>Bon à savoir</h2>{infos.map(b => <div key={b.id} className="q9-feuille-info"><h3>{b.title}</h3><p>{simple(b.content)}</p></div>)}</section>}
        {valise.length > 0 && <section><h2>Ma valise</h2>{cases(valise.map(o => ({ id: o.id, fait: o.done, nom: o.text })))}</section>}
        {achats.length > 0 && <section><h2>Mes achats</h2>{cases(achats.map(c => ({ id: c.id, nom: c.texte })))}</section>}
        <footer>Urgences : 112. Programme fait avec Wagon 9.</footer>
      </article>
    </div>, document.body)
}
