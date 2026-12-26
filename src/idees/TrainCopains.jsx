import { useSyncExternalStore } from 'react'
import { Visage } from './Avatar'

// Combien de fenêtres par wagon : le train passe sur plusieurs voies quand l'écran est étroit
const LARGES = [['(min-width: 1000px)', 6], ['(min-width: 640px)', 4]].map(([q, n]) => [window.matchMedia(q), n])
const places = () => LARGES.find(([m]) => m.matches)?.[1] || 3
const ecoute = f => { LARGES.forEach(([m]) => m.addEventListener('change', f)); return () => LARGES.forEach(([m]) => m.removeEventListener('change', f)) }

const valiseDe = (trip, v) => {
  const l = (trip.voyageurData?.[v.id]?.valise || []).filter(i => !i.consumed)
  return !l.length ? 'Valise vide' : l.every(i => i.done) ? 'Valise prête' : 'Valise en cours'
}
const Valisette = ({ prete }) => <svg aria-hidden="true" viewBox="-2 -2 44 44"><path d="M12 6V0H28V6" fill="none" stroke={prete ? '#ff7450' : '#fff'} strokeWidth="3" /><rect width="40" height="34" y="6" rx="6" fill={prete ? '#ff7450' : 'none'} stroke={prete ? '#ff7450' : '#fff'} strokeWidth="3" strokeDasharray={prete ? undefined : '5 4'} />{prete && <path d="M12 23L18 29L29 17" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}</svg>

// Qui est à bord : une fenêtre par voyageur, éteinte tant que l'invitation attend
export default function TrainCopains({ trip, fini, onOuvrir }) {
  const n = useSyncExternalStore(ecoute, places), gens = trip.voyageurs || [], invites = (trip.invitedEmails || []).map(e => e.toLowerCase())
  const attend = v => !v.uid && !!v.email && invites.includes(v.email.toLowerCase())
  const tous = [...gens.map(v => ({ id: v.id, v, nom: v.name, la: !attend(v) })), ...invites.filter(e => !gens.some(v => v.email?.toLowerCase() === e)).map(e => ({ id: e, nom: e.split('@')[0], la: false }))]
  // La tête du train ferme toujours la marche à droite, sur la dernière voie
  const voies = []
  // et les fenêtres se partagent entre les wagons : 2 et 2 plutôt que 1 et 3
  const wagons = Math.ceil(tous.length / n)
  for (let i = 0, pris = 0; i < wagons; i++) { const t = Math.floor((tous.length + i) / wagons); voies.push(tous.slice(pris, pris += t)) }
  return (
    <div className="q9-copains">
      {voies.map((l, i) => (
        <ul key={i} className={i === voies.length - 1 ? 'tete' : undefined} style={{ '--n': Math.max(2, ...voies.map(x => x.length)) }}>
          {l.map(p => (
            <li key={p.id}><button onClick={onOuvrir} className={p.la ? 'la' : undefined}>
              <span className="q9-fenetre">{p.la ? <Visage v={p.v} buste /> : <b aria-hidden="true">?</b>}</span>
              <span className="q9-copain"><b>{p.nom}</b><small>{p.la ? !fini && <><Valisette prete={valiseDe(trip, p.v) === 'Valise prête'} />{valiseDe(trip, p.v)}</> : 'Pas encore à bord'}</small></span>
            </button></li>
          ))}
          {i === voies.length - 1 && <li className="q9-nez" aria-hidden="true"><svg viewBox="0 0 130 150" preserveAspectRatio="none"><path d="M0 0H8C70 0 104 84 126 128L130 150H0Z" fill="#fff" /><path d="M8 28H24C52 32 72 62 84 88H8Z" fill="#1f4668" /></svg></li>}
        </ul>
      ))}
    </div>
  )
}
