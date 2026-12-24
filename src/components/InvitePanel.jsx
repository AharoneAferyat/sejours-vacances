import Icon from './Icon'
import { Choix } from './Champs'
import { demander } from '../utils/dire'
import { useEffect, useState } from 'react'
import { generateShareCode, getShareLinks, deleteShareLink, uninviteEmail, invitedDaysOf } from '../firebase'
import QRCode from './QRCode'
import DayPicker from './DayPicker'
import Rendezvous from './Rendezvous'
import { presenceText, tripDates } from '../utils/presence'
import { dateToStr } from '../utils'
import { jourMois } from '../utils/texte'
import { exemple } from '../utils/exemple'

const EXPIRES = [['24 heures', 86400000], ['7 jours', 604800000], ['30 jours', 2592000000], ['Sans limite de temps', '']]
const USES = [['Sans limite', ''], ['1 personne', 1], ['3 personnes', 3], ['5 personnes', 5], ['10 personnes', 10]]
const linkOf = code => `${window.location.origin}/?share=${code}`

// Inviter dans un séjour : par e-mail (l'invitation arrive dans le compte) ou par lien / QR code
export default function InvitePanel({ trip, uid, admin, onInvite, onChange }) {
  const [email, setEmail] = useState('')
  const [days, setDays] = useState(null)
  const [sent, setSent] = useState(null)
  const [parti, setParti] = useState(false)
  const [error, setError] = useState('')
  const [links, setLinks] = useState([])
  const [open, setOpen] = useState(null)
  const [expiresIn, setExpiresIn] = useState(2592000000)
  const [maxUses, setMaxUses] = useState('')
  const [copied, setCopied] = useState(null)
  const isOwner = trip.ownerUid === uid || admin

  const load = () => getShareLinks(uid, trip.id).then(setLinks).catch(() => {})
  useEffect(() => { if (isOwner && !admin && !exemple.actif) load() }, [trip.id, isOwner])

  const chef = trip.voyageurs?.find(v => v.uid && v.uid === trip.ownerUid)?.name
  if (exemple.actif) return <p>Tes amis montent à bord par e-mail, avec un lien ou un QR code, pour tout le séjour ou quelques jours. Ici, c'est un exemple : personne n'est invité.</p>
  if (!isOwner) return <p>{chef ? `Demande à ${chef}, qui organise ce séjour : ` : 'Demande à l\'organisateur : '}lui seul peut inviter.</p>

  const invite = async e => {
    e.preventDefault()
    const to = email.trim().toLowerCase()
    setError('')
    const fait = await onInvite(trip.id, to, days)
    if (fait === 'deja') return setError(`${to} est déjà à bord.`)
    if (fait) { setSent(to); setParti(fait === 'envoye'); setEmail('') } else setError("L'invitation n'est pas partie. Réessaie dans un instant.")
  }
  const create = async () => {
    setError('')
    try {
      const code = await generateShareCode(uid, trip.id, trip.name, { days, maxUses: Number(maxUses) || null, expiresIn: Number(expiresIn) || null })
      await load(); setOpen(code)
    } catch { setError("Le lien n'a pas pu être créé. Réessaie dans un instant.") }
  }
  const copy = async code => { try { await navigator.clipboard.writeText(linkOf(code)); setCopied(code); setTimeout(() => setCopied(null), 2000) } catch { setError(`Copie impossible. Voici le lien : ${linkOf(code)}`) } }
  const over = l => (l.expiresAt && Date.now() > l.expiresAt ? 'Expiré' : l.maxUses && l.usedCount >= l.maxUses ? 'Complet' : null)
  const mail = `mailto:${sent}?subject=${encodeURIComponent(`Rejoins-moi : ${trip.name}`)}&body=${encodeURIComponent(`Salut ! Je t'ai invité dans notre séjour « ${trip.name} » sur Wagon 9. Crée ton compte avec cette adresse e-mail et tu verras l'invitation : ${window.location.origin}`)}`

  return (
    <div className="q9-inviter">
      <DayPicker trip={trip} value={days} onChange={setDays} label="Pour quels jours ?" />
      <Rendezvous trip={trip} date={(days || tripDates(trip))[0]} onChange={onChange} />
      <form onSubmit={invite} className="form-group">
        <label htmlFor="inviter-email">Par e-mail : l'invitation arrive dans son compte Wagon 9</label>
        <div className="add-row">
          <input id="inviter-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="ami@mail.com" />
          <button className="btn btn-primary">Inviter</button>
        </div>
      </form>
      {sent && <p role="status">{sent} est invité{parti ? '. Un e-mail vient de partir.' : <>. L'invitation l'attend dans son compte : <a href={mail}>préviens cette personne</a>.</>}</p>}
      {error && <p role="alert" style={{ color: 'var(--red)' }}>{error}</p>}
      {(trip.invitedEmails || []).map(e => (
        <div key={e} className="q9-ligne"><span>{e}<small>En attente{invitedDaysOf(trip, e) && `, ${presenceText(invitedDaysOf(trip, e))}`}</small></span><button className="btn" onClick={() => uninviteEmail(trip.id, e).catch(() => setError("L'invitation n'a pas pu être annulée. Réessaie dans un instant."))}>Annuler</button></div>
      ))}

      {!admin && <><div className="form-row" style={{ marginTop: '1rem' }}>
        <div className="form-group"><label htmlFor="inv-exp">Lien valable</label><Choix id="inv-exp" value={expiresIn} onChange={e => setExpiresIn(e.target.value)}>{EXPIRES.map(([l, v]) => <option key={l} value={v}>{l}</option>)}</Choix></div>
        <div className="form-group"><label htmlFor="inv-max">Pour</label><Choix id="inv-max" value={maxUses} onChange={e => setMaxUses(e.target.value)}>{USES.map(([l, v]) => <option key={l} value={v}>{l}</option>)}</Choix></div>
      </div>
      <button className="btn btn-primary" onClick={create}>Créer un lien et un QR code</button>
      {links.map(l => (
        <div key={l.code} className="q9-ligne">
          <span>{l.code}<small>{over(l) || `${l.usedCount} personne${l.usedCount > 1 ? 's' : ''}${l.maxUses ? ` sur ${l.maxUses}` : ''}`}{l.days && `, ${presenceText(l.days)}`}{!over(l) && (l.expiresAt ? `, jusqu'au ${jourMois(dateToStr(new Date(l.expiresAt)))}` : ', sans limite de temps')}</small></span>
          {!over(l) && <button className="btn" onClick={() => copy(l.code)}>{copied === l.code ? 'Copié' : 'Copier le lien'}</button>}
          {!over(l) && <button className="btn" onClick={() => setOpen(open === l.code ? null : l.code)}>QR</button>}
          <button className="btn btn-danger" aria-label={`Supprimer le lien ${l.code}`} onClick={async () => { if (await demander('Supprimer ce lien ? Il ne marchera plus.')) { await deleteShareLink(l.code).catch(() => setError("Le lien n'a pas pu être supprimé. Réessaie dans un instant.")); load() } }}><Icon name="corbeille" size={17} /></button>
          {open === l.code && <div className="q9-qr"><QRCode value={linkOf(l.code)} size={170} /></div>}
        </div>
      ))}</>}
    </div>
  )
}
