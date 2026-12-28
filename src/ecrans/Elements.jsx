import { useRef, useState, useLayoutEffect, useEffect, Children, isValidElement, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { branche, avertir } from '../utils/dire'
import { OPTIONS } from '../options'
import { EN, changeLangue } from '../langue'
import { lis, retiens, jourNumero } from '../utils/base'
import { daysOf } from '../utils/sejour'

// ─── Icon ──────────────────────────────────────────────────────────────

// Icônes au trait de la navigation (même épaisseur, prennent la couleur du texte)
const P = {
  dashboard: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z',
  planning: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM4 11h16M8 3v5M16 3v5',
  infos: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  budget: 'M4 7h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h12M20 11h-4a2 2 0 0 0 0 4h4',
  valise: 'M5 8h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM9 8V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M8 8v12M16 8v12',
  sac: 'M6 11a6 6 0 0 1 12 0v8a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1ZM9.500 5.500V4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.500M9 15h6v5H9ZM9.500 10h5',
  ai: 'M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800ZM18.500 15.500l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8Z',
  voyageurs: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM3 20c0-3.500 2.500-6 6-6s6 2.500 6 6M15.500 4.300a3.500 3.500 0 0 1 0 6.400M17.500 14.500c2.200.8 3.500 2.900 3.500 5.500',
  globalbudget: 'M4 20h16M6 20v-6M11 20V9M16 20V5',
  faq: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.500 9.500a2.500 2.500 0 1 1 3.600 2.300c-.8.400-1.100.9-1.100 1.700M12 16.800v.1',
  admin: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  carnet: 'M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4ZM14 6v3M14 11v2M14 15v3',
  compte: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.500-7 8-7s8 3 8 7',
  sortie: 'M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M14 8l4 4-4 4M18 12H9',
  plus: 'M5 12h.1M12 12h.1M19 12h.1',
  chercher: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM15.5 15.5 21 21',
  gauche: 'M14.500 5 8 12l6.500 7', droite: 'M9.500 5 16 12l-6.500 7', bas: 'M5 9l7 7 7-7',
  ajout: 'M12 5v14M5 12h14', moins: 'M5 12h14', croix: 'M6 6l12 12M18 6 6 18', valide: 'M4.500 12.500 10 18 19.500 7',
  alerte: 'M12 4 3 20h18ZM12 10v5M12 17.500v.1',
  heure: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.500 2',
  corbeille: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  crayon: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19ZM13.500 7l3.500 3.500',
  echange: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  separer: 'M12 21v-8M12 13 6 6M12 13l6-7M6 10V6h4M18 10V6h-4', copier: 'M9 9h11v11H9ZM15 9V4H4v11h5',
  distance: 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7',
  monte: 'M3 19 10 7l4 6 2-3 5 9Z', prix: 'M18 6.500A7 7 0 1 0 18 17.500M4 10.500h9M4 13.500h9',
  vetements: 'M8 4 3 7.500 5.500 11 7 10v10h10V10l1.500 1L21 7.500 16 4c-1 2-7 2-8 0Z',
  toilette: 'M8 10h8v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1ZM10 10V7h4v3M12 7V4h4M8 14h8',
  tech: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM10.500 18h3',
  rando: 'M6 4h6v8l7 3a2 2 0 0 1 1 2v2H5V6a2 2 0 0 1 1-2ZM5 16h15M9 8h3',
  nourriture: 'M12 8c-2-2-7-1.500-7 4 0 5 3 9 5 9 1 0 1-.500 2-.500s1 .500 2 .500c2 0 5-4 5-9 0-5.500-5-6-7-4ZM12 8c0-2 1-4 3-5',
  autre: 'M4 8l8-4 8 4v9l-8 4-8-4ZM4 8l8 4 8-4M12 12v9',
}
export function Icon({ name, size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'plus' ? 3.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', display: 'block' }}>
      <path d={P[name]} />
    </svg>
  )
}

// ─── Champs ────────────────────────────────────────────────────────────

// Les champs dessinés pour Wagon 9 : date, heure, liste, case à cocher.
// Ils s'utilisent comme les champs du navigateur : `value`, et `onChange({ target: { value } })`.

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const jour = v => new Date(v + 'T12:00:00')
const plus = (v, n) => { const d = jour(v); d.setDate(d.getDate() + n); return iso(d) }
const maj = t => t[0].toUpperCase() + t.slice(1)
const MOIS = Array.from({ length: 12 }, (_, m) => new Date(2027, m, 1).toLocaleDateString('fr-FR', { month: 'long' }))
const donne = (onChange, value) => onChange?.({ target: { value } })

// Panneau ouvert sous un champ. Sur téléphone, il arrive du bas de l'écran.
export function Volet({ ancre, onClose, titre, className = '', large, children }) {
  const ref = useRef(null)
  const [pos, setPos] = useState(null)
  const ferme = useRef(onClose)
  ferme.current = onClose
  useLayoutEffect(() => {
    const place = () => {
      const a = ancre.current?.getBoundingClientRect(), v = ref.current
      if (!a || !v || innerWidth <= 640) return setPos({})
      const l = large ? Math.max(a.width, 220) : v.offsetWidth, h = v.offsetHeight
      const dessous = a.bottom + 6 + h <= innerHeight - 8 || a.top - 6 - h < 8
      setPos({ left: Math.max(8, Math.min(a.left, innerWidth - l - 8)), top: Math.max(8, Math.min(dessous ? a.bottom + 6 : a.top - 6 - h, innerHeight - h - 8)), width: large ? l : undefined })
    }
    place()
    addEventListener('resize', place)
    return () => removeEventListener('resize', place)
  }, [ancre, large])
  useEffect(() => {
    const retour = ancre.current
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); ferme.current() } }
    document.addEventListener('keydown', touche, true)
    return () => { document.removeEventListener('keydown', touche, true); retour?.focus({ preventScroll: true }) }
  }, [ancre])
  // Tab reste dans le panneau
  const tab = e => {
    if (e.key !== 'Tab') return
    const l = [...ref.current.querySelectorAll('button:not(:disabled):not([tabindex="-1"]), input')]
    if (!l.length) return
    const bord = e.shiftKey ? l[0] : l.at(-1)
    if (document.activeElement === bord || !ref.current.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? l.at(-1) : l[0]).focus() }
  }
  return createPortal(
    <div className="q9-voile" onMouseDown={e => e.target === e.currentTarget && e.preventDefault()} onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} className={`q9-volet ${className}`} role="dialog" aria-label={titre} onKeyDown={tab} style={{ ...pos, visibility: pos ? undefined : 'hidden' }}>{children}</div>
    </div>, document.body)
}

