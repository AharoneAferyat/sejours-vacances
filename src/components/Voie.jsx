import { useRef, useState } from 'react'
import { Train } from './Paysage'

// Le menu du séjour : une ligne de train, un arrêt par écran
export const GARES = [
  { id: 'dashboard', nom: 'Séjour' },
  { id: 'planning', nom: 'Planning' },
  { id: 'budget', nom: 'Budget' },
  { id: 'bagages', nom: 'Bagages' },
  { id: 'infos', nom: 'Infos' },
]

export const gareDe = tab => GARES.findIndex(g => g.id === (tab === 'ai' ? 'planning' : tab))

// Où est le train, et dans quel sens il roule. Hors de la ligne (compte, aide…), il attend au dernier arrêt.
// `tire` : position pendant qu'on le fait glisser (entre deux arrêts), sinon null.
export function useTrain(tab, setTab) {
  const [train, setTrain] = useState({ tab, gare: Math.max(0, gareDe(tab)), retour: false })
  const [tire, setTire] = useState(null)
  const prise = useRef(null)
  if (tab !== train.tab) {
    const gare = gareDe(tab)
    setTrain(gare < 0 ? { ...train, tab } : { tab, gare, retour: gare === train.gare ? train.retour : gare < train.gare })
  }

  // Attraper le train : il suit le doigt ou la souris, puis s'arrête à la gare la plus proche
  const poignee = {
    onPointerDown: e => {
      if (e.button) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      prise.current = { x: e.clientX, gare: train.gare, pas: e.currentTarget.closest('.q9-roule').offsetWidth / GARES.length, dernier: e.clientX }
    },
    onPointerMove: e => {
      const p = prise.current
      if (!p || (tire === null && Math.abs(e.clientX - p.x) < 4)) return
      const bouge = e.clientX - p.dernier
      if (Math.abs(bouge) > 3) { p.dernier = e.clientX; setTrain(t => (t.retour === bouge < 0 ? t : { ...t, retour: bouge < 0 })) }
      setTire(Math.min(GARES.length - 1, Math.max(0, p.gare + (e.clientX - p.x) / p.pas)))
    },
    onPointerUp: e => {
      if (!prise.current) return
      const gare = Math.round(tire ?? train.gare)
      if (tire !== null) { try { localStorage.setItem('q9_train', '1') } catch {} }
      // Simple appui sur le train : il couvre un bouton du menu (le sien, ou un autre s'il est en route), donc on suit ce bouton
      const bouton = tire === null && document.elementsFromPoint(e.clientX, e.clientY).find(x => x.dataset?.tab)
      if (bouton) setTab(bouton.dataset.tab)
      else if (tire === null || gare !== train.gare) setTab(GARES[gare].id)
      prise.current = null; setTire(null)
    },
    onPointerCancel: () => { prise.current = null; setTire(null) },
  }
  return { gare: tire ?? train.gare, retour: train.retour, tire: tire !== null, poignee }
}

const jamaisTire = () => { try { return !localStorage.getItem('q9_train') } catch { return false } }

// Le grand train, posé sur le pont du paysage
export function TrainDuPont({ c, train, actif }) {
  return (
    <div className="q9-pont" aria-hidden="true">
      <div className={`q9-roule${train.tire ? ' tire' : ''}`} style={{ '--gare': train.gare }}>
        <div className="q9-prise" {...(actif ? train.poignee : { style: { cursor: 'default' } })}>
          {actif && jamaisTire() && !train.tire && <span className="q9-bulle">Fais-moi rouler !</span>}
          <svg className={train.retour ? 'retour' : ''} viewBox="452 262 382 48"><Train c={c} /></svg>
        </div>
      </div>
    </div>
  )
}

export default function Voie({ tab, setTab, train, couleur }) {
  const proche = train.tire ? GARES[Math.round(train.gare)].id : null // l'arrêt où le train va s'arrêter
  return (
    <nav className="q9-voie" aria-label="Menu du séjour" style={{ '--rail': couleur }}>
      <ol>
        {GARES.map(g => (
          <li key={g.id}><button data-tab={g.id} className={proche === g.id ? 'proche' : undefined} aria-current={tab === g.id ? 'page' : undefined} onClick={() => setTab(g.id)}>{g.nom}</button></li>
        ))}
        <li className={`q9-roule${train.tire ? ' tire' : ''}`} style={{ '--gare': train.gare }} aria-hidden="true">
          <div className="q9-prise" {...train.poignee}>
            {jamaisTire() && !train.tire && <span className="q9-bulle">Fais-moi rouler !</span>}
            <svg className={train.retour ? 'retour' : ''} viewBox="0 0 52 22">
              <path d="M2 20V5Q2 2 5 2H34C43 2 48 10 50 20Z" fill="#ffc552" stroke={couleur} strokeWidth="2" />
              <path d="M7 7H14V12H7ZM18 7H25V12H18ZM29 7H35C38 7 41 9 42 12H29Z" fill={couleur} />
            </svg>
          </div>
        </li>
      </ol>
    </nav>
  )
}
