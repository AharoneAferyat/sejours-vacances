import { useState, useEffect } from 'react'
import { Icon, Choix } from './Elements'
import { demander } from '../utils/dire'
import { getShareLinks, mailsPrets, envoieInvitation, generateShareCode, invitedDaysOf, uninviteEmail, deleteShareLink } from '../firebase'
import { DayPicker } from './Voyageurs'
import { Rendezvous } from './EnTete'
import { tripDates, presenceText } from '../utils/sejour'
import { dateToStr, jourMois } from '../utils/base'
import { exemple } from '../utils/exemple'

// ─── QRCode ────────────────────────────────────────────────────────────

export function QRCode({ value, size = 160 }) {
  const [modules, setModules] = useState(null)
  useEffect(() => { if (value) setModules(generateQR(value)) }, [value])
  if (!modules) return null
  const n = modules.length
  return (
    <div style={{ borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)', background: '#fff', padding: 6, display: 'inline-block' }}>
      <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}>
        {modules.map((row, y) => row.map((v, x) => v ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#000" /> : null))}
      </svg>
    </div>
  )
}

function generateQR(text) {
  const data = new TextEncoder().encode(text)
  const len = data.length
  const caps = [0,17,32,53,78,106,134,154,192,230,271]
  let ver = 1
  for (let v = 1; v <= 10; v++) { if (len <= caps[v]) { ver = v; break } }
  if (len > caps[10]) ver = 10

  const size = ver * 4 + 17
  const grid = Array.from({length: size}, () => Array(size).fill(null))
  const reserved = Array.from({length: size}, () => Array(size).fill(false))

  function finderPattern(row, col) {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const rr = row+r, cc = col+c
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue
      const isFinder = (r >= 0 && r <= 6 && c >= 0 && c <= 6) &&
        (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))
      grid[rr][cc] = isFinder ? 1 : 0
      reserved[rr][cc] = true
    }
  }
  finderPattern(0, 0); finderPattern(0, size - 7); finderPattern(size - 7, 0)

  for (let i = 8; i < size - 8; i++) {
    grid[6][i] = i % 2 === 0 ? 1 : 0; reserved[6][i] = true
    grid[i][6] = i % 2 === 0 ? 1 : 0; reserved[i][6] = true
  }
  grid[size - 8][8] = 1; reserved[size - 8][8] = true

  if (ver >= 2) {
    const pos = [6, size - 7]
    for (const r of pos) for (const c of pos) {
      if (reserved[r]?.[c]) continue
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        const rr = r+dr, cc = c+dc
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue
        grid[rr][cc] = (Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0)) ? 1 : 0
        reserved[rr][cc] = true
      }
    }
  }

  for (let i = 0; i < 9; i++) {
    if (i < size) { reserved[8][i] = true; reserved[i][8] = true }
    if (size - 1 - i >= 0) { reserved[8][size-1-i] = true; reserved[size-1-i][8] = true }
  }

  const totalBits = caps[ver] * 8
  const bits = []
  const push = (val, len) => { for (let i = len-1; i >= 0; i--) bits.push((val >> i) & 1) }
  push(0b0100, 4)
  push(data.length, ver >= 10 ? 16 : 8)
  for (const b of data) push(b, 8)
  push(0, Math.min(4, totalBits - bits.length))
  while (bits.length % 8 !== 0) bits.push(0)
  const pads = [0b11101100, 0b00010001]
  let pi = 0
  while (bits.length < totalBits) { push(pads[pi % 2], 8); pi++ }

  let bitIdx = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const upward = ((Math.floor((size - 1 - right) / 2)) % 2) === 0
        const y = upward ? size - 1 - vert : vert
        if (y < 0 || y >= size || x < 0 || x >= size) continue
        if (reserved[y][x]) continue
        grid[y][x] = bitIdx < bits.length ? bits[bitIdx] : 0
        bitIdx++
      }
    }
  }

  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    if (!reserved[r][c]) grid[r][c] ^= ((r + c) % 2 === 0) ? 1 : 0
  }

  const formatBits = [1,1,1,0,1,1,1,1,1,0,0,0,1,0,0]
  for (let i = 0; i < 15; i++) {
    const bit = formatBits[i]
    if (i < 6) grid[8][i] = bit
    else if (i < 8) grid[8][i + 1] = bit
    else if (i < 9) grid[8 - (i - 8)][8] = bit
    else grid[14 - i][8] = bit
    if (i < 8) grid[size - 1 - i][8] = bit
    else grid[8][size - 15 + i] = bit
  }

  return grid.map(row => row.map(v => v === 1 ? 1 : 0))
}