function Calendrier({ value, onChoix, du, au, ouvre }) {
  const auj = iso(new Date())
  const [vise, setVise] = useState(value || ouvre || auj) // le jour visé au clavier
  const [mois, setMois] = useState(false)
  const grille = useRef(null)
  const d = jour(vise), an = d.getFullYear(), m = d.getMonth()
  const debut = plus(iso(new Date(an, m, 1, 12)), -((new Date(an, m, 1).getDay() + 6) % 7))
  const jours = Array.from({ length: 42 }, (_, i) => plus(debut, i)).filter((_, i, l) => i < 35 || jour(l[35]).getMonth() === m)
  const change = n => setVise(iso(new Date(an, m + n, Math.min(d.getDate(), new Date(an, m + n + 1, 0).getDate()), 12)))
  useEffect(() => { if (!mois) grille.current?.querySelector('[tabindex="0"]')?.focus({ preventScroll: true }) }, [vise, mois])
  const touche = e => {
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
    if (n) { e.preventDefault(); setVise(plus(vise, n)) }
    if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); change(e.key === 'PageUp' ? -1 : 1) }
  }
  const a = du || value, b = au || value // la ligne relie l'arrivée et le départ
  return (
    <div className="q9-calendrier">
      <div className="q9-cal-tete">
        <button type="button" aria-label={mois ? 'Année précédente' : 'Mois précédent'} onClick={() => change(mois ? -12 : -1)}><Icon name="gauche" /></button>
        <button type="button" className="q9-cal-mois" aria-expanded={mois} onClick={() => setMois(o => !o)}><span aria-live="polite">{mois ? an : `${maj(MOIS[m])} ${an}`}</span></button>
        <button type="button" aria-label={mois ? 'Année suivante' : 'Mois suivant'} onClick={() => change(mois ? 12 : 1)}><Icon name="droite" /></button>
      </div>
      {mois ? (
        <div className="q9-cal-liste">{MOIS.map((nom, i) => <button type="button" key={nom} aria-pressed={i === m} onClick={() => { change(i - m); setMois(false) }}>{maj(nom)}</button>)}</div>
      ) : (
        <>
          <div className="q9-cal-sem" aria-hidden="true">{['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map(s => <span key={s}>{s}</span>)}</div>
          <div className="q9-cal-jours" ref={grille} onKeyDown={touche}>
            {jours.map(j => {
              const sur = a && b && a < b && j >= a && j <= b
              return (
                <button type="button" key={j} tabIndex={j === vise ? 0 : -1} aria-pressed={j === value} aria-current={j === auj ? 'date' : undefined}
                  aria-label={jour(j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                  className={[jour(j).getMonth() !== m && 'autre', sur && 'ligne', sur && j === a && 'depart', sur && j === b && 'terminus', (j === a || j === b) && 'arret'].filter(Boolean).join(' ')}
                  onClick={() => onChoix(j)}><span>{jour(j).getDate()}</span></button>
              )
            })}
          </div>
        </>
      )}
      <div className="q9-cal-pied">
        {value ? <button type="button" className="q9-lien" onClick={() => onChoix('')}>Effacer</button> : <i />}
        <button type="button" className="q9-lien" onClick={() => onChoix(auj)}>Aujourd'hui</button>
      </div>
    </div>
  )
}

// `du` et `au` : début et fin du séjour, pour voir la durée dans le calendrier. `ouvre` : mois montré si rien n'est choisi.
export function ChampDate({ id, name, value, onChange, du, au, ouvre, vide = 'Choisir une date', etiquette }) {
  const [libre, setLibre] = useState('')
  const [ouvert, setOuvert] = useState(false)
  const ref = useRef(null)
  const v = value ?? libre
  const texte = v && jour(v).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  return (
    <>
      <button type="button" ref={ref} id={id} className={`q9-saisie${v ? '' : ' vide'}`} data-date={v || ''} aria-haspopup="dialog" aria-expanded={ouvert} aria-label={etiquette && `${etiquette} : ${texte || vide}`} onClick={() => setOuvert(true)}>
        <Icon name="planning" /><span>{texte ? maj(texte) : vide}</span>
      </button>
      {name && <input type="hidden" name={name} value={v || ''} />}
      {ouvert && (
        <Volet ancre={ref} titre={etiquette || 'Choisir une date'} onClose={() => setOuvert(false)}>
          <Calendrier value={v} du={du} au={au} ouvre={ouvre} onChoix={j => { setLibre(j); donne(onChange, j); setOuvert(false) }} />
        </Volet>
      )}
    </>
  )
}

// « 8h30 », « 830 », « 8 » ou « 08:30 » deviennent 08:30
export const lisHeure = t => {
  const m = /^\s*(\d{1,2})\s*(?:[:hH.]\s*(\d{1,2})?|(\d{2}))?\s*$/.exec(t)
  if (!m) return ''
  const h = +m[1], mn = +(m[2] || m[3] || 0)
  return h < 24 && mn < 60 ? `${String(h).padStart(2, '0')}:${String(mn).padStart(2, '0')}` : ''
}

export function ChampHeure({ id, value, onChange, etiquette }) {
  const [texte, setTexte] = useState(null) // en cours de frappe
  const [ouvert, setOuvert] = useState(false)
  const [heure, setHeure] = useState('')
  const ref = useRef(null)
  const [h, mn] = (value || '').split(':')
  const minutes = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'))
  const ferme = () => { setOuvert(false); setHeure('') }
  return (
    <div className="q9-heure" ref={ref} tabIndex={-1}>
      <input id={id} inputMode="numeric" autoComplete="off" aria-label={etiquette} placeholder="8h30" value={texte ?? value ?? ''}
        onChange={e => { setTexte(e.target.value); const v = lisHeure(e.target.value); if (v || !e.target.value.trim()) donne(onChange, v) }} onBlur={() => setTexte(null)} />
      <button type="button" aria-label={`Choisir l'heure${etiquette ? `, ${etiquette.toLowerCase()}` : ''}`} aria-haspopup="dialog" aria-expanded={ouvert} onClick={() => setOuvert(true)}><Icon name="heure" /></button>
      {ouvert && (
        <Volet ancre={ref} titre={etiquette || "Choisir l'heure"} onClose={ferme} className="q9-horloge">
          <b>Heure</b>
          <div className="q9-cadran">{Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(x => <button type="button" key={x} aria-pressed={x === (heure || h)} onClick={() => { setHeure(x); donne(onChange, `${x}:${mn || '00'}`) }}>{+x}</button>)}</div>
          <b>Minutes</b>
          <div className="q9-cadran">{minutes.map(x => <button type="button" key={x} disabled={!(heure || h)} aria-pressed={!!(heure || h) && x === mn} onClick={() => { donne(onChange, `${heure || h}:${x}`); ferme() }}>{x}</button>)}</div>
          <div className="q9-cal-pied">{value ? <button type="button" className="q9-lien" onClick={() => { donne(onChange, ''); ferme() }}>Effacer</button> : <i />}<button type="button" className="q9-lien" onClick={ferme}>C'est bon</button></div>
        </Volet>
      )}
    </div>
  )
}

const enTexte = n => Children.toArray(n).filter(x => !isValidElement(x)).join('')

// Une liste déroulante. S'écrit comme <select> avec des <option>.
export function Choix({ id, value, onChange, etiquette, children }) {
  const options = Children.toArray(children).filter(isValidElement).map(o => ({ v: String(o.props.value), t: enTexte(o.props.children) }))
  const [ouvert, setOuvert] = useState(false)
  const ref = useRef(null), liste = useRef(null)
  const rang = Math.max(0, options.findIndex(o => o.v === String(value ?? '')))
  useEffect(() => { if (ouvert) requestAnimationFrame(() => liste.current?.children[rang]?.focus()) }, [ouvert]) // eslint-disable-line react-hooks/exhaustive-deps
  const touche = e => {
    const l = [...liste.current.children], i = l.indexOf(document.activeElement)
    const n = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1
      : e.key.length === 1 && e.key !== ' ' ? options.findIndex((o, k) => k !== i && o.t.toLowerCase().startsWith(e.key.toLowerCase())) : null
    if (n !== null) { e.preventDefault(); l[Math.min(l.length - 1, Math.max(0, n))]?.focus() }
  }
  return (
    <>
      <button type="button" ref={ref} id={id} className="q9-saisie q9-deroule" aria-haspopup="listbox" aria-expanded={ouvert} aria-label={etiquette && `${etiquette} : ${options[rang]?.t}`} onClick={() => setOuvert(true)}
        onKeyDown={e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOuvert(true) } }}>
        <span>{options[rang]?.t}</span><Icon name="bas" />
      </button>
      {ouvert && (
        <Volet ancre={ref} large titre={etiquette || 'Choisir'} onClose={() => setOuvert(false)}>
          <div className="q9-options" role="listbox" ref={liste} onKeyDown={touche}>
            {options.map((o, i) => <button type="button" role="option" key={o.v} aria-selected={i === rang} onClick={() => { donne(onChange, o.v); setOuvert(false) }}>{o.t}</button>)}
          </div>
        </Volet>
      )}
    </>
  )
}

export function Coche({ on, onChange, children, className = '' }) {
  return <label className={`q9-coche ${className}`}><input name="q9-checkbox" type="checkbox" checked={!!on} onChange={e => onChange(e.target.checked)} /><span>{children}</span></label>
}

// Un petit menu derrière un bouton « … »
export function Menu({ nom, actions }) {
  const [ouvert, setOuvert] = useState(false)
  const ref = useRef(null)
  return (
    <>
      <button type="button" ref={ref} className="q9-rond" aria-label={nom} aria-haspopup="dialog" aria-expanded={ouvert} onClick={() => setOuvert(true)}><Icon name="plus" /></button>
      {ouvert && (
        <Volet ancre={ref} titre={nom} onClose={() => setOuvert(false)}>
          <div className="q9-options">{actions.filter(Boolean).map(([t, fn, icone]) => <button type="button" key={t} onClick={() => { setOuvert(false); fn() }}><Icon name={icone} />{t}</button>)}</div>
        </Volet>
      )}
    </>
  )
}

// ─── Fenetre ───────────────────────────────────────────────────────────

// Le voile derrière une fenêtre : le toucher ferme la fenêtre
export const Fond = ({ onClose, children }) => <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>{children}</div>

// Fenêtre au centre sur ordinateur, en bas de l'écran sur téléphone
export function Fenetre({ titre, onClose, fermer = 'Fermer', children }) {
  return (
    <Fond onClose={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titre} style={{ maxWidth: 460 }}>
        <h2>{titre}</h2>
        {children}
        <div className="modal-actions"><button className="btn" onClick={onClose}>{fermer}</button></div>
      </div>
    </Fond>
  )
}

// ─── Volets ───────────────────────────────────────────────────────────────

const ETROIT = window.matchMedia('(max-width: 820px)')
const suitEtroit = f => { ETROIT.addEventListener('change', f); return () => ETROIT.removeEventListener('change', f) }
export const useEtroit = () => useSyncExternalStore(suitEtroit, () => ETROIT.matches)

// Sur téléphone, les catégories s'ouvrent et se ferment en défilant. En haut : celle d'avant, refermée, puis le titre de celle qu'on lit.
// En bas : la suivante, fermée jusqu'à ce qu'on arrive dessus. Rien ne change de taille : la page ne saute jamais sous le doigt.
const PLI = 46
// La place prise par la barre du haut et par le menu : il est en bas sur un téléphone, en haut sur une tablette
const libre = () => {
  const [b, v] = ['.q9-barre, .q9-top', '.q9-voie'].map(q => document.querySelector(q)?.getBoundingClientRect() || { top: 0, bottom: 0, height: 0 }), enBas = v.bottom >= innerHeight - 1 && v.top > b.bottom
  return { haut: v.top <= b.bottom + 1 ? Math.max(b.bottom, v.bottom) : b.bottom, bas: enBas ? innerHeight - v.top : 0, arrivee: b.height + (innerWidth <= 700 ? 0 : v.height) }
}
// Les catégories d'une page : ses blocs, les jours du Planning, et les morceaux d'un bloc marqué `data-volets`
const categories = page => [...page.querySelectorAll(':scope > section:not(:has([data-volets])), :scope > .q9-rail > section, [data-volets] > *')].map(s => [s, s.querySelector('h1, h2, h3')])
export function Volets() {
  const etroit = useEtroit(), page = useRef(null), piles = useRef([]), [titres, setTitres] = useState([])
  useEffect(() => {
    if (!etroit) return
    let attend = 0
    const blocs = () => categories(page.current.parentElement)
    const range = () => {
      attend = 0
      const h = innerHeight, { haut, bas } = libre(), l = blocs().map(([s, t]) => [s, t && s.getBoundingClientRect().top, t?.getBoundingClientRect().bottom])
      // Une catégorie s'ouvre quand elle arrive aux deux tiers de l'écran, ou quand la page ne peut plus descendre
      const seuil = scrollY + h > document.documentElement.scrollHeight - 80 ? h : h * .66, assez = h >= 520
      const avecTitre = piles.current.filter(Boolean).length < 2 ? [] : l.flatMap(([, y], i) => (y === null ? [] : [i])), rang = avecTitre.findLastIndex(i => l[i][1] <= haut + PLI * 2), ici = avecTitre[rang], avant = avecTitre[rang - 1]
      const suivante = avecTitre.find(i => l[i][1] > seuil)
      const place = i => {
        if (!assez) return null
        if (i === suivante) return Math.min(l[i][1], h - bas - PLI)
        const pousse = avant === undefined ? 0 : PLI
        if (i === ici) return l[i][2] < haut + pousse + 34 ? haut + pousse : null
        return i === avant ? haut : null
      }
      piles.current.forEach(e => {
        const i = Number(e?.dataset.i)
        if (!l[i]) return
        const y = place(i)
        if (y !== null) e.style.transform = `translateY(${y}px)`
        e.classList.toggle('vu', y !== null); e.classList.toggle('ouvert', y !== null && i !== suivante)
      })
      l.forEach(([s], i) => s.toggleAttribute('data-ferme', assez && l[i][1] !== null && suivante !== undefined && l[i][1] > seuil))
    }
    const bouge = () => { attend ||= requestAnimationFrame(range) }
    const lit = () => {
      const neuf = blocs().flatMap(([s, t], i) => (t ? [{ i, titre: t.textContent, resume: s.dataset.resume || '', style: (c => ({ background: /0\)$/.test(c.backgroundColor) ? '#fff' : c.backgroundColor, color: c.color, '--trou': c.color === 'rgb(255, 255, 255)' ? 'transparent' : '#fff' }))(getComputedStyle(s)), gare: s.classList.contains('q9-journee') }] : []))
      if (neuf.length < 2) neuf.length = 0 // une page d'un seul bloc n'a rien à ouvrir
      setTitres(x => (JSON.stringify(x) === JSON.stringify(neuf) ? x : neuf)); bouge()
    }
    lit()
    const oeil = new MutationObserver(lit), taille = new ResizeObserver(bouge)
    oeil.observe(page.current.parentElement, { childList: true, subtree: true, characterData: true }); taille.observe(page.current.parentElement)
    addEventListener('scroll', bouge, { passive: true }); addEventListener('resize', bouge)
    return () => { cancelAnimationFrame(attend); document.querySelectorAll('[data-ferme]').forEach(s => s.removeAttribute('data-ferme')); oeil.disconnect(); taille.disconnect(); removeEventListener('scroll', bouge); removeEventListener('resize', bouge) }
  }, [etroit])
  useLayoutEffect(() => { dispatchEvent(new Event('scroll')) }, [titres])
  const va = i => { const [s] = categories(page.current.parentElement)[i]; scrollTo({ top: s.getBoundingClientRect().top + scrollY - libre().arrivee + 1, behavior: 'smooth' }) }
  return <><div ref={page} hidden />{etroit && createPortal(<nav className="q9 q9-stries" aria-label="Aller à une partie de la page">{titres.map((t, j) => <button key={t.i} data-i={t.i} ref={e => { piles.current[j] = e }} className={t.gare ? 'gare' : t.titre.length > 27 ? 'long' : undefined} style={t.style} onClick={() => va(t.i)}><b>{t.titre}</b><small>{t.resume}</small></button>)}</nav>, document.body)}</>
}

