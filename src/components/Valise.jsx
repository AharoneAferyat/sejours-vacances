import { annulable } from '../utils/dire'
import { useState } from 'react'
import Icon from './Icon'
import { pareil } from '../utils/doublons'
import { Choix, Coche } from './Champs'
import Affaire, { AjoutAffaire, Avancee } from './Affaire'

const CATEGORIES = [
  { id: 'vetements', label: 'Vêtements' },
  { id: 'toilette', label: 'Toilette et santé' },
  { id: 'tech', label: 'Appareils et papiers' },
  { id: 'rando', label: 'Matériel de sortie' },
  { id: 'nourriture', label: 'Nourriture' },
  { id: 'autre', label: 'Autre' },
]
const FILTRES = { all: () => true, todo: i => !i.done, essential: i => i.essential, consumable: i => i.consumable }

export default function Valise({ items, voyageurs, suggestions, onToggle, onAdd, onRemove, onUpdateQty, onMoveToSac, onConsume }) {
  const [texte, setTexte] = useState('')
  const [cat, setCat] = useState('autre')
  const [essentiel, setEssentiel] = useState(false)
  const [conso, setConso] = useState(false)
  const [filtre, setFiltre] = useState('all')

  const total = items.length, fait = items.filter(i => i.done).length
  const vus = items.filter(FILTRES[filtre])
  const connue = i => (CATEGORIES.some(c => c.id === i.category) ? i.category : 'autre')
  const idees = (suggestions || []).filter(s => !items.some(i => pareil(i.text, s))).slice(0, 6)
  const filtres = [['all', 'Tout'], ['todo', `À mettre (${total - fait})`], items.some(i => i.essential) && ['essential', 'Essentiels'], items.some(i => i.consumable) && ['consumable', 'Consommables']].filter(Boolean)

  const ajoute = () => {
    if (!texte.trim()) return
    onAdd(texte.trim(), cat, { essential: essentiel, consumable: conso })
    setTexte(''); setEssentiel(false); setConso(false)
  }

  return (
    <div className="q9-bagage">
      <Avancee fait={fait} total={total} texte="dans la valise" />
      {total > 0 && <div className="q9-onglets petit" role="group" aria-label="Montrer">{filtres.map(([id, nom]) => <button key={id} aria-pressed={filtre === id} onClick={() => setFiltre(id)}>{nom}</button>)}</div>}

      {CATEGORIES.map(c => {
        const l = vus.filter(i => connue(i) === c.id), tous = items.filter(i => connue(i) === c.id)
        return l.length > 0 && (
          <div key={c.id}>
            <h3 className="q9-rayon"><Icon name={c.id} size={24} />{c.label}<span>{tous.filter(i => i.done).length}/{tous.length}</span></h3>
            <ul>
              {l.map(i => (
                <Affaire key={i.id} item={i} onToggle={() => onToggle(i.id)}
                  tags={[i.essential && 'Essentiel', i.consumed ? 'Consommé' : i.consumable && 'Consommable', i.sharedWith && `${voyageurs.find(v => v.id === i.sharedWith)?.name || '?'} aussi`]}
                  actions={[
                    ['En mettre un de plus', () => onUpdateQty(i.id, (i.qty || 1) + 1), 'ajout'],
                    i.qty > 1 && ['En enlever un', () => onUpdateQty(i.id, i.qty - 1), 'moins'],
                    onMoveToSac && ['Passer dans le sac à dos', () => { onMoveToSac(i); onRemove(i.id) }, 'sac'],
                    i.consumable && onConsume && [i.consumed ? 'Pas encore consommé' : 'Marquer comme consommé', () => onConsume(i.id), 'valide'],
                    ['Supprimer', () => annulable(`« ${i.text} » supprimé`, () => onRemove(i.id)), 'corbeille'],
                  ]} />
              ))}
            </ul>
          </div>
        )
      })}
      {total > 0 && !vus.length && <p className="q9-vide-liste">{filtre === 'todo' ? 'Tout est dedans, tu peux fermer la valise.' : 'Rien dans cette liste.'}</p>}

      {idees.length > 0 && <div className="q9-pour-sorties"><b>Utile pour vos sorties</b><div className="q9-idees">{idees.map(s => <button key={s} onClick={() => onAdd(s, 'rando')}>+ {s}</button>)}</div></div>}

      <AjoutAffaire value={texte} onChange={setTexte} onAdd={ajoute} placeholder="Ajouter une affaire" />
      {texte.trim() && (
        <div className="q9-precise">
          <Choix etiquette="Rayon" value={cat} onChange={e => setCat(e.target.value)}>{CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</Choix>
          <Coche on={essentiel} onChange={setEssentiel}>Essentiel</Coche>
          <Coche on={conso} onChange={setConso}>Consommable</Coche>
        </div>
      )}
    </div>
  )
}
