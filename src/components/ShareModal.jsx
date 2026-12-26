import { useMemo, useState } from 'react'
import { MESSAGES, PLATFORMS, calendarFile } from '../utils/messages'
import { tripDates } from '../utils/presence'
import { ticketImage } from '../utils/ticketImage'
import { generateShareCode, getShareLinks } from '../firebase'
import { OPTIONS } from '../options'
import Discord from '../idees/Discord'
import Imprimer from '../idees/Imprimer'
import LienFamille from '../idees/LienFamille'

const MONTH = 30 * 86400000
// Un lien déjà créé ressert s'il lui reste au moins une semaine. Un lien sans fin n'est jamais repris tout seul.
const usable = l => !l.days && l.expiresAt > Date.now() + 7 * 86400000 && (!l.maxUses || l.usedCount < l.maxUses)
const fileName = trip => trip.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'sejour'

const lastPlatform = () => { try { const p = localStorage.getItem('q9_partage'); return PLATFORMS.some(x => x.id === p) ? p : 'whatsapp' } catch { return 'whatsapp' } }

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

// Partager le séjour : un message tout prêt à relire, l'image du billet, ou l'agenda
export default function ShareModal({ trip: raw, uid, onDiscord, onFamille, onClose }) {
  // Avec plusieurs étapes, le séjour va du premier au dernier jour de toutes les étapes
  const dates = tripDates(raw)
  const trip = { ...raw, startDate: dates[0] || raw.startDate, endDate: dates.at(-1) || raw.endDate }
  const messages = useMemo(() => MESSAGES.map(m => ({ ...m, contenu: m.contenu(trip) })).filter(m => m.contenu), [])
  const [id, setId] = useState(messages[0].id)
  const [to, setTo] = useState(lastPlatform)
  const [edits, setEdits] = useState({}) // ce que la personne a changé, par message et par plateforme
  const [link, setLink] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [feuille, setFeuille] = useState(false), [famille, setFamille] = useState(false)
  const isOwner = trip.ownerUid === uid
  const { contenu } = messages.find(m => m.id === id)
  const platform = PLATFORMS.find(p => p.id === to)
  const me = trip.voyageurs?.find(v => v.uid === uid)?.name
  const key = `${id}/${to}`
  const withLink = id === 'invitation' ? link : ''
  const text = edits[key] ?? platform.ecrire(contenu, withLink, me)
  const setText = t => setEdits(e => ({ ...e, [key]: t }))
  const choosePlatform = p => { setTo(p); setNote(''); try { localStorage.setItem('q9_partage', p) } catch {} }

  const addLink = async () => {
    setBusy(true); setNote('')
    try {
      const old = (await getShareLinks(uid, trip.id)).find(usable)
      const code = old?.code || await generateShareCode(uid, trip.id, trip.name, { expiresIn: MONTH })
      const url = `${window.location.origin}/?share=${code}`
      setLink(url)
      // Les messages déjà modifiés à la main reçoivent le lien à la fin
      setEdits(all => Object.fromEntries(Object.entries(all).map(([k, t]) => [k, k.startsWith('invitation/') ? `${t.trim()}\n${url}` : t])))
    } catch { setNote("Le lien n'a pas pu être créé. Réessaie dans un instant.") }
    setBusy(false)
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setNote(to === 'discord' ? 'Copié. Colle-le dans ton salon Discord.' : 'Copié. Tu peux le coller où tu veux.') } catch { setNote('Copie impossible : sélectionne le texte et copie-le à la main.') }
  }
  // Fermer la fenêtre de partage du téléphone n'est pas une erreur
  const share = data => navigator.share(data).catch(e => { if (e.name !== 'AbortError') setNote("Le partage n'a pas marché. Essaie de copier le message.") })
  const sendImage = async () => {
    setBusy(true); setNote('')
    try {
      const file = new File([await ticketImage(trip)], `${fileName(trip)}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) await share({ files: [file] })
      else { download(file, file.name); setNote('Image enregistrée dans tes téléchargements.') }
    } catch { setNote("L'image n'a pas pu être créée. Réessaie dans un instant.") }
    setBusy(false)
  }
  const addToCalendar = () => {
    download(new Blob([calendarFile(trip)], { type: 'text/calendar;charset=utf-8' }), `${fileName(trip)}.ics`)
    setNote("Fichier d'agenda enregistré. Ouvre-le pour ajouter le séjour à ton agenda.")
  }
  const enc = encodeURIComponent

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal q9-partage" style={{ maxWidth: 520 }}>
        <h2>Partager le séjour</h2>
        <fieldset className="q9-jours">
          <legend>Quel message ?</legend>
          {messages.map(m => <button type="button" key={m.id} aria-pressed={m.id === id} onClick={() => { setId(m.id); setNote('') }}>{m.nom}</button>)}
        </fieldset>
        <fieldset className="q9-jours">
          <legend>Pour où ?</legend>
          {PLATFORMS.map(p => <button type="button" key={p.id} aria-pressed={p.id === to} onClick={() => choosePlatform(p.id)}>{p.nom}</button>)}
        </fieldset>
        <label htmlFor="q9-message">Relis et change ce que tu veux avant d'envoyer</label>
        <textarea id="q9-message" rows={9} value={text} onChange={e => setText(e.target.value)} />
        {id === 'invitation' && isOwner && !link && <button className="btn" disabled={busy} onClick={addLink}>Ajouter le lien pour rejoindre le séjour</button>}
        {platform.max && text.length > platform.max && <p role="alert">Discord accepte {platform.max} caractères par message, et celui-ci en fait {text.length}. Raccourcis-le ou envoie-le en deux fois.</p>}
        <div className="q9-envois">
          {to === 'whatsapp' && <a className="btn btn-primary" href={`https://wa.me/?text=${enc(text)}`} target="_blank" rel="noreferrer">Ouvrir WhatsApp</a>}
          {to === 'mail' && <a className="btn btn-primary" href={`mailto:?subject=${enc(contenu.objet)}&body=${enc(text.replace(/\n/g, '\r\n'))}`}>Ouvrir mes e-mails</a>}
          {to === 'sms' && <a className="btn btn-primary" href={`sms:?&body=${enc(text)}`}>Ouvrir mes SMS</a>}
          {to === 'autre' && navigator.share && <button className="btn btn-primary" onClick={() => share({ text })}>Choisir une appli</button>}
          <button className={to === 'discord' ? 'btn btn-primary' : 'btn'} onClick={copy}>{to === 'discord' ? 'Copier pour Discord' : 'Copier'}</button>
        </div>
        {OPTIONS.discord && to === 'discord' && <Discord trip={trip} texte={text} onChange={onDiscord} />}
        <div className="q9-envois">
          {OPTIONS.imprimer && dates.length > 0 && <button className="btn" onClick={() => setFeuille(true)}>Imprimer ou PDF</button>}
          {OPTIONS.famille && !trip.options?.length && <button className="btn" onClick={() => setFamille(true)}>Page pour la famille</button>}
          <button className="btn" disabled={busy} onClick={sendImage}>Image du billet</button>
          {trip.startDate && trip.endDate && <button className="btn" onClick={addToCalendar}>Ajouter à mon agenda</button>}
        </div>
        <p role="status">{note}</p>
        {famille && <LienFamille trip={raw} onChange={onFamille} onClose={() => setFamille(false)} />}
        {feuille && <Imprimer trip={trip} moi={trip.voyageurs?.find(v => v.uid && v.uid === uid)} onClose={() => setFeuille(false)} />}
        <div className="modal-actions"><button className="btn" onClick={onClose}>Fermer</button></div>
      </div>
    </div>
  )
}