// ─── Logo ──────────────────────────────────────────────────────────────

// Logo Wagon 9 : le mot + le numéro sur une plaque de voiture
export function Logo({ size = 34, color = '#fff' }) {
  return (
    <span className="q9-logo" role="img" aria-label="Wagon 9" style={{ fontSize: size, color }}>
      <span aria-hidden="true">Wagon</span><b aria-hidden="true">9</b>
    </span>
  )
}

// ─── Annonces ──────────────────────────────────────────────────────────

const VERBES = ['Supprimer', 'Quitter', 'Retirer', 'Refuser', 'Clore', 'Archiver', 'Ajouter', 'Allonger', 'Vider', 'Enregistrer', 'Effacer', 'Confier']

function Question({ q, fin }) {
  const non = useRef(null)
  const coupe = q.message.search(/\?/) + 1
  const titre = coupe ? q.message.slice(0, coupe) : q.message, suite = coupe ? q.message.slice(coupe).trim() : ''
  const verbe = VERBES.find(v => q.message.toLowerCase().startsWith(v.toLowerCase())) || 'Oui'
  useEffect(() => {
    const avant = document.activeElement
    non.current?.focus()
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); fin(false) } }
    document.addEventListener('keydown', touche, true)
    return () => { document.removeEventListener('keydown', touche, true); avant?.focus?.({ preventScroll: true }) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const tab = e => { if (e.key === 'Tab') { e.preventDefault(); const l = [...e.currentTarget.querySelectorAll('button')]; l[(l.indexOf(document.activeElement) + 1) % l.length].focus() } }
  return (
    <div className="q9-voile sombre" onClick={e => e.target === e.currentTarget && fin(false)}>
      <div className="q9-question" role="alertdialog" aria-modal="true" aria-label={titre} onKeyDown={tab}>
        <h2>{titre}</h2>
        {suite && <p>{suite}</p>}
        <div><button ref={non} className="q9-btn" onClick={() => fin(false)}>{verbe === 'Oui' ? 'Non' : 'Annuler'}</button><button className={`q9-btn ${/Supprimer|Quitter|Retirer|Effacer|Delete|Leave|Remove|Clear|Erase/.test(verbe) ? 'danger' : 'q9-jaune'}`} onClick={() => fin(true)}>{verbe}</button></div>
      </div>
    </div>
  )
}

