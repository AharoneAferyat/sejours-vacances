import { nomsJours } from '../utils/importSejour'
import { cap, jourCourt } from '../utils/texte'

// « Telle date ou telle date ? » : les départs trouvés par l'IA, à confirmer d'un geste
export default function Departs({ sejour, possibles, value, onChange }) {
  if (!possibles.dates.length) return null
  return (
    <fieldset className="q9-jours q9-departs" id="q9-depart">
      <legend>{possibles.dates.length > 1 ? 'Quel départ ?' : "C'est bien ce départ ?"}</legend>
      <small>{possibles.ecrits ? "Dates écrites sur la page. Vérifie sur le site qu'il reste des places." : `La page ne donne pas les dates, mais le programme commence ${nomsJours(sejour)}. Vérifie sur le site que ce départ existe.`}</small>
      {possibles.dates.map(d => <button type="button" key={d} data-jour={d} aria-pressed={d === value} onClick={() => onChange(d)}>{cap(jourCourt(d))}</button>)}
    </fieldset>
  )
}
