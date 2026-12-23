import { annulable } from '../utils/dire'
import { useState } from 'react'
import { sansDoublon } from '../utils/doublons'
import Affaire, { AjoutAffaire, Avancee } from './Affaire'

export default function SacADos({ baseItems, days, voyageurs, activeVoyageurId, onToggle, onAdd, onRemove, onUpdate, onMoveToValise }) {
  const [onglet, setOnglet] = useState('base')
  const [texte, setTexte] = useState('')

  const partages = baseItems.filter(i => i.shared), base = baseItems.filter(i => !i.shared)
  // Les affaires d'un jour sont dans day.sacExtras[voyageur]
  const jour = days.find(d => d.id === onglet)
  const extras = jour?.sacExtras?.[activeVoyageurId] || []
  const change = l => onUpdate(jour.id, { sacExtras: { ...(jour.sacExtras || {}), [activeVoyageurId]: l } })
  const nouveau = (text, n = 0) => ({ id: 'se_' + Date.now() + n, text, done: false })
  const conseils = sansDoublon((jour?.activities || []).flatMap(a => a.gear || []), [...baseItems, ...extras].map(e => e.text))

  const ajoute = () => {
    if (!texte.trim()) return
    jour ? change([...extras, nouveau(texte.trim())]) : onAdd(texte.trim())
    setTexte('')
  }

  return (
    <div className="q9-bagage">
      <div className="q9-onglets petit" role="group" aria-label="Le sac pour">
        <button aria-pressed={!jour} onClick={() => setOnglet('base')}>Tous les jours</button>
        {days.map(d => {
          const n = d.sacExtras?.[activeVoyageurId]?.length
          return <button key={d.id} aria-pressed={onglet === d.id} onClick={() => setOnglet(d.id)}>{d.label}{n > 0 && ` +${n}`}</button>
        })}
      </div>

      {!jour && (
        <>
          <Avancee fait={base.filter(i => i.done).length} total={base.length} texte="dans le sac" />
          <ul>
            {base.map(i => (
              <Affaire key={i.id} item={i} onToggle={() => onToggle(i.id)} tags={[i.consumable && 'Consommable']} actions={[
                onMoveToValise && ['Passer dans la valise', () => { onMoveToValise(i); onRemove(i.id) }, 'valise'],
                ['Supprimer', () => annulable(`« ${i.text} » supprimé`, () => onRemove(i.id)), 'corbeille'],
              ]} />
            ))}
          </ul>
          {partages.length > 0 && <div className="q9-pour-sorties"><b>Une seule personne les prend pour le groupe</b><ul>{partages.map(i => <li key={i.id}>{i.text} : {voyageurs.find(v => v.id === i.sharedWith)?.name || 'personne'}</li>)}</ul></div>}
        </>
      )}

      {jour && (
        <>
          <p>{jour.activities?.length > 0 ? `Au programme : ${jour.activities.map(a => a.title).join(', ')}.` : 'Rien de prévu ce jour-là pour le moment.'}</p>
          {extras.length > 0
            ? <ul>{extras.map(i => <Affaire key={i.id} item={i} onToggle={() => change(extras.map(x => (x.id === i.id ? { ...x, done: !x.done } : x)))} actions={[['Supprimer', () => annulable(`« ${i.text} » supprimé`, () => change(extras.filter(x => x.id !== i.id))), 'corbeille']]} />)}</ul>
            : <p className="q9-vide-liste">Rien en plus ce jour-là : le sac de tous les jours suffit.</p>}
          {conseils.length > 0 && <div className="q9-pour-sorties"><b>Conseillé pour cette sortie</b><div className="q9-idees">{conseils.map((g, i) => <button key={g} onClick={() => change([...extras, nouveau(g, i)])}>+ {g}</button>)}</div></div>}
        </>
      )}

      <AjoutAffaire value={texte} onChange={setTexte} onAdd={ajoute} placeholder={jour ? 'Ajouter pour ce jour' : 'Ajouter au sac'} />
    </div>
  )
}
