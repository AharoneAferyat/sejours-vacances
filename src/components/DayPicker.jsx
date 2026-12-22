import { tripDates, daysOf, dayLabel } from '../utils/presence'

// Choisir les jours de présence. `value` vaut null pour tout le séjour.
export default function DayPicker({ trip, value, onChange, label }) {
  const all = tripDates(trip)
  if (all.length < 2) return null
  const on = value || all
  const toggle = date => {
    const next = all.filter(d => (d === date ? !on.includes(d) : on.includes(d)))
    if (next.length) onChange(next.length === all.length ? null : next)
  }
  // Une étape d'un seul geste : « seulement pour le ski »
  const etapes = trip.destinations?.length > 1 ? trip.destinations.map(d => ({ nom: d.name, dates: tripDates({ days: daysOf({ days: d.days }) }) })).filter(e => e.dates.length) : []
  const pareil = l => !!value && l.length === value.length && l.every(d => value.includes(d))
  return (
    <fieldset className="q9-jours">
      <legend>{label}</legend>
      <button type="button" aria-pressed={!value} onClick={() => onChange(null)}>Tout le séjour</button>
      {etapes.map(e => <button type="button" key={e.nom} aria-pressed={pareil(e.dates)} onClick={() => onChange(e.dates)}>{e.nom} seulement</button>)}
      {all.map(d => <button type="button" key={d} aria-pressed={!!value && on.includes(d)} onClick={() => (value ? toggle(d) : onChange([d]))}>{dayLabel(d)}</button>)}
    </fieldset>
  )
}
