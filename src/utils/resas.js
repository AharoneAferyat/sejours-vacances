// Billets et réservations : trip.resas = [{ id, type, titre, ref, date, heure, lieu, lien, note, vid }]. `vid` vide = pour le groupe.
export const TYPES_RESA = [['transport', 'Transport'], ['logement', 'Logement'], ['activite', 'Activité'], ['autre', 'Autre']]
export const rangeResas = l => [...l].sort((a, b) => ((a.date || '9999') + (a.heure || '99')).localeCompare((b.date || '9999') + (b.heure || '99')))
export const resasDu = (trip, date, moi) => rangeResas((trip.resas || []).filter(r => r.date === date && (!r.vid || !moi || r.vid === moi)))
