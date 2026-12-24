import { calcBalances } from './budget'
import { tripDates, isThere, daysOf as allDays } from './presence'
import { lesRdv, rdvDu, texteRdv } from './rendezvous'
import { getTodayStr } from './index'

const long = date => new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const cap = t => t.charAt(0).toUpperCase() + t.slice(1)
const daysOf = trip => allDays(trip).filter(d => d.date).sort((a, b) => a.date.localeCompare(b.date))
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
  const days = daysOf(trip)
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
    ? { emoji: '🚆', titre: trip.name, intro: cap(range(trip)), objet: `Le programme : ${trip.name}`, parties: daysOf(trip).map(d => dayPart(d, trip)) } : null) },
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
  for (const day of daysOf(trip)) for (const a of (day.activities || []).filter(a => a.startTime && !a.skipped)) {
    const at = t => `${d(day.date)}T${t.replace(':', '')}00`
    events.push(...event(a.id, [`DTSTART:${at(a.startTime)}`, a.endTime > a.startTime && `DTEND:${at(a.endTime)}`, `SUMMARY:${esc(a.title)}`, a.subtitle && `DESCRIPTION:${esc(a.subtitle)}`].filter(Boolean)))
  }
  for (const { date } of lesRdv(trip)) { const r = rdvDu(trip, date); if (r.heure) events.push(...event(`rdv-${date}-${trip.id}`, [`DTSTART:${d(date)}T${r.heure.replace(':', '')}00`, `SUMMARY:${esc(`Rendez-vous : ${trip.name}`)}`, r.lieu && `LOCATION:${esc(r.lieu)}`].filter(Boolean))) }
  // La norme limite une ligne à 75 octets : la suite commence par une espace
  const fold = line => { const out = []; let cur = ''; for (const c of line) { if (new TextEncoder().encode(cur + c).length > 73) { out.push(cur); cur = '' } cur += c } return [...out, cur].join('\r\n ') }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wagon 9//FR', ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