export function Annonces() {
  const [question, setQuestion] = useState(null)
  const [annonce, setAnnonce] = useState(null)
  useEffect(() => branche(x => (x.reponse ? setQuestion(avant => { avant?.reponse(false); return x }) : setAnnonce(x))), [])
  useEffect(() => { if (!annonce) return; const t = setTimeout(() => setAnnonce(null), (annonce.retour ? 6000 : 3000) + annonce.message.length * 55); return () => clearTimeout(t) }, [annonce])
  return (
    <>
      {question && <Question q={question} fin={r => { question.reponse(r); setQuestion(null) }} />}
      <div className="q9-annonce" role="alert">{annonce && <p key={annonce.id}>{annonce.message}{annonce.retour ? <button onClick={() => { annonce.retour(); setAnnonce(null) }}>Annuler</button> : <button aria-label="Fermer le message" onClick={() => setAnnonce(null)}>OK</button>}</p>}</div>
    </>
  )
}

// ─── Langue ────────────────────────────────────────────────────────────

// L'autre langue du site, écrite dans cette langue : on la reconnaît même sans lire celle qui est affichée
const AUTRE = EN ? 'fr' : 'en'
export function Langue({ className = 'q9-lien' }) {
  if (!OPTIONS.anglais) return null
  return <button type="button" lang={AUTRE} className={className} onClick={() => (navigator.onLine ? changeLangue(AUTRE) : avertir('Il faut du réseau pour changer de langue.'))}>{EN ? 'Lire en français' : 'Read in English'}</button>
}

