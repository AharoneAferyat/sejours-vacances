import { aEmporter, sansValise } from '../utils/bagages'
import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { Fenetre, Fond, Logo, Coche } from './Elements'
import { lisTexte, retiens, cap, periode, jourNumero, jourCourt, sansAccents, getTodayStr } from '../utils/base'
import { calcBalances, daysOf, isThere, tripDates, lesRdv, rdvDu, texteRdv, rangeResas, avantHeure, meConcerne, rangeTaches, pourMoi, estFaite } from '../utils/sejour'
import { ticketImage } from './Souvenirs'
import { photoUtilisee, visitPhoto } from '../utils/images'
import { getShareLinks, generateShareCode } from '../firebase'
import { OPTIONS } from '../options'
import { aussiDu } from './Organisation'
import { Code } from './Infos'
import { exemple } from '../utils/exemple'
import { avertir, annulable } from '../utils/dire'

// ─── messages ───────────────────────────────────────────────────────────

const long = date => new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const joursDates = trip => daysOf(trip).filter(d => d.date).sort((a, b) => a.date.localeCompare(b.date))
const range = trip => (trip.startDate && trip.endDate ? `du ${long(trip.startDate)} au ${long(trip.endDate)}` : '')
const plain = text => (text || '').replace(/\*\*(.*?)\*\*/g, '$1').trim()

const partRdv = trip => (l => (l.length ? [{ emoji: '🕑', titre: 'Rendez-vous', points: l.map(r => ({ texte: r.texte })) }] : []))(lesRdv(trip))

// Un message = un titre, une introduction et des parties. Chaque plateforme le met en forme à sa façon.
const dayPart = (day, trip) => {
  const acts = (day.activities || []).filter(a => !a.skipped)
  const absent = (trip.voyageurs || []).filter(v => !isThere(v, day.date, trip)).map(v => v.name)
  const rdv = rdvDu(trip, day.date)
  return {
    emoji: '📅', titre: cap(long(day.date)), vide: !acts.length && !rdv,
    points: rdv ? [{ texte: `Rendez-vous : ${texteRdv(rdv)}` }, ...acts.map(a => ({ texte: [a.startTime, a.title].filter(Boolean).join(' '), detail: a.subtitle }))] : acts.length ? acts.map(a => ({ texte: [a.startTime, a.title].filter(Boolean).join(' '), detail: a.subtitle })) : [{ texte: 'Rien de prévu pour le moment' }],
    note: absent.length ? `Sans ${absent.join(', ')}` : '',
  }
}

// La prochaine journée : aujourd'hui avant midi, demain ensuite, le premier jour si on n'est pas encore partis
function nextDay(trip) {
  const today = getTodayStr()
  const days = joursDates(trip)
  return days.find(d => (new Date().getHours() < 12 ? d.date >= today : d.date > today)) || null
}

// Les messages tout prêts. `contenu` renvoie null s'il n'y a rien à dire.
export const MESSAGES = [
  { id: 'invitation', nom: 'Invitation', contenu: trip => ({
    emoji: '🚆', titre: `On part : ${trip.name}`, intro: cap(range(trip)), objet: `Rejoins-nous : ${trip.name}`,
    fin: 'Rejoins le séjour sur Wagon 9 pour voir le programme, le budget et les infos.', court: 'Rejoins-nous sur Wagon 9', parties: partRdv(trip),
  }) },
  { id: 'infos', nom: 'Infos pratiques', contenu: trip => {
    const lieux = trip.destinations?.length ? trip.destinations : [trip]
    return { emoji: '📍', titre: trip.name, intro: cap(range(trip)), objet: `Infos pratiques : ${trip.name}`, parties: [
      ...partRdv(trip),
      ...lieux.filter(l => l.accommodation).map(l => ({ emoji: '🏠', titre: lieux.length > 1 ? `Logement à ${l.name}` : 'Logement', texte: [l.accommodation, l.accommodationPhone].filter(Boolean).join('\n') })),
      ...(trip.infoBlocks || []).filter(b => b.title && !b.prive).map(b => ({ emoji: b.icon, titre: b.title, texte: plain(b.content) })),
    ] }
  } },
  { id: 'jour', nom: 'Prochaine journée', contenu: trip => {
    const day = nextDay(trip)
    return day && { emoji: '🚆', titre: trip.name, objet: `${trip.name} : ${long(day.date)}`, parties: [dayPart(day, trip)] }
  } },
  { id: 'programme', nom: 'Tout le programme', contenu: trip => (tripDates(trip).length
    ? { emoji: '🚆', titre: trip.name, intro: cap(range(trip)), objet: `Le programme : ${trip.name}`, parties: joursDates(trip).map(d => dayPart(d, trip)) } : null) },
  { id: 'comptes', nom: 'Les comptes', contenu: trip => {
    if (!trip.expenses?.length) return null
    const { debts } = calcBalances(trip.expenses, trip.voyageurs || [], trip)
    return { emoji: '💶', titre: `Les comptes de ${trip.name}`, objet: `Les comptes : ${trip.name}`,
      fin: debts.length ? '' : 'Tout est réglé, personne ne doit rien.',
      parties: debts.length ? [{ points: debts.map(d => ({ texte: `${d.from.name} rembourse ${d.amount.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(d.amount) ? 0 : 2 })} € à ${d.to.name}` })) }] : [] }
  } },
]

