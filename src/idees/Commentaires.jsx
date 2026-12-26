import { useState } from 'react'
import { genId } from '../utils'
import { annulable } from '../utils/dire'
import { OPTIONS } from '../options'
import { Visage } from './Avatar'

// Les messages sous une activité : « Je prends les billets », « Départ plutôt à 9 h ? »
export const messagesDe = a => (Array.isArray(a.notes) ? a.notes.filter(n => n?.texte) : [])

export default function Commentaires({ act, voyageurs, moi, onChange }) {
  const [texte, setTexte] = useState('')
  const l = messagesDe(act)
  const envoie = e => {
    e.preventDefault()
    if (!texte.trim()) return
    onChange(a => ({ notes: [...(a.notes || []), { id: genId('msg'), vid: moi, texte: texte.trim(), le: Date.now() }] }))
    setTexte('')
  }
  return (
    <div className="q9-messages">
      {l.length > 0 && <ul>{l.map(n => (
        <li key={n.id} className={n.vid === moi ? 'moi' : undefined}>
          <small>{OPTIONS.avatars && voyageurs.some(v => v.id === n.vid) && <Visage v={voyageurs.find(v => v.id === n.vid)} taille={26} />}{n.vid === moi ? 'Toi' : voyageurs.find(v => v.id === n.vid)?.name || 'Un voyageur'}</small><span>{n.texte}</span>
          {n.vid === moi && <button className="q9-lien" aria-label={`Supprimer mon message : ${n.texte}`} onClick={() => annulable('Message supprimé', () => onChange(a => ({ notes: a.notes.filter(x => x.id !== n.id) })))}>Supprimer</button>}
        </li>
      ))}</ul>}
      <form className="q9-envie" onSubmit={envoie}><input aria-label={`Un mot sur ${act.title}`} maxLength={240} value={texte} onChange={e => setTexte(e.target.value)} placeholder="Ton mot" /><button className="q9-btn q9-jaune">Envoyer</button></form>
    </div>
  )
}