// ─── Vides ─────────────────────────────────────────────────────────────

const N = '#1d1838'
// Les dessins des pages vides : le quai, la valise ouverte, le ticket à zéro
const DESSINS = {
  quai: <>
    <rect width="372" height="250" fill="#3c87bd" /><circle cx="300" cy="60" r="26" fill="#fff0bf" />
    <path d="M0 145L60 101L100 125L167 67L223 122L275 91L372 145V250H0Z" fill="#8fb3d3" /><path d="M167 67L145 87L160 84L171 91L186 84Z" fill="#fff" /><path d="M0 176Q93 142 186 166T372 162V250H0Z" fill="#5b87ad" />
    <rect y="196" width="372" height="54" fill="#1f4668" /><path d="M0 196H372" stroke="#ffc552" strokeWidth="7" />
    <path d="M60 196V84M60 90H150" stroke={N} strokeWidth="7" /><circle cx="118" cy="116" r="24" fill="#fff" stroke={N} strokeWidth="5" /><path d="M118 116V101M118 116H128" stroke={N} strokeWidth="4" strokeLinecap="round" />
    <path d="M196 172H306M204 172V196M298 172V196M196 150H306" stroke={N} strokeWidth="8" strokeLinecap="round" />
  </>,
  valise: <>
    <rect width="372" height="250" fill="#bfe0f3" /><path d="M70 60Q70 40 90 40H282Q302 40 302 60V130H70Z" fill="#1f4668" /><path d="M86 56H286V130H86Z" fill="#e9f3fa" />
    <path d="M58 130H314V196Q314 212 298 212H74Q58 212 58 196Z" fill="#2a6fa8" /><path d="M158 130Q186 154 214 130" fill="none" stroke={N} strokeWidth="6" /><path d="M104 74H268M104 92H268" stroke="#b7cfe0" strokeWidth="4" strokeDasharray="10 9" />
  </>,
  ticket: <>
    <rect width="372" height="250" fill="#c93a1b" />
    <g className="q9-vide-ticket"><path d="M116 28H256V212L242 204L228 212L214 204L200 212L186 204L172 212L158 204L144 212L130 204L116 212Z" fill="#fff" /><text x="186" y="76" textAnchor="middle" fill={N} fontFamily="'Big Shoulders Display', Impact, sans-serif" fontWeight="800" fontSize="40">0,00 €</text><path d="M138 102H234M138 124H234M138 146H200" stroke="#d6d1e2" strokeWidth="7" strokeLinecap="round" /></g>
  </>,
}

