import { useState } from 'react'
import Fenetre from '../components/Fenetre'
import { Coche } from '../components/Champs'
import { exemple } from '../utils/exemple'
import { annulable, avertir } from '../utils/dire'

const cleSecrete = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_')

// Le lien pour la famille : trip.famille = { cle, logement }. Un seul lien par séjour, que chaque voyageur peut envoyer ou couper.
export default function LienFamille({ trip, onChange, onClose }) {
  const f = trip.famille, [note, setNote] = useState('')
  const lien = f && `${window.location.origin}/?famille=${trip.id}.${f.cle}`
  const cree = () => (exemple.actif ? avertir('C\'est un exemple : le lien se crée dans ton propre séjour.') : onChange(() => ({ famille: { cle: cleSecrete(), logement: false } })))
  const copie = async () => { try { await navigator.clipboard.writeText(lien); setNote('Lien copié.') } catch { setNote('Copie impossible : sélectionne le lien et copie-le à la main.') } }
  const envoie = () => navigator.share({ text: `Pour suivre notre séjour « ${trip.name} » : ${lien}` }).catch(e => { if (e.name !== 'AbortError') setNote('Le partage n\'a pas marché. Copie le lien.') })
  return (
    <Fenetre titre="Une page pour la famille" onClose={onClose}>
      <p>Tes proches voient où vous êtes et quand vous rentrez, sans créer de compte. Ils ne voient ni le budget, ni les réservations, ni le programme.</p>
      {!f ? <button className="q9-btn q9-jaune" style={{ width: '100%', marginTop: '1rem' }} onClick={cree}>Créer le lien</button> : <>
        <div className="form-group" style={{ marginTop: '1rem' }}><label htmlFor="famille-lien">Le lien à envoyer</label><input id="famille-lien" readOnly value={lien} onFocus={e => e.target.select()} /></div>
        <Coche on={!!f.logement} onChange={logement => onChange(t => ({ famille: { ...t.famille, logement } }))}>Montrer aussi l'adresse et le téléphone du logement</Coche>
        <div className="q9-envois">
          {navigator.share && <button className="btn btn-primary" onClick={envoie}>Envoyer</button>}
          <button className={navigator.share ? 'btn' : 'btn btn-primary'} onClick={copie}>Copier</button>
          <a className="btn" href={lien} target="_blank" rel="noreferrer">Voir la page</a>
        </div>
        <p role="status">{note}</p>
        <p><small>Toute personne qui a ce lien peut ouvrir la page. Il s'éteint une semaine après le retour.</small></p>
        <button className="q9-lien" onClick={() => { setNote(''); annulable('Lien coupé', () => onChange(() => ({ famille: null }))) }}>Couper le lien</button>
      </>}
    </Fenetre>
  )
}
