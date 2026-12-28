import nodemailer from 'nodemailer'
import { datesOf, tripDates, presenceText, rdvDu, texteRdv, resasDu, rangeTaches, resteAFaire } from '../../src/utils/sejour.js'
import { aEmporter, sansValise } from '../../src/utils/bagages.js'
import { jour, langueDe } from './base.mjs'

// ─── courrier ──────────────────────────────────────────────────────────

// L'envoi se fait depuis l'adresse Gmail du site. Sans ces deux variables, rien ne part et le site marche comme avant.
export const courrierPret = () => !!(process.env.GMAIL_ADRESSE && process.env.GMAIL_MOT_DE_PASSE)
export const facteur = () => {
  const de = process.env.GMAIL_ADRESSE.trim()
  const t = nodemailer.createTransport({ service: 'gmail', auth: { user: de, pass: process.env.GMAIL_MOT_DE_PASSE.replace(/\s/g, '') }, pool: true, maxConnections: 3, connectionTimeout: 8000, socketTimeout: 12000 })
  return { envoie: m => t.sendMail({ from: { name: 'Wagon 9', address: de }, ...m }), ferme: () => t.close() }
}

export const SITE = () => process.env.URL || 'https://wagon9.netlify.app'
const sur = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const ligne = t => String(t ?? '').replace(/[\r\n]+/g, ' ').trim()

// Un e-mail = un titre, une phrase, des parties { titre, points } et un bouton. En texte simple et en version dessinée.
export function met({ objet, titre, phrase, parties = [], bouton, pied, langue = 'fr' }) {
  const l = parties.filter(p => p.points.length), url = SITE()
  return {
    subject: ligne(objet).slice(0, 150),
    text: [titre, phrase, ...l.map(p => [p.titre, ...p.points.map(x => `- ${ligne(x)}`)].join('\n')), `${bouton}${langue === 'en' ? '' : ' '}: ${url}`, pied].filter(Boolean).join('\n\n'),
    html: `<!doctype html><html lang="${langue}"><body style="margin:0;background:#bfe0f2;font-family:Figtree,Helvetica,Arial,sans-serif;color:#1d1838">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:18px;overflow:hidden">
<tr><td style="background:#d13f1f;color:#fff;padding:14px 24px;font-weight:700;font-size:16px">${langue === 'en' ? 'Trip ticket' : 'Billet de séjour'}<span style="float:right">Wagon 9</span></td></tr>
<tr><td style="padding:26px 24px 8px"><h1 style="margin:0 0 10px;font-size:30px;line-height:1.1">${sur(titre)}</h1><p style="margin:0;font-size:17px;line-height:1.5">${sur(phrase)}</p></td></tr>
${l.map(p => `<tr><td style="padding:16px 24px 0"><h2 style="margin:0 0 6px;font-size:19px">${sur(p.titre)}</h2>${p.points.map(x => `<p style="margin:0 0 6px;font-size:16px;line-height:1.45">${sur(x)}</p>`).join('')}</td></tr>`).join('\n')}
<tr><td style="padding:24px"><a href="${sur(url)}" style="display:inline-block;background:#ffc24f;color:#1d1838;padding:14px 22px;border-radius:12px;font-weight:700;font-size:17px;text-decoration:none">${sur(bouton)}</a></td></tr>
<tr><td style="border-top:2px dashed #bdb8cf;padding:16px 24px 22px;font-size:14px;line-height:1.5;color:#5b5670">${sur(pied)}</td></tr>
</table></td></tr></table></body></html>`,
  }
}

// ─── invitation ────────────────────────────────────────────────────────

// Seul l'organisateur peut faire partir l'e-mail, et seulement vers une adresse qu'il a déjà invitée
export const peutInviter = (sejour, uid, email) => !!sejour && sejour.ownerUid === uid && (sejour.invitedEmails || []).includes(email)

// Le petit mot de l'organisateur, sans lien : personne ne doit pouvoir s'en servir pour envoyer vers un autre site
export const petitMot = v => (typeof v === 'string' ? v.replace(/\b(?:https?:\/\/|www\.)\S+/gi, ' ').replace(/(\w)\.(?=[a-z])/gi, '$1. ').replace(/\s+/g, ' ').trim().slice(0, 300) : '')

