import { useEffect, useMemo, useRef, useState } from 'react'
import { avertir, brancheRetour } from '../utils/dire'
import { fixTrip } from '../hooks/useStore'
import { exemple, PHASES, sejourExemple } from '../utils/exemple'
import { passe } from '../utils/passage'
import { getTodayStr } from '../utils'

const UID = 'exemple'
const MOI = { uid: UID, email: '', name: 'Léa', emailVerified: true }
const non = () => avertir("C'est un exemple. Crée ton compte pour préparer ton propre séjour.")

// Le même objet que `useStore`, mais gardé en mémoire : on peut tout essayer, rien ne part de l'appareil
function useStoreExemple(phase) {
  const [trip, setTrip] = useState(() => fixTrip(sejourExemple(phase, UID)))
  const ici = useRef(trip)
  const pose = t => { ici.current = t; setTrip(t) }
  useEffect(() => brancheRetour(action => { const avant = ici.current; action(); return avant === ici.current ? null : () => pose(avant) }), [])
  return useMemo(() => ({
    exemple: true, trips: [trip], activeTrip: trip, activeTripId: trip.id, archives: {}, uid: UID, user: MOI, userEmail: '', userDisplayName: MOI.name,
    authLoading: false, dataLoaded: true, loadError: false, syncing: false, saveError: false, invitations: [], isAdmin: false,
    tripVoyageurs: trip.voyageurs, activeVoyageurId: trip.activeVoyageurId,
    updateTrip: (id, changes) => { const t = ici.current; pose(fixTrip({ ...t, ...(typeof changes === 'function' ? changes(t) : changes) })) },
    setActiveVoyageur: (id, vid) => pose({ ...ici.current, activeVoyageurId: vid }), setActiveTrip: () => {},
    addTrip: non, deleteTrip: non, inviteToTrip: async () => { non(); return false },
  }), [trip])
}

function Sejour({ Appli, phase, onQuitter, onCreer }) {
  const store = useStoreExemple(phase)
  return <Appli store={{ ...store, signOut: onQuitter, creer: onCreer }} />
}

// `cadre` : montré dans le petit téléphone de la page d'accueil
export default function Exemple({ Appli, cadre, onQuitter, onCreer }) {
  const [phase, setPhase] = useState('pendant')
  exemple.actif = true
  useEffect(() => {
    exemple.actif = true
    return () => {
      exemple.actif = false
      try { Object.keys(localStorage).filter(k => k.includes('exemple-')).forEach(k => localStorage.removeItem(k)) } catch { /* pas de mémoire */ }
    }
  }, [])
  // Dans le petit téléphone, le train roule tout seul d'écran en écran, jusqu'à ce qu'on y touche
  useEffect(() => {
    if (!cadre || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let vu = false
    const oeil = new IntersectionObserver(l => { vu = l.at(-1).isIntersecting })
    oeil.observe(document.getElementById('root'))
    const id = setInterval(() => {
      const arrets = [...document.querySelectorAll('.q9-voie [data-tab]')], ici = arrets.findIndex(b => b.ariaCurrent === 'page')
      if (vu && !document.hidden && arrets.length) arrets[(ici + 1) % arrets.length].click()
    }, 3600)
    const stop = () => { clearInterval(id); oeil.disconnect() }
    window.addEventListener('pointerdown', stop, { once: true }); window.addEventListener('wheel', stop, { once: true })
    return () => { stop(); window.removeEventListener('pointerdown', stop); window.removeEventListener('wheel', stop) }
  }, [cadre])
  const va = p => p !== phase && passe(() => { setPhase(p); window.scrollTo(0, 0) }, PHASES.findIndex(x => x[0] === p) < PHASES.findIndex(x => x[0] === phase) ? 'retour' : 'avant')
  return (
    <>
      <div className={`q9 q9-exemple${cadre ? ' cadre' : ''}`} role="region" aria-label="Séjour exemple">
        {!cadre && <b>Exemple</b>}
        <div role="group" aria-label="À quel moment du séjour">{PHASES.map(([id, nom]) => <button key={id} aria-pressed={phase === id} onClick={() => va(id)}>{nom}</button>)}</div>
        {!cadre && <span><button className="q9-lien" onClick={onQuitter}>Quitter</button><button className="q9-btn q9-jaune" onClick={onCreer}>Créer le mien</button></span>}
      </div>
      <Sejour key={phase + getTodayStr()} Appli={Appli} phase={phase} onQuitter={onQuitter} onCreer={onCreer} />
    </>
  )
}