export function Vide({ dessin, titre, children, bouton, onClick }) {
  return (
    <div className="q9-rien">
      <svg viewBox="0 0 372 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{DESSINS[dessin]}</svg>
      <div><h3>{titre}</h3><p>{children}</p>{bouton && <button className="q9-btn q9-jaune" onClick={onClick}>{bouton}</button>}</div>
    </div>
  )
}

// ─── Nouveautes ────────────────────────────────────────────────────────

// « Depuis ta dernière visite » : l'appareil garde un résumé du séjour, et le compare à ce qu'il reçoit en arrivant.
const cle = id => `q9_vu_${id}`

export const resume = t => ({
  g: Object.fromEntries((t.voyageurs || []).map(v => [v.id, v.name])),
  a: Object.fromEntries(daysOf(t).flatMap(d => (d.activities || []).map(a => [a.id, [a.title, d.date, a.startTime || '']]))),
  d: Object.fromEntries((t.expenses || []).filter(e => !e.settled).map(e => [e.id, e.label])),
  t: Object.fromEntries((t.taches || []).filter(x => x.vid).map(x => [x.id, [x.texte, x.vid]])),
  l: [t.accommodation || '', t.startDate || '', t.endDate || ''],
})

const liste = l => (l.length > 3 ? `${l.slice(0, 3).join(', ')} et ${l.length - 3} de plus` : l.join(', '))
export function compare(avant, apres, moi) {
  const neufs = k => Object.keys(apres[k]).filter(i => !(i in avant[k])), partis = k => Object.keys(avant[k]).filter(i => !(i in apres[k]))
  const change = Object.keys(apres.a).filter(i => avant.a[i] && (avant.a[i][1] !== apres.a[i][1] || avant.a[i][2] !== apres.a[i][2]))
  const taches = Object.keys(apres.t).filter(i => apres.t[i][1] === moi && avant.t[i]?.[1] !== moi)
  return [
    neufs('g').length && ['À bord', liste(neufs('g').map(i => apres.g[i]))],
    partis('g').length && ['Ne vient plus', liste(partis('g').map(i => avant.g[i]))],
    (apres.l[1] !== avant.l[1] || apres.l[2] !== avant.l[2]) && apres.l[1] && ['Nouvelles dates', `${jourNumero(apres.l[1])} au ${jourNumero(apres.l[2]).toLowerCase()}`],
    apres.l[0] !== avant.l[0] && apres.l[0] && ['Logement', apres.l[0]],
    neufs('a').length && ['Au programme', liste(neufs('a').map(i => apres.a[i][0]))],
    change.length && ['Déplacé', liste(change.map(i => `${apres.a[i][0]}, ${jourNumero(apres.a[i][1]).toLowerCase()}${apres.a[i][2] ? ` à ${apres.a[i][2]}` : ''}`))],
    partis('a').length && ['Annulé', liste(partis('a').map(i => avant.a[i][0]))],
    neufs('d').length && ['Dépenses', liste(neufs('d').map(i => apres.d[i]))],
    taches.length && ['Pour toi', liste(taches.map(i => apres.t[i][0]))],
  ].filter(Boolean)
}