// ─── InvitePanel ───────────────────────────────────────────────────────

const EXPIRES = [['24 heures', 86400000], ['7 jours', 604800000], ['30 jours', 2592000000], ['Sans limite de temps', '']]
const USES = [['Sans limite', ''], ['1 personne', 1], ['3 personnes', 3], ['5 personnes', 5], ['10 personnes', 10]]
const linkOf = code => `${window.location.origin}/?share=${code}`

// Inviter dans un séjour : par e-mail (l'invitation arrive dans le compte) ou par lien / QR code
export function InvitePanel({ trip, uid, admin, onInvite, onChange }) {
  const [email, setEmail] = useState('')
  const [days, setDays] = useState(null)
  const [sent, setSent] = useState(null)
  const [parti, setParti] = useState('') // 'envoye', 'limite' ou true si aucun e-mail n'est parti
  const [mot, setMot] = useState('')
  const [mails, setMails] = useState(false)
  const [envoi, setEnvoi] = useState(null)
  const [error, setError] = useState('')
  const [links, setLinks] = useState([])
  const [open, setOpen] = useState(null)
  const [expiresIn, setExpiresIn] = useState(2592000000)
  const [maxUses, setMaxUses] = useState('')
  const [copied, setCopied] = useState(null)
  const isOwner = trip.ownerUid === uid || admin

  const load = () => getShareLinks(uid, trip.id).then(setLinks).catch(() => {})
  useEffect(() => { if (isOwner && !admin && !exemple.actif) load() }, [trip.id, isOwner])

  useEffect(() => { let la = true; if (isOwner && !exemple.actif) mailsPrets().then(ok => la && setMails(ok)); return () => { la = false } }, [isOwner])

  const chef = trip.voyageurs?.find(v => v.uid && v.uid === trip.ownerUid)?.name
  if (exemple.actif) return <p>Tes amis montent à bord par e-mail, avec un lien ou un QR code, pour tout le séjour ou quelques jours. Ici, c'est un exemple : personne n'est invité.</p>
  if (!isOwner) return <p>{chef ? `Demande à ${chef}, qui organise ce séjour : ` : 'Demande à l\'organisateur : '}lui seul peut inviter.</p>

  const invite = async e => {
    e.preventDefault()
    const to = email.trim().toLowerCase()
    setError('')
    const fait = await onInvite(trip.id, to, days, mot.trim())
    if (fait === 'deja') return setError(`${to} est déjà à bord.`)
    if (fait) { setSent(to); setParti(fait); setEmail(''); setMot('') } else setError("L'invitation n'est pas partie. Réessaie dans un instant.")
  }
  const renvoie = async e => { setError(''); setSent(null); setEnvoi(e); const r = await envoieInvitation(trip.id, e); setEnvoi(null); setSent(e); setParti(r) }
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
        {mails && <><label htmlFor="inviter-mot" style={{ marginTop: '.8rem' }}>Un petit mot dans l'e-mail (facultatif)</label>
        <textarea id="inviter-mot" rows={2} maxLength={300} value={mot} onChange={e => setMot(e.target.value)} placeholder="On a besoin de toi pour la raclette !" /></>}
      </form>
      {sent && <p role="status">{parti === 'envoye' ? <>L'e-mail pour {sent} vient de partir. Dis-lui de regarder aussi dans ses spams : la première fois, il arrive souvent là.</> : parti === 'limite' ? <>Assez d'e-mails pour aujourd'hui : 3 par ami et 20 en tout. L'invitation reste dans son compte : <a href={mail}>préviens cette personne</a>.</> : <>{sent} est invité. L'invitation l'attend dans son compte : <a href={mail}>préviens cette personne</a>.</>}</p>}
      {error && <p role="alert" style={{ color: 'var(--red)' }}>{error}</p>}
      {(trip.invitedEmails || []).map(e => (
        <div key={e} className="q9-ligne"><span>{e}<small>En attente{invitedDaysOf(trip, e) && `, ${presenceText(invitedDaysOf(trip, e))}`}</small></span>{mails && <button className="btn" disabled={!!envoi} aria-label={`Renvoyer l'e-mail à ${e}`} onClick={() => renvoie(e)}>{envoi === e ? 'Envoi…' : 'Renvoyer'}</button>}<button className="btn" onClick={() => uninviteEmail(trip.id, e).catch(() => setError("L'invitation n'a pas pu être annulée. Réessaie dans un instant."))}>Annuler</button></div>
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
