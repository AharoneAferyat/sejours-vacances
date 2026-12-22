import { useEffect, useRef } from 'react'
import { jourSemaine } from '../utils/texte'
import { getTodayStr } from '../utils'
import { estPoinconne } from '../utils/billet'

// La bande des jours au bas du billet : un trou de poinçon par journée terminée.
// Les jours passés se poinçonnent tout seuls ; celui du jour se poinçonne d'un appui.
export default function BilletJours({ trip, onPoinconner }) {
  const today = getTodayStr()
  const days = (trip.days || []).filter(d => d.date)
  const cle = `q9_poincons_${trip.id}`
  const faits = days.filter(d => estPoinconne(d, today)).map(d => d.id)
  // Les trous déjà vus ne refont pas l'animation à chaque visite
  const vus = useRef(null)
  if (!vus.current) { try { vus.current = new Set(JSON.parse(localStorage.getItem(cle)) || []) } catch { vus.current = new Set() } }
  useEffect(() => { try { localStorage.setItem(cle, JSON.stringify(faits)) } catch {} }, [cle, faits.join()])

  if (!days.length || days.length > 21) return null
  return (
    <ol className="q9-poincons" aria-label="Journées du séjour">
      {days.map((d, i) => {
        const fait = faits.includes(d.id), jour = jourSemaine(d.date)
        const contenu = <><small aria-hidden="true">{jour.slice(0, days.length > 10 ? 1 : 3)}</small><span className="q9-cache">{jour} {Number(d.date.slice(8))}, {fait ? 'terminé' : d.date === today ? 'en cours, appuie pour poinçonner' : 'à venir'}</span></>
        return (
          <li key={d.id} className={[fait && 'troue', fait && !vus.current.has(d.id) && 'neuf', d.date === today && 'ici'].filter(Boolean).join(' ')} style={{ '--n': i }}>
            {d.date === today && onPoinconner ? <button aria-pressed={fait} onClick={() => { vus.current.delete(d.id); onPoinconner(d) }}>{contenu}</button> : <div>{contenu}</div>}
            {fait && <i aria-hidden="true" />}
          </li>
        )
      })}
    </ol>
  )
}
