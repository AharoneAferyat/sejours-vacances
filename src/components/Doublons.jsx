import { annulable } from '../utils/dire'
import { paires, reunitAffaires } from '../utils/doublons'

const OU = { valise: 'dans la valise', sac: 'dans le sac' }

// Des affaires écrites deux fois dans la valise ou le sac : on n'en garde qu'une, ou on dit que ce sont deux choses
export default function Doublons({ affaires, ou, onChange }) {
  const l = paires(affaires).filter(p => p.b.liste === ou)
  if (!l.length) return null
  const reunir = choix => annulable(choix.length > 1 ? 'Doublons réunis' : `« ${choix[0].a.item.text} » : un seul gardé`, () => onChange(v => reunitAffaires(v, choix)))
  const garder = ({ a, b }) => onChange(v => ({ ...v, [b.liste]: (v[b.liste] || []).map(i => (i.id === b.item.id ? { ...i, distinct: [...(i.distinct || []), a.item.id] } : i)) }))
  return (
    <div className="q9-doublons">
      <b>{l.length > 1 ? `${l.length} affaires semblent notées deux fois` : 'Une affaire semble notée deux fois'}</b>
      <ul>{l.map(p => (
        <li key={p.a.item.id + p.b.item.id}>
          <span>{p.a.item.text}{p.a.liste !== ou && <small> ({OU[p.a.liste]})</small>}<br />{p.b.item.text}</span>
          <span><button className="q9-lien" onClick={() => reunir([p])} aria-label={`N'en garder qu'un : ${p.a.item.text}`}>N'en garder qu'un</button><button className="q9-lien" onClick={() => garder(p)} aria-label={`Garder les deux : ${p.a.item.text} et ${p.b.item.text}`}>Garder les deux</button></span>
        </li>))}</ul>
      {l.length > 1 && <button className="q9-btn q9-jaune" onClick={() => reunir(l)}>Tout réunir</button>}
    </div>
  )
}
