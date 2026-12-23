// À faire avant de partir : trip.taches = [{ id, texte, vid, pour, fait, faitPar }]
// `vid` : un voyageur, 'chacun' (tout le monde doit le faire) ou '' (personne encore). `pour` : date limite.
export const estFaite = (t, moi) => (t.vid === 'chacun' ? !!t.faitPar?.[moi] : !!t.fait)
export const pourMoi = (t, moi) => t.vid === moi || t.vid === 'chacun'
export const resteAFaire = (trip, moi) => (trip?.taches || []).filter(t => (pourMoi(t, moi) || !t.vid) && !estFaite(t, moi))
// Les pressées d'abord, celles sans date ensuite, les finies à la fin
export const rangeTaches = (l, moi) => [...l].sort((a, b) => estFaite(a, moi) - estFaite(b, moi) || (a.pour || '9999').localeCompare(b.pour || '9999'))
