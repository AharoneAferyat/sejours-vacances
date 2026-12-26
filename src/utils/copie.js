import { genId, formatDate } from './index'
import { ecart } from './texte'
import { ajouteJours, rangeEtapes } from './importSejour'

// Repartir d'un ancien séjour : même programme, mêmes listes, à une autre date.
// Ce qui appartient au passé ne suit pas : dépenses, réservations, votes, notes, cases cochées.
export function copieSejour(trip, { nom, debut, monVid }) {
  const depart = (trip.destinations?.length ? rangeEtapes(trip.destinations).startDate : trip.startDate)
  const n = ecart(depart, debut), decale = d => (d ? ajouteJours(d, n) : '')
  const jours = l => (l || []).map(d => ({
    id: genId('day'), date: decale(d.date), label: formatDate(decale(d.date)), type: d.type || 'rando', validated: false,
    activities: (d.activities || []).filter(a => !a.skipped).map(a => ({ ...a, id: genId('act'), done: false, skipped: false, notes: [] })),
  }))
  const vide = l => (l || []).map(i => ({ ...i, id: genId('obj'), done: false }))
  const mien = trip.voyageurData?.[monVid] || {}
  return {
    sejour: {
      id: genId('trip'), name: nom.trim() || trip.name, subtitle: trip.subtitle || '', destination: trip.destination || '', accommodation: trip.accommodation || '', accommodationPhone: trip.accommodationPhone || '',
      startDate: debut, endDate: trip.destinations?.length ? decale(rangeEtapes(trip.destinations).endDate) : decale(trip.endDate), color: trip.color, lat: trip.lat ?? null, lon: trip.lon ?? null, headerPhoto: trip.headerPhoto || null,
      ...(trip.decor && { decor: trip.decor }), ...(trip.budget && { budget: trip.budget }),
      days: jours(trip.days), infoBlocks: (trip.infoBlocks || []).filter(b => !b.prive).map(b => ({ ...b, id: genId('info') })),
      ...(trip.destinations?.length && { destinations: trip.destinations.map(d => ({ ...d, id: genId('dest'), startDate: decale(d.startDate), endDate: decale(d.endDate), days: jours(d.days) })) }),
      taches: (trip.taches || []).map(t => ({ id: genId('tache'), texte: t.texte, vid: t.vid === 'chacun' ? 'chacun' : '', pour: decale(t.pour), fait: false })),
      ...(trip.prevu && { prevu: trip.prevu }), ...(trip.corvees?.liste?.length && { corvees: { liste: trip.corvees.liste, tours: [] } }),
      partage: (trip.partage || []).map(o => ({ id: genId('grp'), text: o.text, vid: '' })),
    },
    bagages: { valise: vide(mien.valise), sac: vide(mien.sac) },
  }
}
