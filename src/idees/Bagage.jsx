import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { pareil } from '../utils/doublons'
import { chiffre, Objet, objetDe } from './objets'
import './bagage.css'

// La valise et le sac à dos dessinés : ce qui est coché est dedans, et chaque affaire entre ou sort devant toi.
const ENTREES = ['saut', 'parachute', 'rebond', 'toupie', 'lancer'], SORTIES = ['bond', 'fusee', 'ballon', 'ressort']
const DUREE = { entre: 1500, sort: 1700, pose: 2300, jette: 1300, passe: 1900 }

// Valise : huit places, au fond puis devant. Sac : certaines affaires s'accrochent dehors, le reste entre par le haut.
const PLACES = [[98, 276, 1.15], [168, 274, 1.15], [236, 275, 1.15], [304, 276, 1.15], [80, 304, 1], [160, 306, 1], [240, 305, 1], [320, 304, 1]]
const DEHORS = { gourde: [331, 398, 1.45], duvet: [200, 102, 1.7], batons: [66, 404, 2.3], lampe: [200, 196, 1.1], carte: [200, 330, 1.15], lunettes: [200, 150, 1.25] }
const FOND = [200, 300, 1.05]
const PIED = { valise: [52, 424, 1], sac: [40, 420, 1] }

const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const dedans = l => l.filter(i => i.done && !i.consumed)

function placer(type, items, avant = {}) {
  const places = {}, pris = new Set()
  const garde = (id, p) => { places[id] = p; pris.add(p) }
  dedans(items).forEach(i => { if (avant[i.id] !== undefined && !pris.has(avant[i.id])) garde(i.id, avant[i.id]) })
  dedans(items).forEach(i => {
    if (places[i.id] !== undefined) return
    if (type === 'sac') { const o = objetDe(i.text); if (DEHORS[o] && !pris.has(o)) garde(i.id, o) } else {
      const p = PLACES.findIndex((_, n) => !pris.has(n))
      if (p >= 0) garde(i.id, p)
    }
  })
  return places
}
const lieu = (type, p) => (type === 'sac' ? DEHORS[p] : PLACES[p]) || FOND

// Compare deux listes : ce qui entre, sort, s'ajoute à côté, disparaît ou change de bagage
function mouvements(avant, apres, autreAvant, autreApres) {
  const l = []
  apres.forEach(i => {
    const x = avant.find(y => y.id === i.id), la = i.done && !i.consumed
    if (!x) { if (!autreAvant.some(y => pareil(y.text, i.text)) || autreApres.some(y => pareil(y.text, i.text))) l.push({ i, sorte: la ? 'entre' : 'pose' }) } else if ((x.done && !x.consumed) !== la) l.push({ i, sorte: la ? 'entre' : 'sort' })
  })
  avant.forEach(x => {
    if (apres.some(i => i.id === x.id)) return
    const passe = autreApres.some(y => !autreAvant.some(z => z.id === y.id) && pareil(y.text, x.text))
    l.push({ i: x, sorte: passe ? 'passe' : x.done && !x.consumed ? 'sort' : 'jette' })
  })
  return l
}

function Affaire({ m, x, y, e }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={m ? `b-${m.sorte} b-${m.style}` : undefined} style={m ? { ...(m.retard && { animationDelay: `${m.retard}ms` }), ...(m.sorte === 'passe' && { '--vx': `${358 - x}px`, '--vy': `${345 - y}px` }) } : undefined}>
        {m?.style === 'parachute' && <g className="b-toile"><path d="M-52 -118C-48 -168 48 -168 52 -118Q36 -130 18 -118Q0 -130 -18 -118Q-36 -130 -52 -118Z" fill="#d13f1f" /><path d="M-50 -118L-6 -70M50 -118L6 -70M-18 -118L-3 -70M18 -118L3 -70" stroke="#1d1838" strokeWidth="2.5" /></g>}
        {m?.style === 'ballon' && <g><path d="M0 -76V-108" stroke="#1d1838" strokeWidth="3" /><ellipse cy="-138" rx="27" ry="32" fill="#d13f1f" /><path d="M-6 -104H6L0 -110Z" fill="#a82f14" /><path d="M-14 -150Q-10 -160 -2 -161" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></g>}
        {m?.style === 'fusee' && <path className="b-flamme" d="M-15 -2Q-20 26 0 48Q20 26 15 -2Z" fill="#ea6a45" />}
        <g transform={`scale(${e})`}><Objet texte={m ? m.texte : ''} /></g>
      </g>
    </g>
  )
}
const Posee = ({ i, p, type, m }) => { const [x, y, e] = lieu(type, p); return <Affaire m={m || { texte: i.text }} x={x} y={y} e={e} /> }

