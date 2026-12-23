import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { trace } from '../utils/codes'
import { avantHeure } from '../utils/resas'
import { cap, jourCourt } from '../utils/texte'

// Un code redessiné : noir sur blanc, avec la marge qu'il faut aux lecteurs
export function Code({ code }) {
  const d = useMemo(() => trace(code), [code]), m = Math.max(3, Math.round(code.l * .06)), etire = code.h * 3 < code.l && code.h < 4 ? code.l / 3 : code.h
  return <svg className="q9-code" role="img" aria-label="Code du billet" viewBox={`${-m} ${-m} ${code.l + 2 * m} ${etire + 2 * m}`} shapeRendering="crispEdges"><rect x={-m} y={-m} width="100%" height="100%" fill="#fff" /><path d={d} fill="#000" transform={etire === code.h ? undefined : `scale(1 ${etire / code.h})`} /></svg>
}

// Le billet en plein écran, à montrer au conducteur. L'écran reste allumé.
export default function MonBillet({ r, onClose }) {
  const [n, setN] = useState(0), codes = r.codes || []
  useEffect(() => {
    let verrou
    navigator.wakeLock?.request('screen').then(v => { verrou = v }).catch(() => {})
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', touche, true)
    return () => { verrou?.release().catch(() => {}); window.removeEventListener('keydown', touche, true) }
  }, [])
  const details = [['Place', r.place], ['Ligne', r.ligne], ['Sois là à', avantHeure(r)], ['Référence', r.ref]].filter(d => d[1])
  return createPortal(
    <div className="q9 q9-montre" role="dialog" aria-modal="true" aria-label={r.titre}>
      <div>
        <h2>{r.titre}</h2>
        <p>{[r.date && cap(jourCourt(r.date)), r.heure].filter(Boolean).join(', ')}{r.lieu && <><br />{r.lieu}</>}</p>
        {codes[n] && <Code code={codes[n]} />}
        {codes.length > 1 && <div className="q9-onglets petit" role="group" aria-label="Codes">{codes.map((_, i) => <button key={i} aria-pressed={i === n} onClick={() => setN(i)}>Code {i + 1}</button>)}</div>}
        {details.length > 0 && <dl>{details.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        <small>Mets l'écran au plus clair. Garde aussi ton billet d'origine, au cas où.</small>
        <button className="q9-btn q9-jaune" autoFocus onClick={onClose}>Fermer</button>
      </div>
    </div>, document.body)
}
