import { getTodayStr } from '../utils'

const MOIS = 30 * 86400000

// L'activité du site en un coup d'œil, pour l'admin
export default function Chiffres({ users, trips }) {
  const auj = getTodayStr(), t0 = Date.now()
  const enCours = trips.filter(t => t.startDate <= auj && t.endDate >= auj).length, aVenir = trips.filter(t => t.startDate > auj).length
  const l = [
    [users.filter(u => u.lastLoginAt > t0 - MOIS).length, 'venus ces 30 jours'], [users.filter(u => u.joinedAt > t0 - MOIS).length, 'nouveaux ces 30 jours'],
    [enCours, enCours > 1 ? 'séjours en cours' : 'séjour en cours'], [aVenir, `séjour${aVenir > 1 ? 's' : ''} à venir`],
  ]
  return <dl className="q9-chiffres">{l.map(([n, t]) => <div key={t}><dd>{n}</dd><dt>{t}</dt></div>)}</dl>
}