const Valise = ({ derriere, devant }) => (
  <>
    <ellipse cx="200" cy="420" rx="176" ry="13" fill="#1d1838" opacity=".16" />
    <g className="b-couvercle">
      <rect x="40" y="84" width="320" height="200" rx="26" fill="#1c5f98" /><rect x="56" y="100" width="288" height="180" rx="16" fill="#bfe0f3" />
      <path d="M56 132L344 236M344 132L56 236" stroke="#2f7fc4" strokeWidth="7" /><circle cx="200" cy="184" r="13" fill="#ffc552" />
    </g>
    <path d="M44 262H356V320H44Z" fill="#1d1838" />
    <g className="b-contenu">{derriere}</g>
    <g className="b-dessus"><path d="M40 296V226Q40 200 66 200H334Q360 200 360 226V296Z" fill="#2f7fc4" /><path d="M160 200V182Q160 170 172 170H228Q240 170 240 182V200" fill="none" stroke="#1d1838" strokeWidth="11" /></g>
    <path d="M36 288H364V386Q364 414 336 414H64Q36 414 36 386Z" fill="#2f7fc4" /><path d="M36 288H364V302H36Z" fill="#1c5f98" />
    <path d="M92 302V414M308 302V414" stroke="#1c5f98" strokeWidth="14" /><rect x="80" y="284" width="24" height="30" rx="5" fill="#ffc552" /><rect x="296" y="284" width="24" height="30" rx="5" fill="#ffc552" />
    <g transform="rotate(-7 200 358)"><rect x="152" y="332" width="96" height="52" rx="8" fill="#fff" /><path d="M164 348H206M164 362H196" stroke="#1d1838" strokeWidth="5" /><rect x="214" y="342" width="24" height="30" rx="5" fill="#ffc552" /><text x="226" y="366" textAnchor="middle" fontSize="25" fontWeight="800" fontFamily="'Big Shoulders Display', Impact, sans-serif" fill="#1d1838">9</text></g>
    {devant}
  </>
)

const Sac = ({ derriere, dehors, haut, devant, rabat }) => (
  <>
    <ellipse cx="200" cy="420" rx="150" ry="13" fill="#1d1838" opacity=".16" />
    <path d="M150 92C150 32 250 32 250 92" fill="none" stroke="#1d1838" strokeWidth="14" />
    {haut}
    <path d="M92 170C92 116 130 96 200 96C270 96 308 116 308 170V260H92Z" fill="#a82f14" /><ellipse cx="200" cy="164" rx="98" ry="40" fill="#1d1838" />
    {derriere}
    <path d="M92 164C110 200 290 200 308 164V372C308 402 290 416 262 416H138C110 416 92 402 92 372Z" fill="#d13f1f" /><path d="M280 190Q300 180 308 164V372C308 402 290 416 262 416H236C258 340 274 260 280 190Z" fill="#a82f14" />
    {dehors.carte}
    <rect x="122" y="286" width="156" height="106" rx="18" fill="#ea6a45" /><path d="M136 312H264" stroke="#1d1838" strokeWidth="5" /><path d="M250 312V332" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    <g ref={rabat} className="b-rabat"><path d="M84 176C84 120 130 96 200 96C270 96 316 120 316 176C316 214 270 226 200 226C130 226 84 214 84 176Z" fill="#ea6a45" /><path d="M150 196V262M250 196V262" stroke="#1d1838" strokeWidth="12" /><rect x="138" y="244" width="24" height="22" rx="4" fill="#fff" /><rect x="238" y="244" width="24" height="22" rx="4" fill="#fff" />{dehors.lunettes}{dehors.lampe}</g>
    {dehors.batons}{dehors.gourde}
    <path d="M304 350H352V388Q352 402 338 402H304Z" fill="#8f260d" /><path d="M304 350H352V360H304Z" fill="#1d1838" />
    {dehors.batons && <path d="M46 340H98V352H46Z" fill="#1d1838" />}
    {devant}
  </>
)
// L'autre bagage, en petit, qui vient chercher ce qu'on lui passe
const Voisin = ({ type }) => (
  <g className="b-voisin"><g transform="translate(286 296) scale(.36)">{type === 'valise' ? <Sac dehors={{}} /> : <Valise />}</g></g>
)

