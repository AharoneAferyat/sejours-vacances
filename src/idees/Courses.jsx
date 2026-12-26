import { useState } from 'react'
import { genId } from '../utils'
import { annulable } from '../utils/dire'
import { Coche } from '../components/Champs'

const IDEES = ['Pâtes', 'Pain', 'Fromage', 'Fruits', 'Café', 'Eau', 'Œufs', 'Papier toilette']

// La liste du groupe et mes achats à moi, ensemble : au magasin, on n'en regarde qu'une.
// Un achat « Pour moi » porte `prive: true` et part dans ma partie privée. `prives` : la partie privée est disponible.
export default function Courses({ courses, prives, onChange, onBudget }) {
  const [texte, setTexte] = useState('')
  const [moi, setMoi] = useState(false)
  const cle = c => c.texte.toLowerCase(), ici = courses.filter(c => !!c.prive === moi), deja = new Set(ici.map(cle))
  const reste = courses.filter(c => !c.pris), pourMoi = reste.filter(c => c.prive).length, finis = courses.filter(c => c.pris).length
  // « pâtes, pain, 6 œufs » : une ligne chacun
  const ajoute = t => {
    const vus = new Set(deja), neufs = t.split(/[,\n]/).map(x => x.trim().slice(0, 60)).filter(x => x && !vus.has(x.toLowerCase()) && vus.add(x.toLowerCase()))
    if (neufs.length) onChange(c => [...c, ...neufs.map(texte => ({ id: genId('course'), texte, pris: false, ...(moi && { prive: true }) }))])
    setTexte('')
  }
  return (
    <section className="q9-soleil"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Les courses</h2>
        <p>{!courses.length ? 'Une seule liste pour tout le monde. Au magasin, chacun coche ce qu\'il met dans le chariot.' : reste.length ? `Il reste ${reste.length} chose${reste.length > 1 ? 's' : ''} à prendre${pourMoi && pourMoi < reste.length ? `, dont ${pourMoi} pour toi` : ''}.` : 'Tout est dans le chariot.'}</p>
        <div className="q9-idees">{IDEES.filter(i => !ici.some(c => cle(c).includes(i.toLowerCase()))).slice(0, 5).map(i => <button key={i} onClick={() => ajoute(i)}>+ {i}</button>)}</div>
        {finis > 0 && <div className="q9-actions">{!reste.length && <button className="q9-btn q9-jaune" onClick={onBudget}>Noter le ticket au budget</button>}<button className="q9-lien" onClick={() => annulable(finis > 1 ? 'Achats cochés enlevés' : 'Achat coché enlevé', () => onChange(l => l.filter(c => !c.pris)))}>Enlever ce qui est coché</button></div>}
      </div>
      <div className="q9-carte">
        {prives && <div className="q9-themes q9-pour" role="group" aria-label="Pour qui est cet achat">
          {[[false, 'Pour le groupe'], [true, 'Pour moi']].map(([v, t]) => <button key={t} type="button" className="q9-pilule" aria-pressed={moi === v} onClick={() => setMoi(v)}>{t}</button>)}
        </div>}
        <form className="q9-envie" onSubmit={e => { e.preventDefault(); ajoute(texte) }}><input aria-label={moi ? 'À acheter pour moi' : 'À acheter'} maxLength={200} value={texte} onChange={e => setTexte(e.target.value)} placeholder={moi ? 'Dentifrice, biscuits' : 'Pâtes, pain, 6 œufs'} /><button className="q9-btn q9-jaune">Ajouter</button></form>
        {moi && <p className="q9-note">Toi seul vois ces achats.</p>}
        <ul className="q9-groupe q9-taches q9-courses">{[...courses].sort((a, b) => a.pris - b.pris).map(c => (
          <li key={c.id} data-ligne={c.id} className={c.pris ? 'faite' : undefined}><Coche on={c.pris} onChange={pris => onChange(l => l.map(x => (x.id === c.id ? { ...x, pris } : x)))}><b>{c.texte}</b>{c.prive ? <small>Pour toi seul</small> : c.plat && <small>Pour : {c.plat}</small>}</Coche>
            <button className="q9-lien" aria-label={`Supprimer ${c.texte}`} onClick={() => annulable(`« ${c.texte} » supprimé`, () => onChange(l => l.filter(x => x.id !== c.id)))}>Supprimer</button></li>
        ))}</ul>
      </div>
    </div></section>
  )
}
