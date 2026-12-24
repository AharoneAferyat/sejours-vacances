import { Children, isValidElement, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'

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
  return <label className={`q9-coche ${className}`}><input type="checkbox" checked={!!on} onChange={e => onChange(e.target.checked)} /><span>{children}</span></label>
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
