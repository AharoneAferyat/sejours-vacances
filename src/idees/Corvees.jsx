import { useEffect, useRef, useState } from 'react'
import { Choix, Coche, Menu } from '../components/Champs'
import { genId, getTodayStr } from '../utils'
import { annulable, avertir } from '../utils/dire'
import { corveesDe, repartit, tire } from '../utils/corvees'
import { isThere, tripDates } from '../utils/presence'
import { jourNumero } from '../utils/texte'

const IDEES = ['Vaisselle', 'Mettre la table', 'Poubelles', 'Ménage', 'Petit-déjeuner', 'Aller au pain']
const TEINTES = [['#d13f1f', '#fff'], ['#ffc552', '#1d1838'], ['#1d1838', '#fff'], ['#bfe0f3', '#1d1838'], ['#fff', '#1d1838']]
const calme = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const point = (a, r) => `${(100 + r * Math.sin(a)).toFixed(2)} ${(100 - r * Math.cos(a)).toFixed(2)}`

function Roue({ gens, angle, tourne }) {
  const n = gens.length, part = 2 * Math.PI / n
  return (
    <div className="q9-roue" aria-hidden="true">
      <svg viewBox="0 0 200 200" style={{ transform: `rotate(${angle}deg)`, transition: tourne ? undefined : 'none' }}>
        {gens.map((v, i) => {
          // Deux voisins n'ont jamais la même couleur, même quand la roue se referme
          const [fond, encre] = TEINTES[n % TEINTES.length === 1 && i === n - 1 ? 1 + (i % 3) : i % TEINTES.length], a = i * part, m = a + part / 2
          return <g key={v.id}>
            {n === 1 ? <circle cx="100" cy="100" r="94" fill={fond} /> : <path d={`M100 100 L${point(a, 94)} A94 94 0 ${part > Math.PI ? 1 : 0} 1 ${point(a + part, 94)} Z`} fill={fond} />}
            <text x="100" y="42" fill={encre} fontSize={n > 8 ? 12 : 17} textAnchor="middle" transform={`rotate(${m * 180 / Math.PI} 100 100)`}>{v.name.length > 8 ? `${v.name.slice(0, 7)}.` : v.name}</text>
          </g>
        })}
        <circle cx="100" cy="100" r="94" fill="none" stroke="#1d1838" strokeWidth="6" /><circle cx="100" cy="100" r="14" fill="#1d1838" /><circle cx="100" cy="100" r="5" fill="#ffc552" />
      </svg>
      <i />
    </div>
  )
}