export function invitation(sejour, uid, email, mot, langue = 'fr') {
  const nom = sejour.voyageurs?.find(v => v.uid === uid)?.name, qui = nom && !/^(Moi|Me)$/.test(nom) ? nom : '', dit = petitMot(mot)
  const ami = sejour.voyageurs?.find(v => (v.email || '').toLowerCase() === email && !v.uid)?.name
  const siens = datesOf({ days: sejour.invitedDays?.find(i => i.email === email)?.days }, sejour), tous = tripDates(sejour)
  const rdv = rdvDu(sejour, siens[0]), lieu = sejour.destination && !sejour.name.toLowerCase().includes(sejour.destination.toLowerCase()) ? ` (${sejour.destination})` : ''
  if (langue === 'en') return met({
    langue, objet: qui ? `${qui} invited you: ${sejour.name}` : `You're invited: ${sejour.name}`,
    titre: qui ? `${qui} is saving you a seat` : 'A seat is waiting for you',
    phrase: `Hi${ami ? ` ${ami}` : ''}! ${qui || 'A friend'} is planning “${sejour.name}”${lieu}${tous.length ? `, from ${jour(tous[0], langue)} to ${jour(tous.at(-1), langue)}` : ''}, and would love you to come.`,
    parties: [
      { titre: qui ? `A note from ${qui}` : 'A note from your friend', points: dit ? [`“${dit}”`] : [] },
      { titre: 'Your days', points: siens.length && siens.length < tous.length ? [siens.map(d => jour(d, langue)).join(', ')] : [] },
      { titre: 'Meeting point', points: rdv ? [texteRdv(rdv)] : [] },
      { titre: 'To get on board', points: [`Create your account with this address (${email}) or sign in: the invitation is waiting for you. You'll see the plan, who's coming and what to pack.`] },
    ],
    bouton: 'See the invitation', pied: `This email comes from Wagon 9, the site where ${qui || 'your friend'} is planning this trip. Don't know this person? Just ignore it, nothing will happen.`,
  })
  const quand = tous.length ? `, du ${jour(tous[0])} au ${jour(tous.at(-1))}` : ''
  return met({
    objet: qui ? `${qui} t'invite : ${sejour.name}` : `Tu es invité : ${sejour.name}`,
    titre: qui ? `${qui} t'attend à bord` : 'On t\'attend à bord',
    phrase: `Salut${ami ? ` ${ami}` : ''} ! ${qui ? `${qui} prépare` : 'Un ami prépare'} « ${sejour.name} »${lieu}${quand}, et aimerait que tu viennes.`,
    parties: [
      { titre: qui ? `Le mot de ${qui}` : 'Son petit mot', points: dit ? [`« ${dit} »`] : [] },
      { titre: 'Tu es attendu', points: siens.length && siens.length < tous.length ? [presenceText(siens)] : [] },
      { titre: 'Rendez-vous', points: rdv ? [texteRdv(rdv)] : [] },
      { titre: 'Pour monter à bord', points: [`Crée ton compte avec cette adresse (${email}) ou connecte-toi : l'invitation t'attend. Tu y verras le programme, qui vient et ce qu'il faut emporter.`] },
    ],
    bouton: 'Voir l\'invitation', pied: `Cet e-mail part de Wagon 9, le site où ${qui || 'ton ami'} organise ce séjour. Tu ne connais pas cette personne ? Ignore-le, rien ne se passera.`,
  })
}

// ─── rappels ───────────────────────────────────────────────────────────

const MAX_PAR_JOUR = 400 // Gmail s'arrête à 500 destinataires
const plus = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10)
export const aujourdhui = (d = new Date()) => d.toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' })
const PIED = "Tu reçois cet e-mail parce que tu participes à ce séjour sur Wagon 9. Pour ne plus en recevoir : Mon compte, Mes informations, Rappels par e-mail."