// `cle` : à qui est le bagage. Quand il change, on montre le nouveau sans rien animer.
export default function Bagage({ type, items = [], autre = [], cle = '' }) {
  const vu = useRef({ cle, items, autre }), places = useRef(null), bloc = useRef(null), corps = useRef(null), rabat = useRef(null), tour = useRef(chiffre(cle) % 5), minuteries = useRef(new Set())
  if (!places.current) places.current = placer(type, items)
  const plein = items.length > 0 && items.every(i => i.done || i.consumed)
  const [bouge, setBouge] = useState([]), [visible, setVisible] = useState(true), [ferme, setFerme] = useState(plein)

  useEffect(() => {
    const oeil = new IntersectionObserver(l => setVisible(l.at(-1).intersectionRatio > .55), { threshold: [0, .55, 1], rootMargin: '-80px 0px -70px' })
    oeil.observe(bloc.current)
    const m = minuteries.current
    return () => { oeil.disconnect(); m.forEach(clearTimeout); m.clear() }
  }, [])
  // La valise se ferme quand tout est dedans, une fois la dernière affaire posée
  useEffect(() => {
    if (!plein) return setFerme(false)
    const id = setTimeout(() => setFerme(true), 1500)
    return () => clearTimeout(id)
  }, [plein])

  useLayoutEffect(() => {
    const a = vu.current, anciennes = places.current
    vu.current = { cle, items, autre }
    if (a.cle !== cle) { places.current = placer(type, items); setBouge([]); setFerme(plein); return }
    places.current = placer(type, items, anciennes)
    const l = mouvements(a.items, items, a.autre, autre)
    if (!l.length || calme()) return
    // Beaucoup d'un coup (une liste remplie par l'IA) : les premières suffisent
    const neufs = l.slice(0, 4).map(({ i, sorte }, n) => ({
      cle: `${i.id}-${Date.now()}`, id: i.id, texte: i.text, sorte, retard: n * 170,
      style: sorte === 'entre' ? ENTREES[tour.current++ % 5] : sorte === 'sort' ? SORTIES[tour.current++ % 4] : sorte,
      place: sorte === 'entre' ? places.current[i.id] : anciennes[i.id],
    }))
    setBouge(b => [...b.filter(m => !neufs.some(n => n.id === m.id)), ...neufs])
    neufs.forEach(m => {
      const apres = (t, f) => { const id = setTimeout(() => { minuteries.current.delete(id); f() }, t); minuteries.current.add(id) }
      apres(DUREE[m.sorte] + m.retard, () => setBouge(b => b.filter(x => x.cle !== m.cle)))
      if (m.sorte === 'entre') apres(m.retard + 880, () => corps.current?.animate([{ transform: 'none' }, { transform: 'scale(1.045, .94)' }, { transform: 'scale(.98, 1.03)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }))
    })
    if (type === 'sac' && neufs.some(m => ['entre', 'sort', 'passe'].includes(m.sorte) && m.place === undefined)) rabat.current?.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(-.45)', offset: .2 }, { transform: 'scaleY(-.45)', offset: .72 }, { transform: 'scaleY(1)' }], { duration: 1450, easing: 'ease-in-out' })
  }, [items, autre, cle])

  const rendu = second => {
    const la = dedans(items).filter(i => places.current[i.id] !== undefined), de = i => bouge.find(m => m.id === i.id && m.sorte === 'entre')
    const pose = i => <Posee key={i.id} i={i} p={places.current[i.id]} type={type} m={de(i)} />
    const seul = (m, x, y, e) => <Affaire key={m.cle} m={m} x={x} y={y} e={e} />
    const entrent = bouge.filter(m => m.sorte === 'entre' && m.place === undefined).map(m => seul(m, ...FOND))
    const partent = bouge.filter(m => m.sorte === 'sort' || m.sorte === 'passe').map(m => seul(m, ...lieu(type, m.place)))
    const pied = bouge.filter(m => m.sorte === 'pose' || m.sorte === 'jette').map(m => seul(m, ...PIED[type]))
    const voisin = bouge.some(m => m.sorte === 'passe') && <Voisin type={type} />
    const n = dedans(items).length, nom = type === 'valise' ? 'La valise' : 'Le sac à dos'
    return (
      <svg className={`q9-sac b-${type}${ferme && type === 'valise' && !bouge.length ? ' b-ferme' : ''}`} viewBox="0 0 400 440" {...(second ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `${nom} : ${n} affaire${n > 1 ? 's' : ''} sur ${items.length} dedans` })}>
        <g ref={second ? null : corps} className="b-corps">
          {type === 'valise'
            ? <Valise derriere={<>{[...la].sort((a, b) => places.current[a.id] - places.current[b.id]).map(pose)}{entrent}{partent}</>} devant={<>{voisin}{pied}</>} />
            : <Sac rabat={second ? null : rabat} derriere={<>{entrent}{partent.filter((_, k) => bouge.filter(m => m.sorte === 'sort' || m.sorte === 'passe')[k].place === undefined)}</>}
                haut={la.filter(i => places.current[i.id] === 'duvet').map(pose)}
                dehors={Object.fromEntries(la.filter(i => places.current[i.id] !== 'duvet').map(i => [places.current[i.id], pose(i)]))}
                devant={<>{partent.filter((_, k) => bouge.filter(m => m.sorte === 'sort' || m.sorte === 'passe')[k].place !== undefined)}{voisin}{pied}</>} />}
        </g>
      </svg>
    )
  }
  return (
    <div ref={bloc} className="q9-bagage-dessin">
      {rendu(false)}
      {/* La liste est longue : si le dessin est hors de vue, une petite copie vient jouer la scène dans un coin */}
      {/* Posée sur la page entière : dans la section, l'effet de défilement la décalerait hors de l'écran */}
      {!visible && bouge.length > 0 && createPortal(<div className="q9-bagage-coin" aria-hidden="true">{rendu(true)}</div>, document.body)}
    </div>
  )
}
