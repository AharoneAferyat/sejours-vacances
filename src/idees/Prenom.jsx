import { useState } from 'react'

// Changer un prénom, sur place
export default function Prenom({ valeur, label, onSave }) {
  const [texte, setTexte] = useState(valeur), [etat, setEtat] = useState('')
  const enregistre = async e => { e.preventDefault(); const n = texte.trim(); if (!n || n === valeur) return; setEtat('…'); setEtat((await onSave(n)) === false ? "Ça n'a pas marché. Réessaie dans un instant." : 'Enregistré.') }
  return (
    <form className="q9-prenom" onSubmit={enregistre}><label>{label}<input maxLength={30} value={texte} onChange={e => { setTexte(e.target.value); setEtat('') }} /></label>
      {texte.trim() && texte.trim() !== valeur && <button className="btn btn-primary">Enregistrer</button>}<small role="status">{etat}</small></form>
  )
}
