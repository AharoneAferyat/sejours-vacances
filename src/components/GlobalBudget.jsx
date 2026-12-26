import { monCout } from '../utils/prive'
import { euros, periode } from '../utils/texte'


export default function GlobalBudget({ trips, uid, onOpen }) {
  const lignes = trips.map(trip => ({
    trip,
    total: monCout(trip, trip.voyageurs?.find(v => v.uid && v.uid === uid)?.id).total,
    budget: +(trip.monBudget ?? trip.budget) || 0,
  })).sort((a, b) => (b.trip.startDate || '').localeCompare(a.trip.startDate || ''))
  const somme = k => lignes.reduce((s, l) => s + l[k], 0), prevu = somme('budget')

  if (!lignes.length) return <p className="q9-vide-liste">Pas encore de séjour. Tes dépenses de chaque séjour s'additionneront ici.</p>
  return <>
    <dl className="q9-chiffres">
      <div><dd>{euros(somme('total'))}</dd><dt>Ce que tu dépenses</dt></div>
      <div><dd>{prevu > 0 ? euros(prevu) : 'Aucun'}</dd><dt>Ton budget prévu</dt></div>
    </dl>
    <ul className="q9-budgets">
      {lignes.map(({ trip, total, budget }) => (
        <li key={trip.id}>
          <button onClick={() => onOpen(trip.id)} aria-label={`${trip.name} : voir le budget`}>
            <span><b>{trip.name}</b>{trip.startDate && <small>{periode(trip.startDate, trip.endDate)}</small>}</span>
            <strong>{euros(total)}</strong>
            {budget > 0 && <>
              <span className="q9-jauge"><i style={{ width: Math.min(100, (total / budget) * 100) + '%' }} /></span>
              <small className="reste">{total > budget ? `${euros(total - budget)} de plus que prévu` : `Il te reste ${euros(budget - total)} sur ${euros(budget)}`}</small>
            </>}
          </button>
        </li>
      ))}
    </ul>
  </>
}
