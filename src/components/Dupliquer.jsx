import { useState } from 'react'
import { getTodayStr } from '../utils'
import { copieSejour } from '../utils/copie'
import { ChampDate, Coche } from './Champs'
import Fenetre from './Fenetre'

export default function Dupliquer({ trip, uid, onCopie, onClose }) {
  const [nom, setNom] = useState(trip.name)
  const [debut, setDebut] = useState('')
  const [amis, setAmis] = useState(false)
  const moi = trip.voyageurs?.find(v => v.uid === uid)
  const emails = [...new Set((trip.voyageurs || []).filter(v => v !== moi && v.email).map(v => v.email.trim().toLowerCase()))]
  const passe = debut && debut < getTodayStr()
  const copie = e => {
    e.preventDefault()
    const { sejour, bagages } = copieSejour(trip, { nom, debut, monVid: moi?.id })
    onCopie(sejour, bagages, amis ? emails : [])
  }
  return (
    <Fenetre titre="Repartir de ce séjour" onClose={onClose} fermer="Annuler">
      <p style={{ marginBottom: '1rem' }}>Le programme, les listes et les infos sont copiés. Les dépenses, les réservations et les photos restent dans l'ancien.</p>
      <form onSubmit={copie}>
        <div className="form-group"><label htmlFor="copie-nom">Nom</label><input id="copie-nom" value={nom} maxLength={60} onChange={e => setNom(e.target.value)} /></div>
        <div className="form-group"><label htmlFor="copie-debut">Premier jour</label><ChampDate id="copie-debut" etiquette="Premier jour" value={debut} onChange={e => setDebut(e.target.value)} />{passe && <small>Cette date est déjà passée.</small>}</div>
        {emails.length > 0 && <div className="form-group"><Coche on={amis} onChange={setAmis}>Réinviter les mêmes personnes ({emails.length})</Coche></div>}
        <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={!debut}>Créer la copie</button>
      </form>
    </Fenetre>
  )
}
