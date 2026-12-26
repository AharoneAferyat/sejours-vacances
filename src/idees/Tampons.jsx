import { useId, useState } from 'react'
import { decorDe } from '../utils/decor'
import { exploits } from '../utils/tampons'

const ENCRES = ['#c93a1b', '#1f5f94', '#6b48b5', '#25764d'], PENCHE = [-8, 6, -5, 9, -3, 7]
const chiffre = t => [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)
const T = "'Big Shoulders Display', Impact, sans-serif"
// Un dessin par décor et par exploit, dans une case de 70 sur 56 autour du centre
const DESSINS = {
  montagne: <path d="M-34 26L-10 -12L2 4L14 -8L36 26Z" />,
  falaise: <path d="M-32 26V-6L-24 -20H-8L-4 4H8L12 -14H28L34 26Z" />,
  mer: <path d="M-30 18Q0 30 30 18L22 4H-22ZM-2 0V-30L22 -2Z" />,
  ville: <path d="M-32 26V-4H-18V26ZM-14 26V-24H2V26ZM6 26V-10H18V26ZM22 26V4H34V26Z" />,
  campagne: <path d="M-34 26Q-14 6 6 16T36 10V26ZM12 8V-2A13 13 0 1 1 18 -2V8Z" />,
  train: <path fillRule="evenodd" d="M-36 18V-10Q-36 -16 -30 -16H8C26 -16 34 0 38 18ZM-28 -8V2H-16V-8ZM-10 -8V2H2V-8ZM8 -8V2H24Q18 -8 8 -8Z" />,
  pas: <path d="M-22 -28H4V0L26 8Q32 11 32 18H-22ZM-24 21H34V28H-24Z" />,
  soleil: <path d="M-14 0A14 14 0 1 0 14 0A14 14 0 1 0 -14 0ZM-3 -30H3V-19H-3ZM-3 19H3V30H-3ZM-30 -3H-19V3H-30ZM19 -3H30V3H19Z" />,
  coeur: <path d="M0 26C-40 0 -30 -26 -12 -24Q-3 -23 0 -13Q3 -23 12 -24C30 -26 40 0 0 26Z" />,
  billet: <path fillRule="evenodd" d="M-34 -18H34V-6A6 6 0 0 0 34 8V20H-34V8A6 6 0 0 0 -34 -6ZM12 -14V-6H15V-14ZM12 -2V6H15V-2ZM12 10V17H15V10Z" />,
  globe: <path d="M0 -28A28 28 0 1 0 0 28A28 28 0 1 0 0 -28ZM-28 0H28M0 -28C-18 -10 -18 10 0 28M0 -28C18 -10 18 10 0 28" fill="none" strokeWidth="4" />,
}

function Tampon({ nom, bas, dessin, n }) {
  const id = useId(), c = ENCRES[n % 4], haut = (nom.length > 24 ? nom.slice(0, 23).trimEnd() + '…' : nom).toUpperCase()
  // L'arc fait 190 de long : un long nom s'écrit plus petit
  return (
    <svg viewBox="-96 -96 192 192" aria-hidden="true" style={{ '--penche': `${PENCHE[n % 6]}deg` }}>
      <circle r="90" fill="none" stroke={c} strokeWidth="5" /><circle r="81" fill="none" stroke={c} strokeWidth="2" /><path id={id} d="M-60 0A60 60 0 0 1 60 0" fill="none" />
      <text fill={c} fontFamily={T} fontWeight="800" fontSize={Math.min(24, 330 / haut.length)} letterSpacing="1" textAnchor="middle"><textPath href={`#${id}`} startOffset="50%">{haut}</textPath></text>
      <g fill={c} stroke={c} strokeWidth="0">{DESSINS[dessin]}</g>
      <text y="56" fill={c} fontFamily="Figtree, sans-serif" fontWeight="700" fontSize="16" textAnchor="middle">{bas}</text>
    </svg>
  )
}

const mois = d => (d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }) : '')
const VUS = 9

// Un carnet ouvert : les destinations à gauche, les exploits à droite
export default function Tampons({ finis, uid, pays, onOuvrir }) {
  const [tout, setTout] = useState(false), l = tout ? finis : finis.slice(0, VUS)
  const faits = exploits([...finis].reverse(), uid, pays)
  return (
    <section className="q9-tampons">
      <h2>Ton carnet de tampons</h2><p>Un tampon par destination, et un pour chaque exploit.</p>
      <div className="q9-tampons-pages">
        <div><h3>Destinations</h3>
          <ul>{l.map(t => { const lieu = t.destination || t.name; return <li key={t.id}><button onClick={() => onOuvrir(t.id)} aria-label={`${t.name}, ${mois(t.startDate)}`}><Tampon nom={lieu} bas={mois(t.startDate)} dessin={decorDe(t)} n={chiffre(t.id + lieu)} /></button></li> })}</ul>
          {finis.length > VUS && <button className="q9-lien" onClick={() => setTout(x => !x)}>{tout ? 'En montrer moins' : `Voir les ${finis.length - VUS} autres`}</button>}
        </div>
        <div><h3>Exploits</h3>
          <ul>{faits.map((e, i) => <li key={e.id}>{e.eu ? <><Tampon nom={e.nom} bas={mois(e.date)} dessin={e.dessin} n={i} /><span className="q9-cache">{e.nom}, obtenu</span></> : <div className="q9-tampon-vide"><b>{e.court}</b><small>{`encore ${e.reste}${e.unite ? ` ${e.unite}` : ''}`}</small></div>}</li>)}</ul>
        </div>
      </div>
    </section>
  )
}
