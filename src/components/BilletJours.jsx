import { useEffect, useRef, useState } from 'react'
import { jourSemaine } from '../utils/texte'
import { getTodayStr } from '../utils'
import { estPoinconne } from '../utils/billet'

// La pince du contrôleur, vue de face : deux branches rouges et leurs mâchoires
const Pince = () => (
  <svg className="q9-pince" aria-hidden="true" viewBox="0 0 58 104">
    <g><path d="M29 40C20 52 12 66 13 96a5 5 0 0 0 10 0C23 72 27 58 36 46Z" fill="#d13f1f" stroke="#1d1838" strokeWidth="2.5" /><path d="M36 47 41 20Q42 10 33 6L29 12Q33 16 32 22L25 38Z" fill="#e9e6f2" stroke="#1d1838" strokeWidth="2.5" strokeLinejoin="round" /></g>
    <g><path d="M29 40C38 52 46 66 45 96a5 5 0 0 1-10 0C35 72 31 58 22 46Z" fill="#d13f1f" stroke="#1d1838" strokeWidth="2.5" /><path d="M22 47 17 20Q16 10 25 6L29 12Q25 16 26 22L33 38Z" fill="#e9e6f2" stroke="#1d1838" strokeWidth="2.5" strokeLinejoin="round" /></g>
    <circle cx="29" cy="42" r="5" fill="#ffc552" stroke="#1d1838" strokeWidth="2.5" />
  </svg>
)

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
  // L'animation attend que la bande soit à l'écran : sur téléphone, elle est sous le titre
  const bande = useRef(null), [vue, setVue] = useState(false)
  useEffect(() => {
    if (!bande.current) return
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVue(true); o.disconnect() } }, { threshold: .9 })
    o.observe(bande.current)
    return () => o.disconnect()
  }, [])
  useEffect(() => { if (vue) try { localStorage.setItem(cle, JSON.stringify(faits)) } catch {} }, [vue, cle, faits.join()])
  const neufs = vue ? faits.filter(id => !vus.current.has(id)) : []

  if (!days.length || days.length > 21) return null
  return (
    <ol ref={bande} className="q9-poincons" aria-label="Journées du séjour">
      {days.map((d, i) => {
        const fait = faits.includes(d.id), jour = jourSemaine(d.date)
        const contenu = <><small aria-hidden="true">{jour.slice(0, days.length > 10 ? 1 : 3)}</small><span className="q9-cache">{jour} {Number(d.date.slice(8))}, {fait ? 'terminé' : d.date === today ? 'en cours, appuie pour poinçonner' : 'à venir'}</span></>
        return (
          <li key={d.id} className={[fait && 'troue', neufs.includes(d.id) && 'neuf', d.date === today && 'ici'].filter(Boolean).join(' ')} style={{ '--n': Math.max(0, neufs.indexOf(d.id)) }}>
            {d.date === today && onPoinconner ? <button aria-pressed={fait} onClick={() => { vus.current.delete(d.id); onPoinconner(d) }}>{contenu}</button> : <div>{contenu}</div>}
            {fait && <i aria-hidden="true" />}
            {neufs.length < 4 && neufs.includes(d.id) && <Pince />}
          </li>
        )
      })}
    </ol>
  )
}
