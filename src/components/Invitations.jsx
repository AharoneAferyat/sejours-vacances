import { avertir, demander } from '../utils/dire'
import { useState } from 'react'
import { presenceText, tripDates } from '../utils/presence'
import { rdvDu, texteRdv } from '../utils/rendezvous'
import { invitedDaysOf, acceptInvitation, declineInvitation, resendVerification } from '../firebase'

const court = d => new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

// Invitations reçues dans son compte
export default function Invitations({ user, invitations, onAccepted }) {
  const [busy, setBusy] = useState(null)
  const act = async (trip, action, then) => {
    setBusy(trip.id)
    try { await action(); then?.() } catch (e) { console.warn('Invitation :', e.code); avertir("Ça n'a pas marché. Réessaie dans un instant.") }
    setBusy(null)
  }
  return invitations.map(t => {
    const from = (t.voyageurs?.find(v => v.uid && v.uid === t.ownerUid) || t.voyageurs?.[0])?.name
    return (
      <div key={t.id} className="q9-invitation">
        <p><strong>{t.name}</strong>
          {from && !/^(Moi|Me)$/.test(from) ? `${from} t'invite` : "Tu es invité"}{t.destination && t.destination !== t.name ? `, ${t.destination}` : ''}{t.startDate && `, du ${court(t.startDate)} au ${court(t.endDate)}`}{invitedDaysOf(t, user.email) && `. Tu es attendu : ${presenceText(invitedDaysOf(t, user.email))}`}{(r => r && `. Rendez-vous : ${texteRdv(r)}`)(rdvDu(t, (invitedDaysOf(t, user.email) || tripDates(t))[0]))}</p>
        <div className="q9-actions">
          <button className="q9-btn q9-jaune" disabled={busy === t.id} onClick={() => act(t, () => acceptInvitation(t, user), () => onAccepted?.(t.id))}>Monter à bord</button>
          <button className="q9-btn q9-vide" disabled={busy === t.id} onClick={async () => await demander(`Refuser l'invitation à « ${t.name} » ?`) && act(t, () => declineInvitation(t.id, user.email))}>Refuser</button>
        </div>
      </div>
    )
  })
}

// Tant que l'e-mail n'est pas confirmé, on ne peut pas montrer les invitations
export function ConfirmEmail({ user }) {
  const [sent, setSent] = useState('')
  if (user.emailVerified) return null
  return (
    <div className="q9-confirmer">
      <p><b>Confirme ton e-mail</b> pour voir les invitations de tes amis. Clique sur le lien envoyé à {user.email}, puis reviens ici.</p>
      <button className="btn" onClick={async () => { const { error } = await resendVerification(); setSent(error || 'E-mail renvoyé. Regarde aussi dans les indésirables.') }}>Renvoyer l'e-mail</button>
      {sent && <p role="status">{sent}</p>}
    </div>
  )
}
