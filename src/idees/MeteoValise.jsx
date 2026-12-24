import { usePrevisions } from '../hooks/usePrevisions'
import { genId, getTodayStr } from '../utils'
import { annulable } from '../utils/dire'
import { jourMois } from '../utils/texte'
import { conseille, dansCombien, JOURS_AVANT, lieuxDe, premierConseil } from '../utils/meteoValise'

export function useMeteo(trip, vid) {
  const today = getTodayStr(), lieux = lieuxDe(trip, vid, today), avant = dansCombien(lieux, today), jours = usePrevisions(lieux, avant !== null && avant <= JOURS_AVANT)
  const mien = trip.voyageurData?.[vid] || {}
  // Ce que j'apporte pour le groupe compte aussi
  const noms = [...(mien.valise || []), ...(mien.sac || []), ...(trip.partage || []).filter(o => o.vid)].map(o => o.text)
  return { avant, lieux, conseil: jours ? conseille(jours, noms, mien.meteoNon, lieux.map(l => l.a).sort().at(-1), today) : null }
}

// En haut de la valise : le temps prévu, et ce qui manque pour y faire face
export default function MeteoValise({ trip, vid, onChange }) {
  const { avant, lieux, conseil } = useMeteo(trip, vid)
  if (avant > JOURS_AVANT) return <p className="q9-meteo-bientot">À partir du {jourMois(premierConseil(lieux))}, la météo prévue dira ici ce qu'il manque dans ta valise.</p>
  if (!conseil) return null
  const { phrase, manque, reserve } = conseil
  const ajoute = l => onChange(v => ({ ...v, valise: [...(v.valise || []), ...l.map(a => ({ id: genId('vi'), text: a.text, done: false, qty: 1, category: a.categorie || 'vetements' }))] }))
  return (
    <div className="q9-meteo-valise">
      <h3>{phrase}</h3>
      <p>{manque.length ? 'Il te manque peut-être :' : 'Ta valise est prête pour ce temps-là.'}{reserve && <small>{reserve}</small>}</p>
      {manque.length > 0 && <>
        <div className="q9-idees">{manque.map(a => <button key={a.id} onClick={() => ajoute([a])}>+ {a.text}</button>)}</div>
        <div className="q9-actions">
          {manque.length > 1 && <button className="q9-btn q9-jaune" onClick={() => annulable('Affaires ajoutées', () => ajoute(manque))}>Tout ajouter</button>}
          <button className="q9-lien" onClick={() => annulable('C\'est noté', () => onChange(v => ({ ...v, meteoNon: [...new Set([...(v.meteoNon || []), ...manque.map(a => a.id)])] })))}>Pas besoin</button>
        </div>
      </>}
    </div>
  )
}

// Sur la page Séjour : une seule phrase, et seulement s'il manque quelque chose
export function MeteoEnBref({ trip, vid }) {
  const { conseil } = useMeteo(trip, vid)
  if (!conseil?.manque.length) return null
  const l = conseil.manque.map(a => a.text.toLowerCase())
  return <p><b>{conseil.phrase}</b> Pense à : {l.slice(0, 3).join(', ')}{l.length > 3 ? `, et ${l.length - 3} autre${l.length > 4 ? 's' : ''} chose${l.length > 4 ? 's' : ''}` : ''}.</p>
}
