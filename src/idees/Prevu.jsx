import { useState } from 'react'
import { Choix } from '../components/Champs'
import { getTodayStr } from '../utils'
import { euros } from '../utils/texte'
import { notePar, PAR, POSTES, prevuDe, prixPlanning } from '../utils/prevu'

// Combien ça va coûter, avant d'avoir payé quoi que ce soit. L'estimation est commune, le total est propre à chacun.
export default function Prevu({ trip, moi, budget, onChange, onBudget }) {
  const { postes, total } = prevuDe(trip, moi), note = notePar(trip, moi), gens = trip.voyageurs || [], planning = prixPlanning(trip, moi)
  const [ouvert, setOuvert] = useState(false), fini = !!trip.endDate && trip.endDate < getTodayStr()
  if (fini && !total) return null
  const maj = (id, c) => onChange(t => ({ prevu: { ...t.prevu, [id]: { m: 0, par: POSTES.find(p => p[0] === id)[2], ...t.prevu?.[id], ...c } } }))
  const chacun = gens.map(v => [v, prevuDe(trip, v.id).total]), differe = chacun.some(([, n]) => Math.abs(n - total) >= 1), paye = Object.values(note).reduce((s, n) => s + n, 0)
  const montre = total > 0 || ouvert
  return (
    <section id="prevu"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>{total ? `Environ ${euros(total)}${differe ? ' pour toi' : gens.length > 1 ? ' par personne' : ''}` : 'Combien ça va coûter ?'}</h2>
        <p>{!total ? 'Une estimation avant de réserver : le trajet, le logement, les repas, les activités. Tout le groupe la voit.' : paye > 0 ? `C'est l'estimation du groupe. Tu en as déjà noté ${euros(paye)} dans les dépenses.` : "C'est l'estimation du groupe, pour savoir où vous allez. Rien n'est encore payé."}</p>
        {differe && <ul className="q9-soldes">{chacun.map(([v, n]) => <li key={v.id}><span>{v.id === moi ? 'Toi' : v.name}</span><b>{euros(n)}</b></li>)}</ul>}
        <div className="q9-actions">
          {!montre && <button className="q9-btn" onClick={() => setOuvert(true)}>Faire l'estimation</button>}
          {total > 0 && !fini && Math.round(total) !== Math.round(budget) && <button className="q9-btn" onClick={() => onBudget(Math.round(total))}>{budget ? `Passer mon budget à ${euros(total)}` : 'En faire mon budget'}</button>}
        </div>
      </div>
      {montre && <div className="q9-carte"><ul className="q9-prevu">{POSTES.map(([id, nom, defaut]) => {
        const p = trip.prevu?.[id], par = p?.par || defaut
        return (
          <li key={id}>
            <label htmlFor={`prevu-${id}`}>{nom}</label>
            <span className="q9-prevu-somme"><input id={`prevu-${id}`} key={p?.m || 0} type="number" inputMode="decimal" min="0" max="99999" defaultValue={p?.m || ''} placeholder="0" onBlur={e => { const m = Math.min(99999, Math.max(0, parseFloat(e.target.value) || 0)); if (m !== (p?.m || 0)) maj(id, { m }) }} /> €</span>
            <Choix etiquette={`${nom}, pour qui`} value={par} onChange={e => maj(id, { par: e.target.value })}>{PAR.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Choix>
            {(postes[id] > 0 || note[id] > 0) && <small>{[postes[id] > 0 && `${euros(postes[id])} pour toi`, note[id] > 0 && `déjà noté ${euros(note[id])}`].filter(Boolean).join(', ')}</small>}
            {id === 'activites' && !p?.m && planning > 0 && <button className="q9-lien" onClick={() => maj(id, { m: planning, par: 'personne' })}>Reprendre les prix du planning, {euros(planning)}</button>}
          </li>
        )
      })}</ul></div>}
    </div></section>
  )
}
