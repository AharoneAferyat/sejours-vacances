import { useState, useRef, useEffect } from 'react'
import { Fenetre, Choix, Coche, Menu, ChampHeure } from './Elements'
import { OPTIONS } from '../options'
import { getTodayStr, genId, cap, jourSemaine, enListe, jourNumero, prix, cents, jourCourt } from '../utils/base'
import { avertir, annulable } from '../utils/dire'
import { isThere, datesOf, daysOf, tripDates, meConcerne } from '../utils/sejour'
import { EN } from '../langue'
import { Regime } from './Voyageurs'
import { calme } from '../utils/appareil'
import { nombreDe } from '../utils/comptes'
import { Visage } from './Dessins'

// ─── regime ─────────────────────────────────────────────────────────────

// Allergies et régimes : { choix: [ids], autre: 'texte' }. Rangés dans le compte de la personne (users/{uid}.regime),
// et copiés sur son voyageur (`voyageur.regime`) seulement si elle veut le montrer au groupe.
export const REGIMES = [
  ['viande', 'Sans viande'], ['animal', 'Sans produit animal'], ['porc', 'Sans porc'], ['mer', 'Sans poisson ni fruits de mer'],
  ['gluten', 'Sans gluten'], ['lait', 'Sans lait'], ['oeuf', 'Sans œuf'], ['arachide', 'Allergie aux arachides'], ['noix', 'Allergie aux noix'], ['alcool', 'Sans alcool'],
]
export const videRegime = r => !r?.choix?.length && !r?.autre?.trim()
export const texteRegime = r => [...REGIMES.filter(([id]) => r?.choix?.includes(id)).map(([, t]) => t.toLowerCase()), r?.autre?.trim()].filter(Boolean).join(', ')
export const propreRegime = r => ({ choix: REGIMES.map(([id]) => id).filter(id => r?.choix?.includes(id)), autre: (r?.autre || '').trim().slice(0, 120) })

// Les repas du séjour : trip.repas = [{ id, date, moment, plat, qui: [voyageurs], ingredients }]

// ─── repas ──────────────────────────────────────────────────────────────

export const MOMENTS = [['matin', 'Petit-déjeuner'], ['midi', 'Déjeuner'], ['soir', 'Dîner']]
const rang = m => MOMENTS.findIndex(([id]) => id === m)
export const nomMoment = r => cap(`${jourSemaine(r.date)} ${EN ? { matin: 'morning', midi: 'lunchtime', soir: 'evening' }[r.moment] : r.moment}`)
export const rangeRepas = l => [...(l || [])].sort((a, b) => a.date.localeCompare(b.date) || rang(a.moment) - rang(b.moment))

// Le soir de son départ, on n'est plus à table ; le matin de son arrivée, pas encore
export function aTable(v, r, trip) {
  if (!isThere(v, r.date, trip)) return false
  const l = datesOf(v, trip)
  return l.length < 2 || !((r.moment === 'soir' && l.at(-1) === r.date) || (r.moment === 'matin' && l[0] === r.date))
}
export const convives = (trip, r) => (trip.voyageurs || []).filter(v => aTable(v, r, trip))
// Ce que les convives ont choisi de montrer
export const regimesDe = gens => gens.filter(v => !videRegime(v.regime)).map(v => ({ id: v.id, nom: v.name, texte: texteRegime(v.regime) }))

// Un repas déjà au programme (restaurant, pique-nique) : personne n'a besoin de cuisiner
export const sortie = (trip, date, moment, vid) => daysOf(trip).filter(d => d.date === date).flatMap(d => d.activities || []).find(a => a.type === 'repas' && !a.skipped && meConcerne(a, vid) && a.startTime && (moment === 'soir' ? a.startTime >= '18:00' : a.startTime >= '11:00' && a.startTime < '15:00'))

// Les repas notés, et les soirs où rien n'est prévu. Le dernier soir, on est déjà reparti.
export function tablee(trip, vid, depuis) {
  const dates = tripDates(trip).filter(d => d >= depuis), notes = rangeRepas((trip.repas || []).filter(r => r.date >= depuis))
  const soirs = dates.filter(d => d !== tripDates(trip).at(-1) && !notes.some(r => r.date === d && r.moment === 'soir')).map(date => ({ date, moment: 'soir', libre: true, dehors: sortie(trip, date, 'soir', vid) }))
  return rangeRepas([...notes, ...soirs])
}
export const cuisiniers = (trip, r, moi) => (r.qui || []).map(id => (id === moi ? 'toi' : trip.voyageurs?.find(v => v.id === id)?.name)).filter(Boolean)
// « Ce soir : raclette, par Léa », dans la journée
export const repasDu = (trip, date, moi) => rangeRepas((trip.repas || []).filter(r => r.date === date)).map(r => { const q = enListe(cuisiniers(trip, r, moi)); return `${MOMENTS[rang(r.moment)]?.[1] || 'Repas'} : ${r.plat || 'à décider'}${q ? `, par ${q}` : ''}` })
export const ingredientsDe = t => [...new Map((t || '').split(/[,;\n]/).map(x => x.trim().slice(0, 60)).filter(Boolean).map(x => [x.toLowerCase(), x])).values()]

// ─── Repas ─────────────────────────────────────────────────────────────

