// Billets et réservations : trip.resas = [{ id, type, titre, ref, date, heure, lieu, lien, note, vid, place, ligne, avance, codes }].
// `vid` vide = pour le groupe. `prive` = dans ma partie privée. `codes` = QR codes redessinés (utils/codes.js). `avance` = minutes avant l'heure.
export const TYPES_RESA = [['transport', 'Transport'], ['logement', 'Logement'], ['activite', 'Activité'], ['autre', 'Autre']]
export const rangeResas = l => [...l].sort((a, b) => ((a.date || '9999') + (a.heure || '99')).localeCompare((b.date || '9999') + (b.heure || '99')))
export const resasDu = (trip, date, moi) => rangeResas((trip.resas || []).filter(r => r.date === date && (!r.vid || !moi || r.vid === moi)))
// L'heure à laquelle se présenter, si le billet le dit
export const avantHeure = r => {
  const n = parseInt(r.avance, 10)
  if (!r.heure || !n) return ''
  const [h, m] = r.heure.split(':').map(Number), t = (h * 60 + m - n + 1440) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}
