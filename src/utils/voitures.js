// Les voitures : trip.voitures = [{ id, vid (qui conduit), sens, date, heure, lieu, places, passagers: [{ vid, ou }] }]
export const SENS = [['aller', "À l'aller"], ['retour', 'Au retour'], ['autre', 'Pendant le séjour']]
export const nomSens = s => SENS.find(([id]) => id === s)?.[1] || SENS[2][1]
export const placesLibres = v => Math.max(0, (+v.places || 0) - (v.passagers || []).length)
export const aBord = v => [v.vid, ...(v.passagers || []).map(p => p.vid)]
export const rangeVoitures = l => [...(l || [])].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.heure || '99').localeCompare(b.heure || '99'))
// Ceux qui n'ont pas de place, pour un trajet où quelqu'un prend sa voiture
export function sansPlace(trip, sens) {
  const l = (trip.voitures || []).filter(v => v.sens === sens)
  return l.length ? (trip.voyageurs || []).filter(v => !l.some(c => aBord(c).includes(v.id))) : []
}
export const voituresDu = (trip, date, moi) => rangeVoitures((trip.voitures || []).filter(v => v.date === date && aBord(v).includes(moi))).map(v => {
  const nom = trip.voyageurs?.find(x => x.id === v.vid)?.name, ou = v.passagers?.find(p => p.vid === moi)?.ou
  return `${v.vid === moi ? 'Tu conduis' : `En voiture avec ${nom || 'un ami'}`}${v.heure ? `, départ à ${v.heure}` : ''}${ou ? `, on te prend à : ${ou}` : v.lieu ? `, depuis ${v.lieu}` : ''}`
})
