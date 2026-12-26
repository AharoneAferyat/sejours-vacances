import { genId } from '.'

const enMin = h => (h ? +h.slice(0, 2) * 60 + +h.slice(3) : null)
const enHeure = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

// « Cours de ski (2 séances) » ou « Deux séances de ski » : combien de moments, et le titre sans la parenthèse
const compte = titre => {
  const m = /\s*[(,:-]?\s*(?<![\p{L}\d])(\d|deux|trois|quatre|two|three|four)\s*(?:x\s*)?(séances?|sessions?|cours|sorties?|descentes?|visites?|leçons?|lessons?|classes|dives?|runs?|visits?|outings?)(?!\p{L})\s*\)?/iu.exec(titre)
  const n = m ? { deux: 2, trois: 3, quatre: 4 }[m[1].toLowerCase()] || +m[1] : 0
  if (n < 2 || n > 6) return null
  const reste = (titre.slice(0, m.index) + ' ' + titre.slice(m.index + m[0].length)).trim().replace(/^(de |d'|d’|du |en )/i, '')
  return { n, titre: (reste && reste[0].toUpperCase() + reste.slice(1)) || m[2].replace(/s$/, ''), mot: m[2].toLowerCase().replace(/s$/, '') === 'cour' ? 'cours' : m[2].toLowerCase().replace(/s$/, '') }
}
export const combien = titre => compte(titre || '')?.n || 2

// Coupe un moment en plusieurs. Les heures, la durée et la distance sont partagées ; le prix reste sur le premier.
// Marche pour une activité du séjour comme pour une activité lue par l'IA (`debut`, `titre`…).
export function separe(a, cles = { titre: 'title', debut: 'startTime', fin: 'endTime' }) {
  const c = compte(a[cles.titre] || ''), n = c?.n || 2
  const d = enMin(a[cles.debut]), f = enMin(a[cles.fin]), pas = d !== null && f !== null && f > d ? (f - d) / n : 0
  return Array.from({ length: n }, (_, i) => ({
    ...a, ...(i ? { [('price' in a) ? 'price' : 'prix']: 'price' in a ? '' : 0, ...('remplace' in a ? { remplace: null } : {}), done: false } : {}),
    [cles.titre]: c ? `${c.titre}, ${c.mot} ${i + 1}` : a[cles.titre],
    [cles.debut]: pas ? enHeure(Math.round(d + pas * i)) : i ? '' : a[cles.debut] || '',
    [cles.fin]: pas ? enHeure(Math.round(d + pas * (i + 1))) : '',
    durationMin: Math.round((a.durationMin || 0) / n), dureeMin: Math.round((a.dureeMin || 0) / n),
    distanceKm: Math.round((a.distanceKm || 0) / n * 10) / 10, dplus: Math.round((a.dplus || 0) / n),
    ...('id' in a && i ? { id: genId('act') } : {}),
  }))
}
