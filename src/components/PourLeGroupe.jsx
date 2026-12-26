import { useState } from 'react'
import { genId } from '../utils'
import { annulable } from '../utils/dire'

const IDEES = ['Crème solaire', 'Trousse de secours', 'Jeu de cartes', 'Enceinte', 'Multiprise', 'Batterie externe', 'Ouvre-bouteille', 'Sacs poubelle']

// « Qui apporte quoi » : une seule personne prend chaque chose commune
export default function PourLeGroupe({ objets, voyageurs, moi, onChange }) {
  const [texte, setTexte] = useState('')
  const deja = new Set(objets.map(o => o.text.toLowerCase()))
  const ajoute = t => { const v = t.trim(); if (v && !deja.has(v.toLowerCase())) onChange(l => [...l, { id: genId('grp'), text: v.slice(0, 80), vid: '' }]); setTexte('') }
  const attribue = (id, vid) => onChange(l => l.map(o => (o.id === id ? { ...o, vid } : o)))
  const libres = objets.filter(o => !voyageurs.some(v => v.id === o.vid)).length

  return (
    <section className="q9-bleu">
      <div className="q9-in q9-duo q9-haut">
        <div>
          <h2>Qui apporte quoi</h2>
          <p>{!objets.length ? 'Une crème solaire suffit pour tout le monde. Notez ici ce qui sert au groupe.' : libres ? `${libres} chose${libres > 1 ? 's' : ''} attend${libres > 1 ? 'ent' : ''} quelqu'un.` : 'Tout est pris, personne n\'aura rien en double.'}</p>
          <div className="q9-idees">{IDEES.filter(t => !deja.has(t.toLowerCase())).slice(0, 5).map(t => <button key={t} onClick={() => ajoute(t)}>+ {t}</button>)}</div>
        </div>
        <div className="q9-carte">
          <form className="q9-envie" onSubmit={e => { e.preventDefault(); ajoute(texte) }}>
            <input aria-label="Objet pour le groupe" value={texte} maxLength={80} onChange={e => setTexte(e.target.value)} placeholder="Un appareil à raclette" />
            <button className="q9-btn q9-jaune">Ajouter</button>
          </form>
          <ul className="q9-groupe">
            {objets.map(o => {
              const qui = voyageurs.find(v => v.id === o.vid)
              return (
                <li key={o.id} data-ligne={o.id} className={qui ? 'pris' : undefined}>
                  <span><b>{o.text}</b><small>{qui ? (qui.id === moi ? 'Tu t\'en charges' : `${qui.name} s'en charge`) : 'Personne pour l\'instant'}</small></span>
                  {!qui ? <button className="q9-btn" onClick={() => attribue(o.id, moi)}>Je prends</button> : <button className="q9-lien" onClick={() => attribue(o.id, '')} aria-label={`Libérer ${o.text}`}>Libérer</button>}
                  <button className="q9-lien" onClick={() => annulable(`« ${o.text} » supprimé`, () => onChange(l => l.filter(x => x.id !== o.id)))} aria-label={`Supprimer ${o.text}`}>Supprimer</button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}