// La roue tombe seulement sur ceux qui en ont fait le moins : le hasard reste, l'injustice non
export default function Corvees({ trip, moi, lecture, onChange }) {
  const today = getTodayStr(), dates = tripDates(trip), gens = trip.voyageurs || [], { liste, tours } = corveesDe(trip)
  const aVenir = dates.filter(d => d >= today)
  const [texte, setTexte] = useState(''), [corvee, setCorvee] = useState(''), [jour, setJour] = useState(''), [angle, setAngle] = useState(0), [tourne, setTourne] = useState(false), [dit, setDit] = useState(''), [passes, setPasses] = useState(false)
  const attente = useRef(null), fini = useRef(null)
  // Quitter la page pendant que la roue tourne n'efface pas le résultat
  useEffect(() => () => { clearTimeout(attente.current); fini.current?.() }, [])
  if (gens.length < 2 || !dates.length) return null
  const change = fn => onChange(t => ({ corvees: fn(corveesDe(t), t) }))
  const deja = new Set(liste.map(c => c.nom.toLowerCase()))
  const ajoute = t => { const nom = t.trim().slice(0, 40); if (nom && !deja.has(nom.toLowerCase())) change(c => ({ ...c, liste: [...c.liste, { id: genId('corvee'), nom }] })); setTexte('') }
  const c = liste.find(x => x.id === corvee) || liste[0], j = aVenir.includes(jour) ? jour : aVenir[0], la = j ? gens.filter(v => isThere(v, j, trip)) : gens, nom = id => (id === moi ? 'Toi' : gens.find(v => v.id === id)?.name)
  const lance = () => {
    if (tourne || !c || !j) return
    const autres = tours.filter(t => !(t.date === j && t.corvee === c.id)), v = tire(trip, j, autres)
    if (!v) return avertir("Personne n'est là ce jour-là.")
    const part = 360 / la.length, vise = 360 - (la.indexOf(v) + .5) * part + (Math.random() - .5) * part * .6
    fini.current = () => { fini.current = null; change(x => ({ ...x, tours: [...x.tours.filter(t => !(t.date === j && t.corvee === c.id)), { id: genId('tour'), date: j, corvee: c.id, vid: v.id, fait: false }] })) }
    setDit(''); setTourne(true); setAngle(a => a - (a % 360) + (calme() ? 0 : 360 * 5) + vise)
    attente.current = setTimeout(() => { setTourne(false); fini.current?.(); setDit(v.id === moi ? `C'est pour toi : ${c.nom.toLowerCase()}, ${jourNumero(j).toLowerCase()}.` : `${v.name} s'en occupe : ${c.nom.toLowerCase()}, ${jourNumero(j).toLowerCase()}.`) }, calme() ? 50 : 3300)
  }
  const reste = aVenir.reduce((s, d) => s + liste.filter(x => !tours.some(t => t.date === d && t.corvee === x.id)).length, 0)
  const vus = [...tours].filter(t => liste.some(x => x.id === t.corvee) && gens.some(v => v.id === t.vid) && (passes || !aVenir.length || t.date >= today)), jours = [...new Set(vus.map(t => t.date))].sort()
  const avant = aVenir.length ? tours.filter(t => t.date < today).length : 0
  return (
    <section className="q9-bleu" id="corvees"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>La roue des corvées</h2>
        <p>{!liste.length ? 'Choisissez les corvées, la roue choisit la personne. Celui qui en a fait le moins passe en premier, selon ses jours sur place.' : 'Elle tombe sur ceux qui en ont fait le moins, selon leurs jours sur place.'}</p>
        {!lecture && aVenir.length > 0 && <div className="q9-idees">{IDEES.filter(t => !deja.has(t.toLowerCase())).slice(0, liste.length ? 3 : 6).map(t => <button key={t} onClick={() => ajoute(t)}>+ {t}</button>)}</div>}
        {!lecture && c && j && <>
          <Roue gens={la} angle={angle} tourne={tourne} />
          <div className="form-row q9-roue-choix">
            <div className="form-group"><label htmlFor="corvee-quoi">Quelle corvée ?</label><Choix id="corvee-quoi" etiquette="Corvée" value={c.id} onChange={e => { setCorvee(e.target.value); setDit('') }}>{liste.map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}</Choix></div>
            <div className="form-group"><label htmlFor="corvee-jour">Quel jour ?</label><Choix id="corvee-jour" etiquette="Jour" value={j} onChange={e => { setJour(e.target.value); setDit('') }}>{aVenir.map(d => <option key={d} value={d}>{jourNumero(d)}</option>)}</Choix></div>
          </div>
          <p className="q9-roue-dit" role="status">{tourne ? 'La roue tourne…' : dit}</p>
          <div className="q9-actions"><button className="q9-btn q9-jaune" disabled={tourne} onClick={lance}>Lancer la roue</button>
            {reste > 1 && <button className="q9-btn" disabled={tourne} onClick={() => annulable('Corvées réparties', () => change((x, t) => ({ ...x, tours: repartit(t, aVenir) })))}>Tout répartir d'un coup</button>}</div>
        </>}
      </div>
      <div className="q9-carte">
        {!lecture && aVenir.length > 0 && <form className="q9-envie" onSubmit={e => { e.preventDefault(); ajoute(texte) }}><input aria-label="Une autre corvée" maxLength={40} value={texte} onChange={e => setTexte(e.target.value)} placeholder="Rentrer du bois" /><button className="q9-btn q9-jaune">Ajouter</button></form>}
        {liste.length > 0 && !lecture && aVenir.length > 0 && <ul className="q9-groupe q9-corvees-liste">{liste.map(x => <li key={x.id}><span><b>{x.nom}</b></span><button className="q9-lien" aria-label={`Supprimer ${x.nom}`} onClick={() => annulable(`« ${x.nom} » supprimé`, () => change(y => ({ liste: y.liste.filter(z => z.id !== x.id), tours: y.tours.filter(t => t.corvee !== x.id) })))}>Supprimer</button></li>)}</ul>}
        {jours.map(d => (
          <div key={d} className="q9-corvees-jour"><h3>{jourNumero(d)}</h3>
            <ul className="q9-groupe q9-taches">{liste.flatMap(x => vus.filter(t => t.date === d && t.corvee === x.id).map(t => (
              <li key={t.id} data-ligne={t.id} className={t.fait ? 'faite' : undefined}><Coche on={t.fait} onChange={fait => !lecture && change(y => ({ ...y, tours: y.tours.map(z => (z.id === t.id ? { ...z, fait } : z)) }))}><b>{x.nom}</b><small>{nom(t.vid)}</small></Coche>
                {!lecture && <Menu nom={`${x.nom}, ${jourNumero(d)}`} actions={[
                  ...gens.filter(v => v.id !== t.vid && isThere(v, d, trip)).slice(0, 8).map(v => [v.id === moi ? 'Je le prends' : `Donner à ${v.name}`, () => change(y => ({ ...y, tours: y.tours.map(z => (z.id === t.id ? { ...z, vid: v.id } : z)) })), 'compte']),
                  ['Enlever', () => annulable('Corvée enlevée', () => change(y => ({ ...y, tours: y.tours.filter(z => z.id !== t.id) }))), 'corbeille']]} />}</li>
            )))}</ul></div>
        ))}
        {tours.length > 0 && <p className="q9-corvees-total">{gens.map(v => { const n = tours.filter(t => t.vid === v.id).length; return `${v.id === moi ? 'Toi' : v.name} ${n}` }).join(', ')}.</p>}
        {!jours.length && !liste.length && <p className="q9-vide-liste">Aucune corvée pour l'instant.</p>}
        {avant > 0 && <button className="q9-lien" onClick={() => setPasses(p => !p)}>{passes ? 'Cacher les jours passés' : 'Voir les jours passés'}</button>}
      </div>
    </div></section>
  )
}
