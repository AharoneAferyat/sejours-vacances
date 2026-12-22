import { datesOf, dayLabel, tripDates } from './presence'

// Un rendez-vous par jour d'arrivée : trip.rdv = { 'AAAA-MM-JJ': { heure, lieu } }.
// Tous ceux qui arrivent ce jour-là le voient, même avant d'avoir accepté l'invitation.
export const rdvDu = (trip, date) => { const r = trip?.rdv?.[date]; return r && (r.heure || r.lieu) ? r : null }
export const texteRdv = r => [r.heure, r.lieu].filter(Boolean).join(', ')

// Les jours où quelqu'un arrive, et qui
export function arrivees(trip, ...enPlus) {
  const l = new Map(), ajoute = (d, nom) => d && l.set(d, [...(l.get(d) || []), nom].filter(Boolean))
  const tous = tripDates(trip)
  for (const v of trip.voyageurs || []) ajoute(datesOf(v, trip)[0], v.name)
  for (const m of trip.invitedEmails || []) ajoute((trip.invitedDays || []).find(i => i.email === m)?.days?.find(d => tous.includes(d)) || tous[0], m.split('@')[0])
  enPlus.forEach(d => ajoute(d))
  return [...l].sort((a, b) => a[0].localeCompare(b[0]))
}

// Pour les messages à partager
export const lesRdv = trip => tripDates(trip).filter(d => rdvDu(trip, d)).map(d => ({ date: d, texte: `${dayLabel(d)} : ${texteRdv(rdvDu(trip, d))}` }))
