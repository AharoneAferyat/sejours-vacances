import { useState } from 'react'

const BON = /^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/

// Envoyer directement dans un salon Discord. L'adresse du salon est gardée dans le séjour.
export default function Discord({ trip, texte, onChange }) {
  const [adresse, setAdresse] = useState('')
  const [etat, setEtat] = useState('')
  const url = trip.discord
  const relie = e => { e.preventDefault(); if (!BON.test(adresse.trim())) return setEtat("Cette adresse ne vient pas de Discord. Elle commence par https://discord.com/api/webhooks/"); onChange({ discord: adresse.trim() }); setEtat('') }
  const envoie = async () => {
    setEtat('Envoi…')
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: texte.slice(0, 2000), username: 'Wagon 9', allowed_mentions: { parse: [] } }) })
      setEtat(r.ok ? 'Envoyé dans le salon.' : r.status === 404 || r.status === 401 ? "Ce salon n'existe plus. Relie-le à nouveau." : "Discord n'a pas accepté le message. Réessaie dans un instant.")
      if (r.status === 404 || r.status === 401) onChange({ discord: '' })
    } catch { setEtat("Le message n'est pas parti. Vérifie ta connexion.") }
  }
  return (
    <div className="q9-discord">
      {url ? <><button className="btn btn-primary" disabled={!texte.trim() || texte.length > 2000 || etat === 'Envoi…'} onClick={envoie}>Envoyer dans le salon</button><button className="q9-lien" onClick={() => { onChange({ discord: '' }); setEtat('') }}>Changer de salon</button></> : (
        <details><summary>Envoyer directement dans un salon</summary>
          <p>Dans Discord : Modifier le salon, Intégrations, Webhooks, Nouveau webhook, puis « Copier l'URL ». Les voyageurs du séjour pourront s'en servir.</p>
          <form className="add-row" onSubmit={relie}><input aria-label="Adresse du salon Discord" inputMode="url" value={adresse} onChange={e => setAdresse(e.target.value)} placeholder="https://discord.com/api/webhooks/…" /><button className="btn btn-primary">Relier</button></form></details>)}
      <p role="status">{etat}</p>
    </div>
  )
}
