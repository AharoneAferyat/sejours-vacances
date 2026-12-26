import { useEffect, useRef } from 'react'
import { Objet } from './objets'

const N = '#1d1838', COLS = 3
// Douze places : six dans le couvercle (les vêtements d'abord), six dans la valise
function range(items) {
  const l = items.filter(i => !i.consumed), habits = l.filter(i => i.category === 'vetements'), reste = l.filter(i => i.category !== 'vetements')
  const haut = habits.slice(0, 6), bas = reste.slice(0, 6), autres = [...habits.slice(6), ...reste.slice(6)]
  while (haut.length < 6 && autres.length) haut.push(autres.shift())
  while (bas.length < 6 && autres.length) bas.push(autres.shift())
  return { cases: [...haut, ...Array(6 - haut.length).fill(null), ...bas, ...Array(6 - bas.length).fill(null)], autres }
}
// Un nom sur deux lignes au plus, dans une case de 100 de large
function lignes(t) {
  const l = ['']
  for (const m of t.split(/\s+/)) { const x = `${l.at(-1)} ${m}`.trim(); if (x.length <= 12 || !l.at(-1)) l[l.length - 1] = x; else l.push(m) }
  const [a, b] = l, court = (x, plus) => (x.length > 12 || plus ? x.slice(0, 11) + '…' : x)
  return b === undefined ? [court(a)] : [court(a), court(b, l.length > 2)]
}
const coin = n => [36 + (n % COLS) * 112, (n < 6 ? 30 : 268) + Math.floor((n % 6) / COLS) * 100]

// La valise ouverte, vue du dessus : chaque affaire cochée tombe à sa place. La liste à côté fait la même chose au clavier.
export default function Dessus({ items, cle, onToggle }) {
  const vus = useRef({ cle, l: new Set(items.filter(i => i.done).map(i => i.id)) }), avant = vus.current
  const neuf = i => avant.cle === cle && !avant.l.has(i.id)
  useEffect(() => { vus.current = { cle, l: new Set(items.filter(i => i.done).map(i => i.id)) } }, [items, cle])
  const { cases, autres } = range(items), dedans = items.filter(i => i.done && !i.consumed).length, total = items.filter(i => !i.consumed).length
  return (
    <div className="q9-dessus">
      <svg viewBox="0 0 400 494" role="img" aria-label={`La valise vue du dessus : ${dedans} affaire${dedans > 1 ? 's' : ''} sur ${total} dedans`}>
        <rect x="8" y="4" width="384" height="238" rx="28" fill="#1f4668" /><rect x="8" y="252" width="384" height="238" rx="28" fill="#1f4668" />
        <path d="M90 236V258M310 236V258" stroke={N} strokeWidth="26" /><path d="M160 489V493H240V489" stroke={N} strokeWidth="8" fill="none" />
        <rect x="24" y="18" width="352" height="210" rx="18" fill="#e9f3fa" /><rect x="24" y="266" width="352" height="210" rx="18" fill="#e9f3fa" />
        <path d="M26 24L374 222M374 24L26 222" stroke="#d13f1f" strokeWidth="6" opacity=".25" /><rect x="184" y="108" width="32" height="30" rx="7" fill="#ffc552" />
        {cases.map((i, n) => {
          const [x, y] = coin(n)
          if (!i) return n < total || !total ? null : <rect key={n} x={x} y={y} width="104" height="90" rx="12" fill="#d4e6f2" opacity=".55" />
          return (
            <g key={i.id} className="q9-case" transform={`translate(${x} ${y})`} onClick={() => onToggle(i.id)}>
              <rect width="104" height="90" rx="12" fill={i.done ? '#fff' : '#e9f3fa'} stroke={i.done ? '#c4dbe9' : '#5c86a5'} strokeWidth="2.5" strokeDasharray={i.done ? undefined : '8 6'} />
              {i.done ? <g className={neuf(i) ? 'q9-tombe-la' : undefined}><g transform="translate(52 83) scale(.95)"><Objet texte={i.text} /></g></g>
                : lignes(i.text).map((t, k, l) => <text key={k} x="52" y={l.length > 1 ? 41 + k * 19 : 50} textAnchor="middle" fontFamily="Figtree, sans-serif" fontSize="15.5" fontWeight="700" fill="#2c546f">{t}</text>)}
            </g>
          )
        })}
      </svg>
      {autres.length > 0 && <p>{`Et ${autres.length} autre${autres.length > 1 ? 's' : ''} dans la liste, ${autres.filter(i => i.done).length} déjà rangée${autres.filter(i => i.done).length > 1 ? 's' : ''}.`}</p>}
    </div>
  )
}