const blocks = list => list.filter(Boolean).join('\n\n')
const lines = list => list.filter(Boolean).join('\n')

// Dans Discord, * _ ~ ` | changent la mise en forme, et @everyone prévient tout le salon
const discordSafe = t => String(t || '').split(/(https?:\/\/\S+)/).map((p, i) => (i % 2 ? p : p.replace(/([*_~`|\\])/g, '\\$1').replace(/@(everyone|here)/g, '@\u200b$1'))).join('')

// Emoji, titre en gras et points : `gras` et `propre` dépendent de l'appli
const rich = ({ titre, gras, propre = t => t || '' }) => (m, lien) => blocks([
  lines([titre(`${m.emoji} ${propre(m.titre)}`), propre(m.intro)]),
  ...m.parties.map(p => lines([
    p.titre && gras([p.emoji, propre(p.titre)].filter(Boolean).join(' ')),
    propre(p.texte),
    ...(p.points || []).map(x => `${gras === String ? '•' : '-'} ${propre(x.texte)}${x.detail ? ` (${propre(x.detail)})` : ''}`),
    propre(p.note),
  ])),
  lines([m.fin, lien]),
])

export const PLATFORMS = [
  { id: 'whatsapp', nom: 'WhatsApp', ecrire: rich({ titre: t => `*${t}*`, gras: t => `*${t}*` }) },
  { id: 'discord', nom: 'Discord', max: 2000, ecrire: rich({ titre: t => `## ${t}`, gras: t => `**${t}**`, propre: discordSafe }) },
  // SMS : court et sans emoji, pour tenir dans peu de messages
  { id: 'sms', nom: 'SMS', ecrire: (m, lien) => lines([
    [m.titre, m.intro && m.intro[0].toLowerCase() + m.intro.slice(1)].filter(Boolean).join(', '),
    ...m.parties.filter(p => !p.vide || m.parties.length === 1).map(p => [p.titre, [p.texte?.replace(/\s*\n\s*/g, ', '), ...(p.points || []).map(x => x.texte), p.note].filter(Boolean).join(', ')].filter(Boolean).join(' : ')),
    lien ? [m.court, lien].filter(Boolean).join(' : ') : m.court || m.fin,
  ]) },
  { id: 'mail', nom: 'E-mail', ecrire: (m, lien, moi) => blocks([
    'Bonjour,',
    lines([m.titre, m.intro]),
    ...m.parties.map(p => lines([p.titre, p.texte, ...(p.points || []).map(x => `- ${x.texte}${x.detail ? ` (${x.detail})` : ''}`), p.note])),
    lines([m.fin, lien]),
    lines(['À bientôt,', moi]),
  ]) },
  { id: 'autre', nom: 'Autre appli', ecrire: rich({ titre: String, gras: String }) },
]

// Fichier d'agenda : lisible par Google Agenda, Apple et Outlook
export function calendarFile(trip) {
  const esc = t => String(t || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
  const d = iso => iso.replaceAll('-', '')
  const after = iso => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10) }
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '')
  // « @quai9 » (ancien nom du site) doit rester : le changer mettrait les événements en double dans les agendas
  const event = (id, lines) => ['BEGIN:VEVENT', `UID:${id}@quai9`, `DTSTAMP:${stamp}`, ...lines, 'END:VEVENT']
  const place = trip.accommodation || trip.destination
  const events = event(trip.id, [`DTSTART;VALUE=DATE:${d(trip.startDate)}`, `DTEND;VALUE=DATE:${d(after(trip.endDate))}`, `SUMMARY:${esc(trip.name)}`, place && `LOCATION:${esc(place)}`].filter(Boolean))
  for (const day of joursDates(trip)) for (const a of (day.activities || []).filter(a => a.startTime && !a.skipped)) {
    const at = t => `${d(day.date)}T${t.replace(':', '')}00`
    events.push(...event(a.id, [`DTSTART:${at(a.startTime)}`, a.endTime > a.startTime && `DTEND:${at(a.endTime)}`, `SUMMARY:${esc(a.title)}`, a.subtitle && `DESCRIPTION:${esc(a.subtitle)}`].filter(Boolean)))
  }
  for (const { date } of lesRdv(trip)) { const r = rdvDu(trip, date); if (r.heure) events.push(...event(`rdv-${date}-${trip.id}`, [`DTSTART:${d(date)}T${r.heure.replace(':', '')}00`, `SUMMARY:${esc(`Rendez-vous : ${trip.name}`)}`, r.lieu && `LOCATION:${esc(r.lieu)}`].filter(Boolean))) }
  // La norme limite une ligne à 75 octets : la suite commence par une espace
  const fold = line => { const out = []; let cur = ''; for (const c of line) { if (new TextEncoder().encode(cur + c).length > 73) { out.push(cur); cur = '' } cur += c } return [...out, cur].join('\r\n ') }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wagon 9//FR', ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}

// ─── Discord ───────────────────────────────────────────────────────────

const BON = /^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/

// Envoyer directement dans un salon Discord. L'adresse du salon est gardée dans le séjour.
export function Discord({ trip, texte, onChange }) {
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
          <form className="add-row" onSubmit={relie}><input name="q9-adresse-salon-discord" aria-label="Adresse du salon Discord" inputMode="url" value={adresse} onChange={e => setAdresse(e.target.value)} placeholder="https://discord.com/api/webhooks/…" /><button className="btn btn-primary">Relier</button></form></details>)}
      <p role="status">{etat}</p>
    </div>
  )
}

