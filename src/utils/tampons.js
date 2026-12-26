// Les tampons du carnet : un par séjour terminé, un par exploit. Tout est recalculé d'après les séjours, rien n'est enregistré.
import { datesOf, daysOf } from './presence'

const EXPLOITS = [
  { id: 'premier', nom: 'Premier séjour', dessin: 'train', but: 1, de: x => x.sejours },
  { id: 'km', nom: '100 km parcourus', court: '100 km', dessin: 'pas', but: 100, de: x => x.km, unite: 'km' },
  { id: 'jours', nom: '30 jours ailleurs', court: '30 jours', dessin: 'soleil', but: 30, de: x => x.jours },
  { id: 'amis', nom: 'Dix compagnons', court: '10 amis', dessin: 'coeur', but: 10, de: x => x.amis.size },
  { id: 'dix', nom: 'Dix séjours', court: '10 séjours', dessin: 'billet', but: 10, de: x => x.sejours },
  { id: 'pays', nom: 'Cinq pays', court: '5 pays', dessin: 'globe', but: 5, de: x => x.pays },
]

// `finis` : du plus ancien au plus récent. `pays` : le nombre de pays, compté par la carte.
export function exploits(finis, uid, pays = 0) {
  const x = { sejours: 0, km: 0, jours: 0, amis: new Set(), pays }, eus = {}
  for (const t of finis) {
    const moi = t.voyageurs?.find(v => v.uid === uid), dates = moi ? datesOf(moi, t) : null
    x.sejours++; x.jours += dates ? dates.length : daysOf(t).length
    x.km += daysOf(t).filter(d => !dates || dates.includes(d.date)).flatMap(d => d.activities || []).filter(a => !a.skipped && (!a.pour || a.pour === moi?.id)).reduce((s, a) => s + (parseFloat(a.distanceKm) || 0), 0)
    ;(t.voyageurs || []).filter(v => v !== moi && v.uid !== uid).forEach(v => x.amis.add(v.uid || v.name.trim().toLowerCase()))
    // Les pays viennent de la carte, sans la date où chacun a été atteint
    EXPLOITS.forEach(e => { if (!eus[e.id] && e.id !== 'pays' && e.de(x) >= e.but) eus[e.id] = t.endDate })
  }
  return EXPLOITS.map(e => ({ ...e, eu: e.de(x) >= e.but, date: eus[e.id] || '', reste: Math.ceil(e.but - e.de(x)) }))
}
