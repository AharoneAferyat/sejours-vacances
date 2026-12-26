import { Coche, Menu } from './Champs'

// Une ligne de la valise ou du sac : on coche, le reste est dans le menu
export default function Affaire({ item, onToggle, tags = [], actions }) {
  return (
    <li data-ligne={item.id} className={`q9-affaire${item.done || item.consumed ? ' fait' : ''}`}>
      <Coche on={item.done} onChange={onToggle}><b>{item.text}{item.qty > 1 && ` × ${item.qty}`}</b>{tags.filter(Boolean).length > 0 && <small>{tags.filter(Boolean).join(', ')}</small>}</Coche>
      <Menu nom={`Options pour ${item.text}`} actions={actions} />
    </li>
  )
}

export function Avancee({ fait, total, texte }) {
  return (
    <div className="q9-avancee">
      <div className="q9-jauge"><i style={{ width: `${total ? fait / total * 100 : 0}%` }} /></div>
      <span>{total ? `${fait} sur ${total} ${texte}` : 'Rien pour le moment'}</span>
    </div>
  )
}

export function AjoutAffaire({ value, onChange, onAdd, placeholder }) {
  return (
    <form className="q9-envie" onSubmit={e => { e.preventDefault(); onAdd() }}>
      <input aria-label={placeholder} value={value} maxLength={90} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
      <button className="q9-btn q9-jaune">Ajouter</button>
    </form>
  )
}
