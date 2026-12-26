import { useMemo, useState } from 'react'
import Fenetre from '../components/Fenetre'
import Icon from '../components/Icon'
import { cherche } from '../utils/cherche'
import { avertir } from '../utils/dire'

const ICONES = { Planning: 'planning', Billets: 'carnet', Infos: 'infos', Budget: 'budget', Bagages: 'valise', 'À faire': 'valide' }

export default function Recherche({ trip, moi, onAller, onClose }) {
  const [texte, setTexte] = useState('')
  const trouves = useMemo(() => cherche(trip, moi, texte), [trip, moi, texte]), assez = texte.replace(/\s/g, '').length > 1
  const copie = async x => { try { await navigator.clipboard.writeText(x.copie); avertir(`Copié : ${x.copie}`) } catch { avertir(x.copie) } }
  return (
    <Fenetre titre="Chercher dans le séjour" onClose={onClose}>
      <form role="search" className="q9-fouille" onSubmit={e => { e.preventDefault(); if (trouves[0]) onAller(trouves[0]) }}>
        <input className="q9-champ" type="search" autoFocus enterKeyHint="search" autoComplete="off" maxLength={60} aria-label="Ce que tu cherches" placeholder="Train, wifi, adresse…" value={texte} onChange={e => setTexte(e.target.value)} />
      </form>
      <p className="q9-fouille-dit" role="status">{!assez ? 'Programme, billets, adresses, dépenses, bagages : tout y est, même sans réseau.' : !trouves.length ? `Rien ne contient « ${texte.trim()} ». Essaie un mot plus court.` : trouves.length === 1 ? 'Un résultat' : `${trouves.length === 30 ? 'Les 30 premiers' : trouves.length} résultats`}</p>
      {trouves.length > 0 && <ul className="q9-trouves">
        {trouves.map(x => (
          <li key={x.cle}>
            <button onClick={() => onAller(x)}><Icon name={ICONES[x.groupe]} size={22} /><span><b>{x.titre}</b><small>{[x.groupe, x.detail].filter(Boolean).join(' : ')}</small></span></button>
            {x.copie && <button className="q9-lien" onClick={() => copie(x)} aria-label={`Copier ${x.copie}`}>Copier</button>}
          </li>
        ))}
      </ul>}
    </Fenetre>
  )
}
