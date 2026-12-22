// Qui est là, et quand. Un voyageur sans `days` ni `destinationIds` est là tout le séjour.
//  - days : dates choisies une par une (AAAA-MM-JJ)
//  - destinationIds : étapes choisies (séjours à plusieurs étapes)

export const daysOf = trip => (trip?.destinations?.length ? trip.destinations.flatMap(d => d.days || []) : trip?.days || [])
export const tripDates = trip => [...new Set(daysOf(trip).map(d => d.date).filter(Boolean))].sort()

export function datesOf(voyageur, trip) {
  const all = tripDates(trip)
  if (voyageur.days) return all.filter(d => voyageur.days.includes(d))
  if (voyageur.destinationIds && trip.destinations?.length) {
    const his = tripDates({ destinations: trip.destinations.filter(d => voyageur.destinationIds.includes(d.id)) })
    return all.filter(d => his.includes(d))
  }
  return all
}

// Sans date, une dépense ou une activité concerne tout le monde
export const isThere = (voyageur, date, trip) => !date || !tripDates(trip).includes(date) || datesOf(voyageur, trip).includes(date)
export const isPartial = (voyageur, trip) => datesOf(voyageur, trip).length < tripDates(trip).length

// Pour partager un logement : une nuit par jour de présence, sauf celui du départ
export const nights = (voyageur, trip) => Math.max(1, datesOf(voyageur, trip).length - 1)

// L'organisateur peut changer si le premier supprime son compte
export const isOrganizer = (voyageur, trip) => (trip.ownerUid && voyageur.uid ? voyageur.uid === trip.ownerUid : !trip.voyageurs?.some(v => v.uid && v.uid === trip.ownerUid) && voyageur === trip.voyageurs?.[0])

const short = date => new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })
export const dayLabel = short
export function presenceText(dates) {
  if (!dates.length) return ''
  const follow = dates.every((d, i) => !i || Math.round((new Date(d + 'T12:00:00') - new Date(dates[i - 1] + 'T12:00:00')) / 86400000) === 1)
  return follow && dates.length > 2 ? `du ${short(dates[0])} au ${short(dates.at(-1))}` : dates.map(short).join(', ')
}
