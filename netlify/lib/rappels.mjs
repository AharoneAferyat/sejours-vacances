import { datesOf } from '../../src/utils/presence.js'
import { rdvDu, texteRdv } from '../../src/utils/rendezvous.js'
import { resasDu } from '../../src/utils/resas.js'
import { rangeTaches, resteAFaire } from '../../src/utils/taches.js'
import { met } from './courrier.mjs'
import { jour, langueDe } from './langue.mjs'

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
  const valise = (sejour.voyageurData?.[moi.id]?.valise || []).filter(i => !i.done)
  if (langue === 'en') return met({
    langue, objet: reste === 1 ? `It's tomorrow: ${sejour.name}` : `One week to go: ${sejour.name}`,
    titre: reste === 1 ? `${lieu}, it's tomorrow` : `${lieu}, in one week`,
    phrase: `Hi${moi.name ? ` ${moi.name}` : ''}! You leave on ${jour(date, langue)}.`,
    parties: [
      { titre: 'Meeting point', points: rdv ? [texteRdv(rdv)] : [] },
      { titre: 'Tickets and bookings', points: resasDu(sejour, date, moi.id).map(r => [[r.heure, r.titre].filter(Boolean).join(' '), r.ref && `reference ${r.ref}`, r.lieu, r.note].filter(Boolean).join(', ')) },
      { titre: 'Still to do', points: taches.slice(0, 8).map(t => `${t.texte}${t.pour ? ` (by ${jour(t.pour, langue)})` : ''}`) },
      ...(reste === 1 ? [{ titre: "Tomorrow's plan", points: programme.slice(0, 8).map(a => [a.startTime, a.title].filter(Boolean).join(' ')) }] : []),
      { titre: 'In your suitcase', points: valise.length ? [`${valise.length > 1 ? `${valise.length} things are missing` : 'One thing is missing'}: ${valise.slice(0, 6).map(i => i.text).join(', ')}${valise.length > 6 ? '…' : '.'}`] : [] },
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
      { titre: 'Dans ta valise', points: valise.length ? [`${valise.length > 1 ? `Il manque ${valise.length} choses` : 'Il manque une chose'} : ${valise.slice(0, 6).map(i => i.text).join(', ')}${valise.length > 6 ? '…' : '.'}`] : [] },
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
