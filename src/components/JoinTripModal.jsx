import { useEffect, useState } from 'react'
import { validateShareCode, joinWithShareCode } from '../firebase'
import { presenceText } from '../utils/presence'
import Logo from './Logo'

// Après la connexion : rejoindre le séjour du lien ou du code
export default function JoinTripModal({ shareCode, me, trips, onJoined, onClose }) {
  const [invite, setInvite] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { validateShareCode(shareCode).then(r => (r.valid ? setInvite(r) : setError(r.error))) }, [shareCode])
  const already = invite && trips.some(t => t.id === invite.tripId)

  const join = async () => {
    if (already) return onJoined(invite.tripId)
    setBusy(true)
    try { await joinWithShareCode(invite, me); onJoined(invite.tripId) } catch (e) {
      console.warn('Rejoindre :', e.code); setBusy(false)
      setError("Impossible de rejoindre ce séjour. Demande un nouveau lien à ton ami.")
    }
  }

  return (
    <div className="q9-rejoindre">
      <div>
        <Logo size={34} color="var(--encre)" />
        {error ? <><h2 className="q9-titre">Oups</h2><p role="alert">{error}</p></>
          : !invite ? <p>Vérification de l'invitation…</p>
            : <><h2 className="q9-titre">{already ? 'Tu es déjà à bord' : `Tu es invité : ${invite.tripName}`}</h2>
              <p>{already ? invite.tripName : `Tu vas rejoindre le séjour avec le compte ${me.email}.${invite.days ? ` Tu es attendu : ${presenceText(invite.days)}.` : ''}`}</p>
              <button className="q9-btn q9-jaune" disabled={busy} onClick={join}>{already ? 'Ouvrir le séjour' : busy ? 'Un instant…' : 'Monter à bord'}</button></>}
        <button className="q9-lien" onClick={onClose}>{error ? 'Continuer' : 'Plus tard'}</button>
      </div>
    </div>
  )
}
