import { datesOf, presenceText, tripDates } from '../../src/utils/presence.js'
import { rdvDu, texteRdv } from '../../src/utils/rendezvous.js'
import { met } from './courrier.mjs'
import { jour } from './langue.mjs'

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