// Le contenu pour une personne. `reste` : 1 (la veille) ou 7 (une semaine avant).
export function rappel(sejour, moi, reste, langue = 'fr') {
  const date = datesOf(moi, sejour)[0], rdv = rdvDu(sejour, date)
  const lieu = sejour.destination || sejour.name
  const programme = (sejour.destinations?.length ? sejour.destinations.flatMap(d => d.days || []) : sejour.days || []).find(d => d.date === date)?.activities?.filter(a => !a.skipped) || []
  const taches = rangeTaches(resteAFaire(sejour, moi.id), moi.id)
  const mien = sejour.voyageurData?.[moi.id], valise = aEmporter(mien).filter(i => !i.done), sac = sansValise(mien)
  if (langue === 'en') return met({
    langue, objet: reste === 1 ? `It's tomorrow: ${sejour.name}` : `One week to go: ${sejour.name}`,
    titre: reste === 1 ? `${lieu}, it's tomorrow` : `${lieu}, in one week`,
    phrase: `Hi${moi.name ? ` ${moi.name}` : ''}! You leave on ${jour(date, langue)}.`,
    parties: [
      { titre: 'Meeting point', points: rdv ? [texteRdv(rdv)] : [] },
      { titre: 'Tickets and bookings', points: resasDu(sejour, date, moi.id).map(r => [[r.heure, r.titre].filter(Boolean).join(' '), r.ref && `reference ${r.ref}`, r.lieu, r.note].filter(Boolean).join(', ')) },
      { titre: 'Still to do', points: taches.slice(0, 8).map(t => `${t.texte}${t.pour ? ` (by ${jour(t.pour, langue)})` : ''}`) },
      ...(reste === 1 ? [{ titre: "Tomorrow's plan", points: programme.slice(0, 8).map(a => [a.startTime, a.title].filter(Boolean).join(' ')) }] : []),
      { titre: sac ? 'In your backpack' : 'In your suitcase', points: valise.length ? [`${valise.length > 1 ? `${valise.length} things are missing` : 'One thing is missing'}: ${valise.slice(0, 6).map(i => i.text).join(', ')}${valise.length > 6 ? '…' : '.'}`] : [] },
    ],
    bouton: 'Open my trip', pied: "You're getting this email because you're part of this trip on Wagon 9. To stop them: My account, My details, Email reminders.",
  })
  return met({
    objet: reste === 1 ? `C'est demain : ${sejour.name}` : `Dans une semaine : ${sejour.name}`,
    titre: reste === 1 ? `${lieu}, c'est demain` : `${lieu}, dans une semaine`,
    phrase: `Salut ${moi.name || ''} ! Ton départ est le ${jour(date)}.`.replace(' !', '\u00a0!').replace('  ', ' '),
    parties: [
      { titre: 'Rendez-vous', points: rdv ? [texteRdv(rdv)] : [] },
      { titre: 'Billets et réservations', points: resasDu(sejour, date, moi.id).map(r => [[r.heure, r.titre].filter(Boolean).join(' '), r.ref && `référence ${r.ref}`, r.lieu, r.note].filter(Boolean).join(', ')) },
      { titre: 'Encore à faire', points: taches.slice(0, 8).map(t => `${t.texte}${t.pour ? ` (avant le ${jour(t.pour)})` : ''}`) },
      ...(reste === 1 ? [{ titre: 'Au programme demain', points: programme.slice(0, 8).map(a => [a.startTime, a.title].filter(Boolean).join(' ')) }] : []),
      { titre: sac ? 'Dans ton sac à dos' : 'Dans ta valise', points: valise.length ? [`${valise.length > 1 ? `Il manque ${valise.length} choses` : 'Il manque une chose'} : ${valise.slice(0, 6).map(i => i.text).join(', ')}${valise.length > 6 ? '…' : '.'}`] : [] },
    ],
    bouton: 'Ouvrir mon séjour', pied: PIED,
  })
}

// Chaque jour : qui part demain, qui part dans une semaine. `marque` garde la trace des envois pour ne jamais écrire deux fois.
export async function envoieRappels({ base, facteur, marque, jourJ = aujourdhui(), fin = Infinity }) {
  const cibles = { [plus(jourJ, 1)]: 1, [plus(jourJ, 7)]: 7 }
  const aFaire = []
  for (const s of await base.sejours(plus(jourJ, 1))) {
    if (s.closed || s.archived) continue
    for (const v of s.voyageurs || []) {
      const reste = v.uid && s.memberUids?.includes(v.uid) && cibles[datesOf(v, s)[0]]
      if (reste) aFaire.push({ s, v, reste, cle: `${s.id}/${v.uid}/${reste}/${datesOf(v, s)[0]}` })
    }
  }
  // La veille passe avant la semaine, si la limite du jour est atteinte
  aFaire.sort((a, b) => a.reste - b.reste)
  const adresses = await base.adresses([...new Set(aFaire.map(x => x.v.uid))])
  const bilan = { prevus: aFaire.length, envoyes: 0, passes: 0, rates: 0 }
  const un = async ({ s, v, reste, cle }) => {
    const to = adresses.get(v.uid)
    const compte = to && await base.lit(`users/${v.uid}`)
    if (!to || bilan.envoyes >= MAX_PAR_JOUR || Date.now() > fin || compte?.rappels === false || !(await marque.pose(cle))) return bilan.passes++
    try { await facteur.envoie({ to, ...rappel(s, v, reste, langueDe(compte?.langue)) }); bilan.envoyes++ } catch (e) { bilan.rates++; await marque.retire(cle); console.warn('Rappel non parti :', e.code || e.message) }
  }
  for (let i = 0; i < aFaire.length; i += 3) await Promise.all(aFaire.slice(i, i + 3).map(un))
  return bilan
}