// ─── Imprimer ──────────────────────────────────────────────────────────

const simple = t => (t || '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/_(.+?)_/g, '$1')

// Une feuille claire, à imprimer ou à enregistrer en PDF. Celle du groupe ne montre rien de privé : elle est faite pour être donnée.
// Celle « Pour moi » suit mes jours, et ajoute mes billets, mes infos, mes tâches et ma valise.
export function Imprimer({ trip, moi, onClose }) {
  const [perso, setPerso] = useState(false), vid = perso ? moi.id : null
  useEffect(() => {
    document.body.classList.add('q9-impression')
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', touche, true)
    return () => { document.body.classList.remove('q9-impression'); window.removeEventListener('keydown', touche, true) }
  }, [])
  const la = d => !perso || isThere(moi, d, trip), dates = tripDates(trip).filter(la), jours = daysOf(trip).filter(d => d.date && la(d.date)).sort((a, b) => a.date.localeCompare(b.date)), lieux = trip.destinations?.length ? trip.destinations : [{ name: trip.destination, accommodation: trip.accommodation, accommodationPhone: trip.accommodationPhone }]
  const resas = rangeResas((trip.resas || []).filter(r => (perso ? r.prive || !r.vid || r.vid === vid : !r.prive))), infos = (trip.infoBlocks || []).filter(b => perso || !b.prive)
  const taches = perso ? rangeTaches((trip.taches || []).filter(t => pourMoi(t, vid) && !estFaite(t, vid)), vid) : [], valise = perso ? aEmporter(trip.voyageurData?.[vid]) : [], achats = perso ? (trip.courses || []).filter(c => c.prive && !c.pris) : []
  const cases = l => <ul className="q9-feuille-cases">{l.map(x => <li key={x.id}><i className={x.fait ? 'fait' : undefined} /><span>{x.nom}</span></li>)}</ul>
  return createPortal(
    <div className="q9 q9-feuille" role="dialog" aria-modal="true" aria-label="Programme à imprimer">
      <div className="q9-feuille-barre"><button className="q9-btn q9-jaune" autoFocus onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button><button className="q9-btn" onClick={onClose}>Fermer</button>
        {moi && <div className="q9-feuille-choix" role="group" aria-label="Quel programme">{[[false, 'Pour le groupe'], [true, 'Pour moi']].map(([v, t]) => <button key={t} aria-pressed={perso === v} onClick={() => setPerso(v)}>{t}</button>)}</div>}
        {perso && <p>Cette feuille contient tes billets et tes infos à toi. Ne la donne pas au groupe.</p>}</div>
      <article>
        <header><div><h1>{trip.name}</h1>{dates.length > 0 && <p>{periode(dates[0], dates.at(-1))}</p>}<p>{perso ? `Le programme de ${moi.name}` : (trip.voyageurs || []).map(v => v.name).join(', ')}</p></div><Logo size={34} color="#1d1838" /></header>
        {lieux.some(l => l.accommodation) && <section><h2>Où on dort</h2>{lieux.filter(l => l.accommodation).map(l => <p key={l.name + l.accommodation}><b>{lieux.length > 1 && `${l.name} : `}</b>{[l.accommodation, l.accommodationPhone].filter(Boolean).join(', ')}</p>)}</section>}
        <section><h2>Le programme</h2>
          {jours.map(d => {
            const l = (d.activities || []).filter(a => !a.skipped && meConcerne(a, vid)), sans = (trip.voyageurs || []).filter(v => !isThere(v, d.date, trip)).map(v => v.name), r = rdvDu(trip, d.date), aussi = aussiDu(trip, d.date, vid)
            return <div className="q9-feuille-jour" key={d.id}><h3>{jourNumero(d.date)}</h3><ul>
              {r && <li><time /><span><b>Rendez-vous</b> {texteRdv(r)}</span></li>}
              {l.map(a => <li key={a.id}><time>{a.startTime}</time><span><b>{a.title}</b>{a.subtitle && ` ${a.subtitle}`}{a.pour && !perso && ` (pour ${trip.voyageurs?.find(v => v.id === a.pour)?.name || 'un voyageur'})`}</span></li>)}
              {aussi.map(t => <li key={t}><time /><span>{t}</span></li>)}{!l.length && !r && !aussi.length && <li><time /><span>Libre</span></li>}{sans.length > 0 && <li><time /><span><small>Sans {sans.join(', ')}</small></span></li>}</ul></div>
          })}
        </section>
        {resas.length > 0 && <section><h2>{perso ? 'Mes billets et réservations' : 'Réservations du groupe'}</h2>{resas.map(r => (
          <div key={r.id} className="q9-feuille-resa"><p><b>{r.titre}</b> {[r.date && cap(jourCourt(r.date)), r.heure, r.lieu, r.ligne && `ligne ${r.ligne}`, r.place && `place ${r.place}`, avantHeure(r) && `sois là à ${avantHeure(r)}`, r.ref && `référence ${r.ref}`].filter(Boolean).join(', ')}</p>
            {perso && r.codes?.map((c, i) => <Code key={i} code={c} />)}</div>))}</section>}
        {taches.length > 0 && <section><h2>À faire avant de partir</h2>{cases(taches.map(t => ({ id: t.id, nom: t.texte + (t.pour ? `, avant le ${jourNumero(t.pour).toLowerCase()}` : '') })))}</section>}
        {infos.length > 0 && <section><h2>Bon à savoir</h2>{infos.map(b => <div key={b.id} className="q9-feuille-info"><h3>{b.title}</h3><p>{simple(b.content)}</p></div>)}</section>}
        {valise.length > 0 && <section><h2>{sansValise(trip.voyageurData?.[vid]) ? 'Mon sac à dos' : 'Ma valise'}</h2>{cases(valise.map(o => ({ id: o.id, fait: o.done, nom: o.text })))}</section>}
        {achats.length > 0 && <section><h2>Mes achats</h2>{cases(achats.map(c => ({ id: c.id, nom: c.texte })))}</section>}
        <footer>Urgences : 112. Programme fait avec Wagon 9.</footer>
      </article>
    </div>, document.body)
}

// ─── LienFamille ───────────────────────────────────────────────────────

const cleSecrete = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_')

// Le lien pour la famille : trip.famille = { cle, logement }. Un seul lien par séjour, que chaque voyageur peut envoyer ou couper.
export function LienFamille({ trip, onChange, onClose }) {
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

// ─── ShareModal ────────────────────────────────────────────────────────

const MONTH = 30 * 86400000
// Un lien déjà créé ressert s'il lui reste au moins une semaine. Un lien sans fin n'est jamais repris tout seul.
const usable = l => !l.days && l.expiresAt > Date.now() + 7 * 86400000 && (!l.maxUses || l.usedCount < l.maxUses)
const fileName = trip => sansAccents(trip.name).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'sejour'

const lastPlatform = () => { const p = lisTexte('q9_partage'); return PLATFORMS.some(x => x.id === p) ? p : 'whatsapp' }

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

// Partager le séjour : un message tout prêt à relire, l'image du billet, ou l'agenda
export function ShareModal({ trip: raw, uid, onDiscord, onFamille, onClose }) {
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
  const choosePlatform = p => { setTo(p); setNote(''); retiens('q9_partage', p) }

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
      photoUtilisee(visitPhoto(trip.destination))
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
    <Fond onClose={onClose}>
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
    </Fond>
  )
}