function UnRepas({ trip, moi, repas, onSave, onClose }) {
  const [r, setR] = useState({ plat: '', ingredients: '', qui: [], ...repas })
  const [courses, setCourses] = useState(true)
  const change = c => setR(x => ({ ...x, ...c }))
  const gens = trip.voyageurs || [], table = convives(trip, r), regimes = OPTIONS.regimes ? regimesDe(table) : []
  const enregistre = e => {
    e.preventDefault()
    if (!r.plat.trim() && !r.qui.length) return avertir('Écris le plat, ou choisis qui cuisine')
    onSave({ ...r, plat: r.plat.trim(), ingredients: ingredientsDe(r.ingredients).join(', ') }, courses)
  }
  return (
    <Fenetre titre={repas.id ? 'Modifier le repas' : 'Un repas'} onClose={onClose} fermer="Annuler">
      <form onSubmit={enregistre}>
        <div className="form-row">
          <div className="form-group"><label htmlFor="repas-jour">Quel jour ?</label><Choix id="repas-jour" etiquette="Jour" value={r.date} onChange={e => change({ date: e.target.value })}>{tripDates(trip).map(d => <option key={d} value={d}>{jourNumero(d)}</option>)}</Choix></div>
          <div className="form-group"><label htmlFor="repas-moment">Quel repas ?</label><Choix id="repas-moment" etiquette="Repas" value={r.moment} onChange={e => change({ moment: e.target.value })}>{MOMENTS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</Choix></div>
        </div>
        <div className="form-group"><label htmlFor="repas-plat">On mange quoi ?</label><input id="repas-plat" maxLength={80} value={r.plat} onChange={e => change({ plat: e.target.value })} placeholder="Raclette" /></div>
        <div className="form-group"><label>Qui cuisine ?</label><div className="q9-onglets petit" role="group" aria-label="Qui cuisine">{gens.map(v => <button type="button" key={v.id} aria-pressed={r.qui.includes(v.id)} onClick={() => change({ qui: r.qui.includes(v.id) ? r.qui.filter(x => x !== v.id) : [...r.qui, v.id] })}>{v.id === moi ? 'Moi' : v.name}</button>)}</div>
          <small>{table.length ? `${table.length} personne${table.length > 1 ? 's' : ''} à table.` : 'Personne n\'est là pour ce repas.'}</small></div>
        {regimes.length > 0 && <div className="q9-regimes"><b>À savoir avant de cuisiner</b><ul>{regimes.map(x => <li key={x.id}>{x.nom} : {x.texte}</li>)}</ul></div>}
        <div className="form-group"><label htmlFor="repas-ingredients">Les ingrédients, séparés par des virgules</label><textarea id="repas-ingredients" rows={2} maxLength={600} value={r.ingredients} onChange={e => change({ ingredients: e.target.value })} placeholder="Fromage à raclette, pommes de terre, 2 salades" /></div>
        {OPTIONS.courses && ingredientsDe(r.ingredients).length > 0 && <div className="form-group"><Coche on={courses} onChange={setCourses}>Les ajouter à la liste de courses</Coche><small>Ce qui y est déjà n'est pas ajouté deux fois.</small></div>}
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}

// Qui cuisine quel soir, pour combien, et ce qu'il faut acheter. `lecture` : séjour clos.
export function Repas({ trip, moi, uid, lecture, onChange, onRegime, setTab }) {
  const [ouvert, setOuvert] = useState(null), [regime, setRegime] = useState(false), [passes, setPasses] = useState(false)
  const today = getTodayStr(), dates = tripDates(trip), jeSuis = trip.voyageurs?.find(v => v.id === moi)
  if (!dates.length) return null
  const debut = passes || dates.at(-1) < today ? '' : today, liste = debut || trip.repas?.length ? tablee(trip, moi, debut || dates[0]).filter(r => debut || !r.libre) : []
  const avant = rangeRepas(trip.repas).filter(r => r.date < today).length
  const libres = liste.filter(r => r.libre && !r.dehors).length, neuf = { date: dates.find(d => d >= today) || dates[0], moment: 'soir', qui: [moi] }
  const regimes = OPTIONS.regimes ? regimesDe(trip.voyageurs || []) : [], seul = (trip.voyageurs || []).length < 2
  const enregistre = (r, courses) => {
    let ajoutes = 0
    onChange(t => {
      const repas = r.id ? (t.repas || []).map(x => (x.id === r.id ? r : x)) : [...(t.repas || []), { ...r, id: genId('repas') }]
      const deja = new Set((t.courses || []).map(c => c.texte.toLowerCase())), neufs = OPTIONS.courses && courses ? ingredientsDe(r.ingredients).filter(x => !deja.has(x.toLowerCase())) : []
      ajoutes = neufs.length
      return { repas, ...(neufs.length && { courses: [...(t.courses || []), ...neufs.map(texte => ({ id: genId('course'), texte, pris: false, ...(r.plat && { plat: r.plat }) }))] }) }
    })
    setOuvert(null)
    if (ajoutes) avertir(`${ajoutes} ingrédient${ajoutes > 1 ? 's' : ''} ajouté${ajoutes > 1 ? 's' : ''} aux courses.`)
  }
  return (
    <section className="q9-soleil" id="repas"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Qui cuisine ?</h2>
        <p>{debut && libres ? `${libres > 1 ? `${libres} soirs n'ont` : 'Un soir n\'a'} encore rien de prévu.` : debut ? 'Tous les soirs ont leur dîner.' : 'Les repas du séjour.'} {seul ? '' : 'Le nombre de personnes suit les jours de chacun.'}</p>
        {regimes.length > 0 && <div className="q9-regimes"><b>À table</b><ul>{regimes.map(x => <li key={x.id}>{x.id === moi ? 'Toi' : x.nom} : {x.texte}</li>)}</ul></div>}
        <div className="q9-actions">
          {!lecture && debut && <button className="q9-btn q9-jaune" onClick={() => setOuvert(neuf)}>Ajouter un repas</button>}
          {OPTIONS.regimes && uid && jeSuis && !lecture && <button className="q9-btn" onClick={() => setRegime(true)}>Mes allergies et régimes</button>}
          {OPTIONS.courses && (trip.courses || []).some(c => !c.pris) && <button className="q9-lien" onClick={() => setTab('bagages')}>Voir les courses</button>}
        </div>
      </div>
      <div className="q9-carte">
        <ul className="q9-groupe q9-repas">{liste.map(r => {
          const qui = cuisiniers(trip, r, moi), n = convives(trip, r).length, dit = OPTIONS.regimes ? regimesDe(convives(trip, r)) : []
          if (r.dehors) return <li key={r.date + r.moment}><span><b>{nomMoment(r)}</b><small>Au programme : {r.dehors.title}</small></span></li>
          if (r.libre) return <li key={r.date + r.moment}><span><b>{nomMoment(r)}</b><small>Personne pour l'instant</small></span>{!lecture && <button className="q9-btn" aria-label={`Je cuisine ${nomMoment(r).toLowerCase()}`} onClick={() => setOuvert({ date: r.date, moment: r.moment, qui: [moi] })}>Je cuisine</button>}</li>
          return (
            <li key={r.id} data-ligne={r.id}>
              <span><b>{nomMoment(r)} : {r.plat || 'à décider'}</b><small>{[qui.length ? `Cuisiné par ${enListe(qui)}` : 'Personne aux fourneaux', n > 0 && `pour ${n}`].filter(Boolean).join(', ')}</small>{dit.length > 0 && <small className="q9-attention">{dit.map(x => `${x.nom} : ${x.texte}`).join(' ; ')}</small>}</span>
              {!lecture && !r.qui?.length && <button className="q9-btn" onClick={() => onChange(t => ({ repas: t.repas.map(x => (x.id === r.id ? { ...x, qui: [moi] } : x)) }))}>Je cuisine</button>}
              {!lecture && <Menu nom={`${nomMoment(r)}, ${r.plat || 'repas'}`} actions={[['Modifier', () => setOuvert(r), 'crayon'], ['Supprimer', () => annulable('Repas supprimé', () => onChange(t => ({ repas: t.repas.filter(x => x.id !== r.id) }))), 'corbeille']]} />}
            </li>
          )
        })}</ul>
        {!liste.length && <p className="q9-vide-liste">Aucun repas noté.</p>}
        {dates.at(-1) >= today && avant > 0 && <button className="q9-lien" onClick={() => setPasses(p => !p)}>{passes ? 'Cacher les repas passés' : `Voir les repas passés (${avant})`}</button>}
      </div>
    </div>
      {ouvert && <UnRepas trip={trip} moi={moi} repas={ouvert} onSave={enregistre} onClose={() => setOuvert(null)} />}
      {regime && <Regime voyageur={jeSuis} uid={uid} onSave={r => onRegime(moi, r)} onClose={() => setRegime(false)} />}
    </section>
  )
}

// La roue des corvées : trip.corvees = { liste: [{ id, nom }], tours: [{ id, date, corvee, vid, fait }] }

// ─── corvees ────────────────────────────────────────────────────────────

export const corveesDe = t => ({ liste: t?.corvees?.liste || [], tours: t?.corvees?.tours || [] })

// Ce que chacun a déjà pris, rapporté à ses jours sur place : celui qui reste deux jours en fait moins
const charge = (v, tours, trip) => tours.filter(t => t.vid === v.id).length / Math.max(1, datesOf(v, trip).length)
// Ceux sur qui la roue peut tomber ce jour-là : les présents qui en ont fait le moins, et si possible pas deux corvées le même jour
export function candidats(trip, date, tours) {
  const la = (trip.voyageurs || []).filter(v => isThere(v, date, trip)), libres = la.filter(v => !tours.some(t => t.date === date && t.vid === v.id)), l = libres.length ? libres : la
  const min = Math.min(...l.map(v => charge(v, tours, trip)))
  return l.filter(v => charge(v, tours, trip) <= min + 1e-9)
}
export function tire(trip, date, tours, hasard = Math.random) {
  const l = candidats(trip, date, tours)
  return l[Math.floor(hasard() * l.length)] || null
}
// Remplit les jours qui n'ont encore personne
export function repartit(trip, dates, hasard) {
  const { liste, tours } = corveesDe(trip), tout = [...tours]
  for (const date of dates) for (const c of liste) {
    if (tout.some(t => t.date === date && t.corvee === c.id)) continue
    const v = tire(trip, date, tout, hasard)
    if (v) tout.push({ id: genId('tour'), date, corvee: c.id, vid: v.id, fait: false })
  }
  return tout
}
export const corveesDu = (trip, date, moi) => { const { liste, tours } = corveesDe(trip); return tours.filter(t => t.date === date).map(t => [liste.find(c => c.id === t.corvee)?.nom, t.vid === moi ? 'toi' : trip.voyageurs?.find(v => v.id === t.vid)?.name]).filter(([a, b]) => a && b).map(([a, b]) => `${a} : ${b}`) }

// ─── Corvees ───────────────────────────────────────────────────────────

const CORVEES = ['Vaisselle', 'Mettre la table', 'Poubelles', 'Ménage', 'Petit-déjeuner', 'Aller au pain']
const TEINTES = [['#d13f1f', '#fff'], ['#ffc552', '#1d1838'], ['#1d1838', '#fff'], ['#bfe0f3', '#1d1838'], ['#fff', '#1d1838']]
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

// Un jour à la fois : on glisse d'une journée à l'autre, et le petit train suit le doigt sur la ligne des jours
function Quai({ jours, vise, faits, children }) {
  const pages = useRef(null), ligne = useRef(null), pret = useRef(false), [ici, setIci] = useState(0)
  const va = (i, doux) => { const p = pages.current; p.scrollTo({ left: i * p.clientWidth, behavior: doux && !calme() ? 'smooth' : 'instant' }) }
  const suit = () => {
    const p = pages.current, l = ligne.current, x = p.scrollLeft / (p.clientWidth || 1), pas = l.scrollWidth / jours.length
    l.style.setProperty('--x', x); l.scrollLeft = (x + .5) * pas - l.clientWidth / 2; setIci(Math.min(jours.length - 1, Math.round(x)))
  }
  useEffect(() => { const i = jours.findIndex(d => d >= vise); va(i < 0 ? jours.length - 1 : i, pret.current); pret.current = true; suit() }, [vise, jours.length])
  return (
    <div className="q9-navette" style={{ '--n': jours.length }}>
      <div className="q9-navette-ligne" ref={ligne}><div>{jours.map((d, i) => <button key={d} className={faits[i] ? 'fait' : undefined} aria-label={jourNumero(d)} aria-current={i === ici ? 'date' : undefined} onClick={() => va(i, true)}><span>{jourSemaine(d).slice(0, 3)} {Number(d.slice(8))}</span></button>)}<i /></div></div>
      <div className="q9-navette-pages" ref={pages} onScroll={suit}>{children}</div>
    </div>
  )
}

// La roue tombe seulement sur ceux qui en ont fait le moins : le hasard reste, l'injustice non
export function Corvees({ trip, moi, lecture, onChange }) {
  const today = getTodayStr(), dates = tripDates(trip), gens = trip.voyageurs || [], { liste, tours } = corveesDe(trip)
  const aVenir = dates.filter(d => d >= today)
  const [texte, setTexte] = useState(''), [corvee, setCorvee] = useState(''), [jour, setJour] = useState(''), [angle, setAngle] = useState(0), [tourne, setTourne] = useState(false), [dit, setDit] = useState('')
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
    fini.current = () => { fini.current = null; setJour(j); change(x => ({ ...x, tours: [...x.tours.filter(t => !(t.date === j && t.corvee === c.id)), { id: genId('tour'), date: j, corvee: c.id, vid: v.id, fait: false }] })) }
    setDit(''); setTourne(true); setAngle(a => a - (a % 360) + (calme() ? 0 : 360 * 5) + vise)
    attente.current = setTimeout(() => { setTourne(false); fini.current?.(); setDit(v.id === moi ? `C'est pour toi : ${c.nom.toLowerCase()}, ${jourNumero(j).toLowerCase()}.` : `${v.name} s'en occupe : ${c.nom.toLowerCase()}, ${jourNumero(j).toLowerCase()}.`) }, calme() ? 50 : 3300)
  }
  const reste = aVenir.reduce((s, d) => s + liste.filter(x => !tours.some(t => t.date === d && t.corvee === x.id)).length, 0)
  const vus = [...tours].filter(t => liste.some(x => x.id === t.corvee) && gens.some(v => v.id === t.vid)), jours = [...new Set(vus.map(t => t.date))].sort()
  return (
    <section className="q9-bleu" id="corvees"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>La roue des corvées</h2>
        <p>{!liste.length ? 'Choisissez les corvées, la roue choisit la personne. Celui qui en a fait le moins passe en premier, selon ses jours sur place.' : 'Elle tombe sur ceux qui en ont fait le moins, selon leurs jours sur place.'}</p>
        {!lecture && aVenir.length > 0 && <div className="q9-idees">{CORVEES.filter(t => !deja.has(t.toLowerCase())).slice(0, liste.length ? 3 : 6).map(t => <button key={t} onClick={() => ajoute(t)}>+ {t}</button>)}</div>}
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
        {!lecture && aVenir.length > 0 && <form className="q9-envie" onSubmit={e => { e.preventDefault(); ajoute(texte) }}><input name="q9-une-autre-corvee" aria-label="Une autre corvée" maxLength={40} value={texte} onChange={e => setTexte(e.target.value)} placeholder="Rentrer du bois" /><button className="q9-btn q9-jaune">Ajouter</button></form>}
        {liste.length > 0 && !lecture && aVenir.length > 0 && <ul className="q9-groupe q9-corvees-liste">{liste.map(x => <li key={x.id}><span><b>{x.nom}</b></span><button className="q9-lien" aria-label={`Supprimer ${x.nom}`} onClick={() => annulable(`« ${x.nom} » supprimé`, () => change(y => ({ liste: y.liste.filter(z => z.id !== x.id), tours: y.tours.filter(t => t.corvee !== x.id) })))}>Supprimer</button></li>)}</ul>}
        {jours.length > 0 && <Quai jours={jours} vise={jour || today} faits={jours.map(d => vus.every(t => t.date !== d || t.fait))}>{jours.map(d => (
          <div key={d} className="q9-corvees-jour"><h3>{jourNumero(d)}</h3>
            <ul className="q9-groupe q9-taches">{liste.flatMap(x => vus.filter(t => t.date === d && t.corvee === x.id).map(t => (
              <li key={t.id} data-ligne={t.id} className={t.fait ? 'faite' : undefined}><Coche on={t.fait} onChange={fait => !lecture && change(y => ({ ...y, tours: y.tours.map(z => (z.id === t.id ? { ...z, fait } : z)) }))}><b>{x.nom}</b><small>{nom(t.vid)}</small></Coche>
                {!lecture && <Menu nom={`${x.nom}, ${jourNumero(d)}`} actions={[
                  ...gens.filter(v => v.id !== t.vid && isThere(v, d, trip)).slice(0, 8).map(v => [v.id === moi ? 'Je le prends' : `Donner à ${v.name}`, () => change(y => ({ ...y, tours: y.tours.map(z => (z.id === t.id ? { ...z, vid: v.id } : z)) })), 'compte']),
                  ['Enlever', () => annulable('Corvée enlevée', () => change(y => ({ ...y, tours: y.tours.filter(z => z.id !== t.id) }))), 'corbeille']]} />}</li>
            )))}</ul></div>
        ))}</Quai>}
        {tours.length > 0 && <p className="q9-corvees-total">{gens.map(v => { const n = tours.filter(t => t.vid === v.id).length; return `${v.id === moi ? 'Toi' : v.name} ${n}` }).join(', ')}.</p>}
        {!jours.length && !liste.length && <p className="q9-vide-liste">Aucune corvée pour l'instant.</p>}
      </div>
    </div></section>
  )
}

// ─── voitures ───────────────────────────────────────────────────────────

// Les voitures : trip.voitures = [{ id, vid (qui conduit), sens, date, heure, lieu, places, passagers: [{ vid, ou }] }]
export const SENS = [['aller', "À l'aller"], ['retour', 'Au retour'], ['autre', 'Pendant le séjour']]
export const nomSens = s => SENS.find(([id]) => id === s)?.[1] || SENS[2][1]
export const placesLibres = v => Math.max(0, (+v.places || 0) - (v.passagers || []).length)
export const aBord = v => [v.vid, ...(v.passagers || []).map(p => p.vid)]
export const rangeVoitures = l => [...(l || [])].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.heure || '99').localeCompare(b.heure || '99'))
// Ceux qui n'ont pas de place, pour un trajet où quelqu'un prend sa voiture
export function sansPlace(trip, sens) {
  const l = (trip.voitures || []).filter(v => v.sens === sens)
  return l.length ? (trip.voyageurs || []).filter(v => !l.some(c => aBord(c).includes(v.id))) : []
}
export const voituresDu = (trip, date, moi) => rangeVoitures((trip.voitures || []).filter(v => v.date === date && aBord(v).includes(moi))).map(v => {
  const nom = trip.voyageurs?.find(x => x.id === v.vid)?.name, ou = v.passagers?.find(p => p.vid === moi)?.ou
  return `${v.vid === moi ? 'Tu conduis' : `En voiture avec ${nom || 'un ami'}`}${v.heure ? `, départ à ${v.heure}` : ''}${ou ? `, on te prend à : ${ou}` : v.lieu ? `, depuis ${v.lieu}` : ''}`
})

// ─── Voitures ──────────────────────────────────────────────────────────

function UneVoiture({ trip, moi, voiture, onSave, onClose }) {
  const [v, setV] = useState({ passagers: [], places: 3, heure: '', lieu: '', ...voiture }), [retour, setRetour] = useState(false)
  const change = c => setV(x => ({ ...x, ...c })), gens = trip.voyageurs || [], dates = tripDates(trip)
  const jourDe = (sens, vid) => { const l = datesOf(gens.find(x => x.id === vid) || {}, trip); return (sens === 'retour' ? l.at(-1) : l[0]) || '' }
  const monte = id => change({ passagers: v.passagers.some(p => p.vid === id) ? v.passagers.filter(p => p.vid !== id) : [...v.passagers, { vid: id, ou: '' }] })
  const enregistre = e => {
    e.preventDefault()
    if (v.passagers.length > +v.places) return avertir(`Il y a ${v.passagers.length} passagers pour ${v.places} place${+v.places > 1 ? 's' : ''}.`)
    const propre = { ...v, places: +v.places, lieu: v.lieu.trim(), passagers: v.passagers.map(p => ({ ...p, ou: (p.ou || '').trim() })) }
    onSave(propre, retour && v.sens === 'aller' ? { ...propre, sens: 'retour', date: jourDe('retour', v.vid), heure: '', lieu: '', passagers: propre.passagers.map(p => ({ ...p, ou: '' })) } : null)
  }
  return (
    <Fenetre titre={voiture.id ? 'Modifier la voiture' : 'Une voiture'} onClose={onClose} fermer="Annuler">
      <form onSubmit={enregistre}>
        <div className="form-row">
          <div className="form-group"><label htmlFor="voit-qui">Qui conduit ?</label><Choix id="voit-qui" etiquette="Qui conduit" value={v.vid} onChange={e => change({ vid: e.target.value, passagers: v.passagers.filter(p => p.vid !== e.target.value) })}>{gens.map(x => <option key={x.id} value={x.id}>{x.id === moi ? 'Moi' : x.name}</option>)}</Choix></div>
          <div className="form-group"><label htmlFor="voit-places">Places pour les autres</label><Choix id="voit-places" etiquette="Places" value={v.places} onChange={e => change({ places: e.target.value })}>{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n}</option>)}</Choix></div>
        </div>
        <div className="form-group"><label htmlFor="voit-sens">Quel trajet ?</label><Choix id="voit-sens" etiquette="Trajet" value={v.sens} onChange={e => change({ sens: e.target.value, ...(e.target.value !== 'autre' && { date: jourDe(e.target.value, v.vid) }) })}>{SENS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</Choix></div>
        <div className="form-row">
          {dates.length > 0 && <div className="form-group"><label htmlFor="voit-jour">Quel jour ?</label><Choix id="voit-jour" etiquette="Jour" value={v.date} onChange={e => change({ date: e.target.value })}>{dates.map(d => <option key={d} value={d}>{jourNumero(d)}</option>)}</Choix></div>}
          <div className="form-group"><label htmlFor="voit-heure">Départ à</label><ChampHeure id="voit-heure" etiquette="Heure du départ" value={v.heure} onChange={e => change({ heure: e.target.value })} /></div>
        </div>
        <div className="form-group"><label htmlFor="voit-lieu">D'où part la voiture ?</label><input id="voit-lieu" maxLength={100} value={v.lieu} onChange={e => change({ lieu: e.target.value })} placeholder="Gare de Lyon, côté parking" /></div>
        {gens.length > 1 && <div className="form-group"><label>Qui monte ?</label><div className="q9-onglets petit" role="group" aria-label="Qui monte">{gens.filter(x => x.id !== v.vid).map(x => <button type="button" key={x.id} aria-pressed={v.passagers.some(p => p.vid === x.id)} onClick={() => monte(x.id)}>{x.id === moi ? 'Moi' : x.name}</button>)}</div>
          <small>{v.passagers.length < +v.places ? 'Les autres peuvent aussi monter eux-mêmes.' : v.passagers.length > +v.places ? 'Il n\'y a pas assez de places.' : 'La voiture est pleine.'}</small></div>}
        {v.passagers.map(p => <div className="form-group" key={p.vid}><label htmlFor={`voit-${p.vid}`}>{p.vid === moi ? 'Où te prendre ?' : `Où prendre ${gens.find(x => x.id === p.vid)?.name} ?`} (facultatif)</label><input id={`voit-${p.vid}`} maxLength={100} value={p.ou} onChange={e => change({ passagers: v.passagers.map(x => (x.vid === p.vid ? { ...x, ou: e.target.value } : x)) })} placeholder="Au départ" /></div>)}
        {!voiture.id && v.sens === 'aller' && dates.length > 1 && <div className="form-group"><Coche on={retour} onChange={setRetour}>Créer aussi le retour</Coche></div>}
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}

function Monter({ depart, nom, onSave, onClose }) {
  const [ou, setOu] = useState(depart)
  return (
    <Fenetre titre={`Dans la voiture de ${nom}`} onClose={onClose} fermer="Annuler">
      <form onSubmit={e => { e.preventDefault(); onSave(ou.trim()) }}>
        <div className="form-group"><label htmlFor="monter-ou">Où te prendre ? (facultatif)</label><input id="monter-ou" maxLength={100} value={ou} onChange={e => setOu(e.target.value)} placeholder="Laisse vide si tu viens au départ" /></div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>C'est noté</button>
      </form>
    </Fenetre>
  )
}

function Essence({ voiture, nom, moi, onSave, onClose }) {
  const [montant, setMontant] = useState(''), [avec, setAvec] = useState(true)
  const l = avec ? aBord(voiture) : voiture.passagers.map(p => p.vid), somme = nombreDe(montant)
  return (
    <Fenetre titre="Partager l'essence" onClose={onClose} fermer="Annuler">
      <form onSubmit={e => { e.preventDefault(); if (!(somme > 0)) return avertir('Il manque la somme'); onSave(cents(somme), l) }}>
        <div className="form-group"><label htmlFor="essence">Essence et péages, en euros</label><input id="essence" inputMode="decimal" maxLength={9} value={montant} onChange={e => setMontant(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="45" /></div>
        <div className="form-group"><Coche on={avec} onChange={setAvec}>{voiture.vid === moi ? 'Je paie ma part aussi' : `${nom} paie sa part aussi`}</Coche></div>
        <p style={{ marginBottom: '1rem' }}>{somme > 0 ? `${prix(somme / l.length, 2)} par personne, à ${l.length}.` : `Partagé entre ${l.length} personne${l.length > 1 ? 's' : ''}.`} La dépense est notée comme payée par {voiture.vid === moi ? 'toi' : nom}.</p>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Ajouter au budget</button>
      </form>
    </Fenetre>
  )
}

// Qui conduit, qui monte avec qui, et l'essence partagée
export function Voitures({ trip, moi, lecture, onChange, onDepense }) {
  const [ouvert, setOuvert] = useState(null) // ['voiture' | 'monter' | 'essence', voiture]
  const gens = trip.voyageurs || [], nom = id => gens.find(v => v.id === id)?.name || 'un voyageur', l = rangeVoitures((trip.voitures || []).filter(v => gens.some(x => x.id === v.vid)))
  if (gens.length < 2) return null
  const maj = (id, fn) => onChange(t => ({ voitures: (t.voitures || []).map(v => (v.id === id ? { ...v, ...fn(v) } : v)) })), ferme = () => setOuvert(null)
  const fini = !!trip.endDate && trip.endDate < getTodayStr(), mesDates = datesOf(gens.find(v => v.id === moi) || {}, trip)
  const pietons = ['aller', 'retour'].map(s => [s, sansPlace(trip, s)]).filter(([, x]) => x.length)
  const enregistre = (v, retour) => { onChange(t => ({ voitures: v.id ? t.voitures.map(x => (x.id === v.id ? v : x)) : [...(t.voitures || []), { ...v, id: genId('voiture') }, ...(retour ? [{ ...retour, id: genId('voiture') }] : [])] })); ferme() }
  if (fini && !l.length) return null
  return (
    <section className="q9-soleil" id="voitures"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Les voitures</h2>
        <p>{!l.length ? 'Quelqu\'un vient en voiture ? Notez qui conduit, qui monte et où passer le prendre.' : 'Chacun choisit sa place. L\'essence se partage ensuite dans le budget.'}</p>
        {pietons.map(([s, x]) => <p key={s}><b>{nomSens(s)}, sans voiture :</b> {enListe(x.map(v => (v.id === moi ? 'toi' : v.name)))}.</p>)}
        {!lecture && !fini && <div className="q9-actions"><button className="q9-btn q9-jaune" onClick={() => setOuvert(['voiture', { vid: moi, sens: 'aller', date: mesDates[0] || '' }])}>Ajouter une voiture</button></div>}
      </div>
      {l.length > 0 && <div className="q9-voitures">{l.map(v => {
        const monte = v.passagers?.find(p => p.vid === moi), libres = placesLibres(v), autre = l.some(x => x !== v && x.sens === v.sens && x.date === v.date && aBord(x).includes(moi))
        return (
          <article key={v.id} className="q9-carte" data-ligne={v.id}>
            <h3>{v.vid === moi ? 'Ta voiture' : `La voiture de ${nom(v.vid)}`}</h3>
            <p>{cap([nomSens(v.sens).toLowerCase(), v.date && jourCourt(v.date), v.heure && `départ à ${v.heure}`, v.lieu && `depuis ${v.lieu}`].filter(Boolean).join(', ')).replace(/\.$/, '')}.</p>
            {v.passagers?.length > 0 && <ul>{v.passagers.map(p => <li key={p.vid}><b>{p.vid === moi ? 'Toi' : nom(p.vid)}</b>{p.ou && <small>À prendre : {p.ou}</small>}</li>)}</ul>}
            <p>{libres ? `${libres} place${libres > 1 ? 's' : ''} libre${libres > 1 ? 's' : ''}.` : 'Complet.'}</p>
            {!lecture && <div className="q9-actions">
              {!fini && v.vid !== moi && !monte && !autre && libres > 0 && <button className="q9-btn q9-jaune" onClick={() => setOuvert(['monter', v])}>Je monte</button>}
              {!fini && monte && <><button className="q9-lien" onClick={() => setOuvert(['monter', v])}>{monte.ou ? 'Changer le lieu' : 'Où me prendre'}</button><button className="q9-lien" onClick={() => annulable('Tu es descendu de la voiture', () => maj(v.id, x => ({ passagers: x.passagers.filter(p => p.vid !== moi) })))}>Je descends</button></>}
              {v.passagers?.length > 0 && <button className="q9-btn" onClick={() => setOuvert(['essence', v])}>Partager l'essence</button>}
              <Menu nom={`Voiture de ${nom(v.vid)}`} actions={[['Modifier', () => setOuvert(['voiture', v]), 'crayon'], ['Supprimer', () => annulable('Voiture supprimée', () => onChange(t => ({ voitures: t.voitures.filter(x => x.id !== v.id) }))), 'corbeille']]} />
            </div>}
          </article>
        )
      })}</div>}
    </div>
      {ouvert?.[0] === 'voiture' && <UneVoiture trip={trip} moi={moi} voiture={ouvert[1]} onSave={enregistre} onClose={ferme} />}
      {ouvert?.[0] === 'monter' && <Monter nom={nom(ouvert[1].vid)} depart={ouvert[1].passagers?.find(p => p.vid === moi)?.ou || ''} onClose={ferme}
        onSave={ou => {
          // Quelqu'un a pu prendre la dernière place pendant que la fenêtre était ouverte
          const v = trip.voitures?.find(x => x.id === ouvert[1].id), la = v?.passagers?.some(p => p.vid === moi)
          if (!v || (!la && !placesLibres(v))) avertir('La dernière place vient d\'être prise.')
          else maj(v.id, x => ({ passagers: la ? x.passagers.map(p => (p.vid === moi ? { ...p, ou } : p)) : [...(x.passagers || []), { vid: moi, ou }] }))
          ferme()
        }} />}
      {ouvert?.[0] === 'essence' && <Essence voiture={ouvert[1]} nom={nom(ouvert[1].vid)} moi={moi} onClose={ferme} onSave={(amount, participants) => { const v = ouvert[1]; onDepense({ label: `Essence, voiture de ${nom(v.vid)}`, amount, category: 'transport', type: 'common', payerId: v.vid, participants, date: v.date || '' }); ferme() }} />}
    </section>
  )
}

// ─── Courses ───────────────────────────────────────────────────────────

const A_ACHETER = ['Pâtes', 'Pain', 'Fromage', 'Fruits', 'Café', 'Eau', 'Œufs', 'Papier toilette']

// La liste du groupe et mes achats à moi, ensemble : au magasin, on n'en regarde qu'une.
// Un achat « Pour moi » porte `prive: true` et part dans ma partie privée. `prives` : la partie privée est disponible.
export function Courses({ courses, prives, onChange, onBudget }) {
  const [texte, setTexte] = useState('')
  const [moi, setMoi] = useState(false)
  const cle = c => c.texte.toLowerCase(), ici = courses.filter(c => !!c.prive === moi), deja = new Set(ici.map(cle))
  const reste = courses.filter(c => !c.pris), pourMoi = reste.filter(c => c.prive).length, finis = courses.filter(c => c.pris).length
  // « pâtes, pain, 6 œufs » : une ligne chacun
  const ajoute = t => {
    const vus = new Set(deja), neufs = t.split(/[,\n]/).map(x => x.trim().slice(0, 60)).filter(x => x && !vus.has(x.toLowerCase()) && vus.add(x.toLowerCase()))
    if (neufs.length) onChange(c => [...c, ...neufs.map(texte => ({ id: genId('course'), texte, pris: false, ...(moi && { prive: true }) }))])
    setTexte('')
  }
  return (
    <section className="q9-soleil"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Les courses</h2>
        <p>{!courses.length ? 'Une seule liste pour tout le monde. Au magasin, chacun coche ce qu\'il met dans le chariot.' : reste.length ? `Il reste ${reste.length} chose${reste.length > 1 ? 's' : ''} à prendre${pourMoi && pourMoi < reste.length ? `, dont ${pourMoi} pour toi` : ''}.` : 'Tout est dans le chariot.'}</p>
        <div className="q9-idees">{A_ACHETER.filter(i => !ici.some(c => cle(c).includes(i.toLowerCase()))).slice(0, 5).map(i => <button key={i} onClick={() => ajoute(i)}>+ {i}</button>)}</div>
        {finis > 0 && <div className="q9-actions">{!reste.length && <button className="q9-btn q9-jaune" onClick={onBudget}>Noter le ticket au budget</button>}<button className="q9-lien" onClick={() => annulable(finis > 1 ? 'Achats cochés enlevés' : 'Achat coché enlevé', () => onChange(l => l.filter(c => !c.pris)))}>Enlever ce qui est coché</button></div>}
      </div>
      <div className="q9-carte">
        {prives && <div className="q9-themes q9-pour" role="group" aria-label="Pour qui est cet achat">
          {[[false, 'Pour le groupe'], [true, 'Pour moi']].map(([v, t]) => <button key={t} type="button" className="q9-pilule" aria-pressed={moi === v} onClick={() => setMoi(v)}>{t}</button>)}
        </div>}
        <form className="q9-envie" onSubmit={e => { e.preventDefault(); ajoute(texte) }}><input name="q9-champ" aria-label={moi ? 'À acheter pour moi' : 'À acheter'} maxLength={200} value={texte} onChange={e => setTexte(e.target.value)} placeholder={moi ? 'Dentifrice, biscuits' : 'Pâtes, pain, 6 œufs'} /><button className="q9-btn q9-jaune">Ajouter</button></form>
        {moi && <p className="q9-note">Toi seul vois ces achats.</p>}
        <ul className="q9-groupe q9-taches q9-courses">{[...courses].sort((a, b) => a.pris - b.pris).map(c => (
          <li key={c.id} data-ligne={c.id} className={c.pris ? 'faite' : undefined}><Coche on={c.pris} onChange={pris => onChange(l => l.map(x => (x.id === c.id ? { ...x, pris } : x)))}><b>{c.texte}</b>{c.prive ? <small>Pour toi seul</small> : c.plat && <small>Pour : {c.plat}</small>}</Coche>
            <button className="q9-lien" aria-label={`Supprimer ${c.texte}`} onClick={() => annulable(`« ${c.texte} » supprimé`, () => onChange(l => l.filter(x => x.id !== c.id)))}>Supprimer</button></li>
        ))}</ul>
      </div>
    </div></section>
  )
}

// Ce qui s'ajoute au programme d'une journée : les repas, les corvées et les voitures

// ─── aussi ──────────────────────────────────────────────────────────────

export const aussiDu = (trip, date, moi) => [...(OPTIONS.voitures ? voituresDu(trip, date, moi) : []), ...(OPTIONS.repas ? repasDu(trip, date, moi) : []), ...(OPTIONS.corvees ? corveesDu(trip, date, moi) : [])]

// ─── Envies ────────────────────────────────────────────────────────────

// La boîte à envies : des sorties sans date. Chacun poinçonne celles qui lui plaisent, puis la gagnante part dans une journée.
// trip.envies = [{ id, titre, de, votes: { voyageur: true } }], hors du programme : un invité propose et vote même si l'organisateur garde la main.
export function Envies({ trip, moi, lecteur, onChange, onPlace }) {
  const [texte, setTexte] = useState(''), [place, setPlace] = useState(null)
  const gens = trip.voyageurs || [], pour = e => gens.filter(v => e.votes?.[v.id]), chef = gens.some(v => v.id === moi && v.uid && v.uid === trip.ownerUid)
  const l = [...(trip.envies || [])].sort((a, b) => pour(b).length - pour(a).length), max = Math.max(pour(l[0] || {}).length, Math.min(2, gens.length))
  const jours = lecteur ? [] : daysOf(trip).filter(d => d.date >= getTodayStr())
  const change = fn => onChange(t => ({ envies: fn(t.envies || []) }))
  const vote = (id, oui) => change(x => x.map(e => (e.id === id ? { ...e, votes: { ...e.votes, [moi]: oui } } : e)))
  const propose = e => {
    e.preventDefault()
    const titre = cap(texte.trim()), deja = l.find(x => x.titre.toLowerCase() === titre.toLowerCase())
    if (!titre) return
    setTexte('')
    if (deja) { vote(deja.id, true); return avertir('Cette idée est déjà dans la boîte : ton poinçon est ajouté.') }
    change(x => [...x, { id: genId('envie'), titre, de: moi, votes: { [moi]: true } }])
  }
  const pose = d => {
    setPlace(null)
    annulable(`« ${place.titre} » est au planning, ${jourNumero(d.date).toLowerCase()}.`, () => {
      onPlace(d.id, { title: place.titre, subtitle: '', type: 'autre', emoji: '📌', difficulty: 'facile', startTime: '', endTime: '', lieu: '', price: '', desc: '', tip: '', gear: [], links: [], features: [] })
      change(x => x.filter(e => e.id !== place.id))
    })
  }
  return (
    <section className="q9-rouge" id="envies"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>La boîte à envies</h2>
        <p>{gens.length > 1 ? 'Une idée de sortie, sans date. Chacun poinçonne celles qui lui plaisent, et la gagnante trouve sa journée.' : 'Une idée de sortie, sans date. Garde-la ici, puis donne-lui une journée.'}</p>
        <form className="q9-envie" onSubmit={propose}><input name="q9-une-envie" aria-label="Une idée de sortie" maxLength={80} value={texte} onChange={e => setTexte(e.target.value)} placeholder="Faire de la luge" /><button className="q9-btn q9-jaune">Proposer</button></form>
      </div>
      <ul className="q9-tickets-envies">{l.map(e => {
        const oui = !!e.votes?.[moi], qui = pour(e), tete = qui.length === max, auteur = e.de === moi ? 'Ton idée' : gens.some(v => v.id === e.de) && `L'idée de ${gens.find(v => v.id === e.de).name}`
        const actions = [!tete && jours.length > 0 && ['Choisir sa journée', () => setPlace(e), 'planning'], (chef || e.de === moi) && ['Supprimer', () => annulable('Idée supprimée', () => change(x => x.filter(y => y.id !== e.id))), 'corbeille']].filter(Boolean)
        return (
          <li key={e.id} data-ligne={e.id}>
            <div>
              {tete && gens.length > 1 && <em>En tête</em>}<b>{e.titre}</b>{auteur && <small>{auteur}</small>}
              <div><span className="q9-trous" role="img" aria-label={qui.length ? `Pour : ${enListe(qui.map(v => (v.id === moi ? 'toi' : v.name)))}` : 'Personne pour l\'instant'}>{(gens.length > 8 ? qui : gens).map(v => <i key={v.id} className={e.votes?.[v.id] ? 'oui' : undefined}>{e.votes?.[v.id] && <Visage v={v} taille={30} />}</i>)}</span>
                {actions.length > 0 && <Menu nom={`Autres actions : ${e.titre}`} actions={actions} />}</div>
            </div>
            <button className="q9-poincon" aria-pressed={oui} aria-label={`${oui ? 'Retirer mon poinçon' : 'Poinçonner'} : ${e.titre}`} onClick={() => vote(e.id, !oui)}><strong>{qui.length}</strong>{oui ? 'Poinçonné' : 'Poinçonner'}</button>
            {tete && jours.length > 0 && <button className="q9-btn q9-jaune" onClick={() => setPlace(e)}>Choisir sa journée</button>}
          </li>
        )
      })}</ul>
    </div>
      {place && <Fenetre titre={place.titre} onClose={() => setPlace(null)} fermer="Annuler"><p>Dans quelle journée ?</p>
        <ul className="q9-jours-envie">{jours.map(d => <li key={d.id}><span><b>{jourNumero(d.date)}</b><small>{(d.activities || []).filter(a => meConcerne(a, moi) && !a.skipped).map(a => a.title).join(', ') || 'Rien de prévu'}</small></span><button className="q9-btn q9-jaune" aria-label={`Ici, ${jourNumero(d.date)}`} onClick={() => pose(d)}>Ici</button></li>)}</ul></Fenetre>}
    </section>
  )
}
