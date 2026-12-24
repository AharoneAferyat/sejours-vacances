import { datesOf, presenceText, tripDates } from '../../src/utils/presence.js'
import { rdvDu, texteRdv } from '../../src/utils/rendezvous.js'
import { met } from './courrier.mjs'

const jour = d => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

// Seul l'organisateur peut faire partir l'e-mail, et seulement vers une adresse qu'il a déjà invitée
export const peutInviter = (sejour, uid, email) => !!sejour && sejour.ownerUid === uid && (sejour.invitedEmails || []).includes(email)

export function invitation(sejour, uid, email) {
  const qui = sejour.voyageurs?.find(v => v.uid === uid)?.name
  const siens = datesOf({ days: sejour.invitedDays?.find(i => i.email === email)?.days }, sejour), tous = tripDates(sejour)
  const rdv = rdvDu(sejour, siens[0])
  return met({
    objet: `${qui && qui !== 'Moi' ? `${qui} t'invite` : 'Tu es invité'} : ${sejour.name}`,
    titre: sejour.name, phrase: `${qui && qui !== 'Moi' ? `${qui} t'invite` : 'Tu es invité'} dans ce séjour sur Wagon 9${tous.length ? `, du ${jour(tous[0])} au ${jour(tous.at(-1))}` : ''}.`,
    parties: [
      { titre: 'Tu es attendu', points: siens.length && siens.length < tous.length ? [presenceText(siens)] : [] },
      { titre: 'Rendez-vous', points: rdv ? [texteRdv(rdv)] : [] },
      { titre: 'Pour monter à bord', points: [`Crée ton compte avec cette adresse (${email}) ou connecte-toi : l'invitation t'attend.`] },
    ],
    bouton: 'Voir l\'invitation', pied: "Tu ne connais pas cette personne ? Ignore cet e-mail, rien ne se passera.",
  })
}
