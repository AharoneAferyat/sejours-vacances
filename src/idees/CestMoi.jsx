import { useState } from 'react'
import { reunit } from '../utils/voyageurs'
import { avertir } from '../utils/dire'

const RECENT = 14 * 86400000
const cle = id => `q9_moi_${id}`
const repondu = id => { try { return !!localStorage.getItem(cle(id)) } catch { return true } }

// Je viens d'arriver par un lien, et mon prénom était déjà dans la liste, ajouté à la main : suis-je cette personne ?
export default function CestMoi({ trip, moi, uid, onChange }) {
  const [fini, setFini] = useState(() => repondu(trip.id))
  const v = trip.voyageurs?.find(x => x.id === moi && x.uid === uid), arrivee = +String(moi).match(/^v_(\d+)/)?.[1] || 0
  const libres = (trip.voyageurs || []).filter(x => !x.uid)
  if (fini || !v || trip.ownerUid === uid || trip.closed || !libres.length || Date.now() - arrivee > RECENT) return null
  const range = () => { setFini(true); try { localStorage.setItem(cle(trip.id), '1') } catch { /* pas de mémoire : la question reviendra */ } }
  return (
    <section className="q9-bleu"><div className="q9-in">
      <h2>Tu étais déjà dans la liste ?</h2>
      <p>On t'a peut-être ajouté avant ton arrivée. Touche ton prénom pour retrouver ta part des dépenses, tes jours et ta valise.</p>
      <div className="q9-actions">
        {libres.map(l => <button key={l.id} className="q9-btn q9-jaune" onClick={() => { range(); onChange(t => reunit(t, moi, l.id)); avertir(`C'est fait, tu es ${l.name}.`) }}>{l.name}, c'est moi</button>)}
        <button className="q9-btn" onClick={range}>Non, pas moi</button>
      </div>
    </div></section>
  )
}
