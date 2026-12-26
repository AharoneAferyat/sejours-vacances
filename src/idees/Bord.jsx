import { EN } from '../langue'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from '../components/Icon'
import { Ciel } from '../components/WeatherStrip'
import { useWeather } from '../hooks/useWeather'
import { getTodayStr } from '../utils'
import { daysOf } from '../utils/presence'
import { cuisiniers, enListe } from '../utils/repas'
import { cap } from '../utils/texte'

const minutes = h => { const [a, b] = h.split(':').map(Number); return a * 60 + (b || 0) }
export const heureDite = h => { const [a, b] = h.split(':'); return EN ? h : `${+a} h${+b ? ` ${b}` : ''}` }
const attente = n => (n < 1 ? 'maintenant' : n < 60 ? `dans ${n} minute${n > 1 ? 's' : ''}` : `dans ${Math.floor(n / 60)} h${n % 60 ? ` ${String(n % 60).padStart(2, '0')}` : ''}`)

// Où en est la journée. L'écran est posé devant tout le monde : rien de ce qui est « pour moi » n'y passe.
export function bordDe(trip, date, now) {
  const days = daysOf(trip).filter(d => d.date).sort((a, b) => a.date.localeCompare(b.date)), n = days.findIndex(d => d.date === date), jour = days[n]
  const suite = d => (d?.activities || []).filter(a => !a.pour && !a.skipped).sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'))
  const l = suite(jour), arrets = l.filter(a => a.startTime), i = arrets.findIndex(a => !a.done && minutes(a.startTime) >= now)
  const encours = i < 0 ? arrets.findLast(a => !a.done && minutes(a.startTime) <= now && now < (a.endTime ? minutes(a.endTime) : minutes(a.startTime) + (a.durationMin || 60))) : null
  // Entre deux arrêts, le train avance avec l'heure
  const place = i < 0 ? arrets.length - 1 : i === 0 ? 0 : i - 1 + Math.min(1, Math.max(0, (now - minutes(arrets[i - 1].startTime)) / Math.max(1, minutes(arrets[i].startTime) - minutes(arrets[i - 1].startTime))))
  return { n, total: days.length, arrets, prochain: arrets[i] || null, encours: encours || null, i, place, libres: l.filter(a => !a.startTime), demain: suite(days[n + 1])[0], matos: [...new Map(l.filter(a => !a.done).flatMap(a => a.gear || []).map(x => [x.toLowerCase(), x])).values()], soir: (trip.repas || []).find(r => r.date === date && r.moment === 'soir') }
}

export default function Bord({ trip, complet, lieu, onClose }) {
  const [d, setD] = useState(() => new Date()), boite = useRef(null), quitter = useRef(onClose), { weather } = useWeather(trip.lat, trip.lon)
  quitter.current = onClose
  useEffect(() => { const id = setInterval(() => setD(new Date()), 5000); return () => clearInterval(id) }, [])
  // Plein écran quand l'appareil le permet, et l'écran reste allumé
  useEffect(() => {
    let verrou, parti = false, plein = false
    const allume = () => document.visibilityState === 'visible' && navigator.wakeLock?.request('screen').then(v => { if (parti) v.release(); else verrou = v }).catch(() => {})
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); quitter.current() } }
    const change = () => { if (document.fullscreenElement) plein = true; else if (plein) quitter.current() }
    allume(); boite.current.focus()
    boite.current.requestFullscreen?.().catch(() => {})
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('visibilitychange', allume); document.addEventListener('keydown', touche, true); document.addEventListener('fullscreenchange', change)
    return () => {
      parti = true; verrou?.release().catch(() => {}); document.body.style.overflow = avant
      document.removeEventListener('visibilitychange', allume); document.removeEventListener('keydown', touche, true); document.removeEventListener('fullscreenchange', change)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [])
  const date = getTodayStr(), b = bordDe(complet, date, d.getHours() * 60 + d.getMinutes())
  const [sur, titre] = b.prochain ? [`Prochain arrêt, ${attente(minutes(b.prochain.startTime) - d.getHours() * 60 - d.getMinutes())}`, b.prochain.title]
    : b.encours ? ['En ce moment', b.encours.title]
      : b.arrets.length ? ['Terminus pour aujourd\'hui', b.demain ? `Demain, ${b.demain.title}` : 'Bonne soirée'] : ['Aucune heure fixée', b.libres[0]?.title || 'La journée est à vous']
  const cuisine = b.soir && enListe(cuisiniers(complet, b.soir)), sorte = b.arrets.length < 2 ? ' seul' : ''
  return createPortal(
    <div className="q9 q9-bord" role="dialog" aria-modal="true" aria-label="Écran de bord" tabIndex={-1} ref={boite}>
      <header>
        <div><p>{cap(d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}{b.n >= 0 && `, jour ${b.n + 1} sur ${b.total}`}</p><h2>{lieu}</h2></div>
        {weather && <span className="q9-bord-ciel"><Ciel code={weather.wc ?? 3} nuit={weather.nuit} size={52} />{weather.temp}°</span>}
        <time>{d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time>
        <button onClick={onClose} aria-label="Fermer l'écran de bord"><Icon name="croix" size={26} /></button>
      </header>
      <div className="q9-bord-suite" aria-live="polite"><p>{sur}</p><h1 className={titre.length > 34 ? 'long' : undefined}>{titre}</h1>{(b.prochain || b.encours)?.lieu && <span>{(b.prochain || b.encours).lieu}</span>}</div>
      {b.arrets.length > 0 && <ol className={`q9-bord-ligne${sorte}`} style={{ '--nb': b.arrets.length, '--ou': b.place }}>
        {b.arrets.map((a, i) => <li key={a.id} className={a.done || (b.i < 0 ? a !== b.encours : i < b.i) ? 'passe' : i === b.i || a === b.encours ? 'la' : undefined}><b>{a.title}</b><time>{heureDite(a.startTime)}</time></li>)}
        <li className="q9-bord-train" aria-hidden="true"><svg viewBox="0 0 52 22"><path d="M2 20V5Q2 2 5 2H34C43 2 48 10 50 20Z" fill="#fff" stroke="#0b1137" strokeWidth="2" /><path d="M7 7H14V12H7ZM18 7H25V12H18ZM29 7H35C38 7 41 9 42 12H29Z" fill="#0b1137" /></svg></li>
      </ol>}
      <footer>{b.matos.length > 0 && <span>Dans le sac : {b.matos.slice(0, 5).join(', ').toLowerCase()}</span>}{b.soir && <span>Ce soir : {b.soir.plat || 'le dîner'}{cuisine && `, par ${cuisine}`}</span>}</footer>
    </div>, document.body)
}