// Ce que je change moi-même n'est pas une nouveauté : c'est reporté tout de suite dans le résumé gardé.
const reporte = (vu, avant, apres) => {
  const r = { ...vu, l: apres.l.map((x, i) => (x !== avant.l[i] ? x : vu.l[i])) }
  for (const k of ['g', 'a', 'd', 't']) {
    r[k] = { ...vu[k] }
    for (const i of new Set([...Object.keys(avant[k]), ...Object.keys(apres[k])])) if (JSON.stringify(avant[k][i]) !== JSON.stringify(apres[k][i])) { if (i in apres[k]) r[k][i] = apres[k][i]; else delete r[k][i] }
  }
  return r
}
export function monChangement(avant, apres) {
  for (const t of apres) {
    const a = avant.find(x => x.id === t.id), vu = a && a !== t && lis(cle(t.id))
    if (vu) retiens(cle(t.id), reporte(vu, resume(a), resume(t)))
  }
}

export function Nouveautes({ trip, moi }) {
  const [, rafraichit] = useState(0), r = resume(trip)
  let vu = lis(cle(trip.id))
  if (!vu?.g) { vu = r; retiens(cle(trip.id), r) } // premier passage : tout est nouveau, donc rien à signaler
  const news = compare(vu, r, moi)
  if (!news.length) return null
  return (
    <section className="q9-bleu q9-neuf"><div className="q9-in">
      <h2>Depuis ta dernière visite</h2>
      <dl>{news.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <button className="q9-btn" onClick={() => { retiens(cle(trip.id), r); rafraichit(n => n + 1) }}>C'est vu</button>
    </div></section>
  )
}
