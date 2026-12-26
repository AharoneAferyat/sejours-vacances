import { useEffect, useRef, useState } from 'react'
import { getTodayStr } from '../utils'
import { daysOf, datesOf } from '../utils/presence'
import { seulementMoi } from '../utils/prive'
import { alertes, HORIZON } from '../utils/alertes'
import { dansCombien, lieuxDe } from '../utils/meteoValise'
import { usePrevisions } from '../hooks/usePrevisions'
import { useWeather } from '../hooks/useWeather'
import { Ciel } from '../components/WeatherStrip'
import Icon from '../components/Icon'

const ICI = Intl.DateTimeFormat().resolvedOptions().timeZone
const heure = (d, timeZone) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone })
const date = (d, timeZone) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone })
// Minutes d'avance d'un fuseau sur l'heure universelle, à cet instant (l'heure d'été est comprise)
const avance = (d, timeZone) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).map(x => [x.type, +x.value])); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d / 60000) * 60000) / 60000) }
const ecartDit = m => { const a = Math.abs(m), h = Math.floor(a / 60), mn = a % 60; return `${h ? `${h} h` : ''}${h && mn ? ' ' : ''}${mn ? `${mn} min` : ''} ${m > 0 ? 'de plus' : 'de moins'} que là-bas` }

function useHeure() {
  const [d, setD] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setD(x => { const n = new Date(); return n.getMinutes() === x.getMinutes() && n - x < 60000 ? x : n }), 1000); return () => clearInterval(id) }, [])
  return d
}

// Le fuseau du lieu vient avec la météo. On le garde pour que l'heure reste juste sans réseau.
export function useFuseau(lat, lon, zone) {
  const cle = lat && lon ? `q9_fuseau:${(+lat).toFixed(1)},${(+lon).toFixed(1)}` : ''
  useEffect(() => { if (cle && zone) try { localStorage.setItem(cle, zone) } catch {} }, [cle, zone])
  if (zone || !cle) return zone || ''
  try { return localStorage.getItem(cle) || '' } catch { return '' }
}

export function useAlertes(trip, vid) {
  const today = getTodayStr(), lieux = lieuxDe(trip, vid, today), avant = dansCombien(lieux, today), moi = trip.voyageurs?.find(v => v.id === vid), mes = moi ? datesOf(moi, trip) : null
  const jours = usePrevisions(lieux, avant !== null && avant <= HORIZON)
  const programme = seulementMoi(daysOf(trip), vid).filter(d => d.date && (!mes || mes.includes(d.date)))
  return alertes(jours, programme, today, (trip.destinations?.length || 0) > 1)
}

const ListeAlertes = ({ l }) => <>
  <ul>{l.map(a => <li key={a.id} className={a.grave ? 'grave' : undefined}><Icon name="alerte" size={22} />{a.texte}</li>)}</ul>
  <small>D'après les prévisions Open-Meteo. En France, les alertes officielles sont sur <a href="https://vigilance.meteofrance.fr" target="_blank" rel="noreferrer">Météo France Vigilance</a>.</small>
</>

export function Alertes({ trip, vid }) {
  const l = useAlertes(trip, vid)
  return l.length > 0 && <div className="q9-alertes" role="status"><ListeAlertes l={l} /></div>
}

// Un mot en volets : une lettre qui change fait tourner son volet, comme sur les vieux panneaux
// `large` : un nom de lieu, dont les volets rétrécissent quand un mot est trop long pour la ligne
export function Volets({ texte, large }) {
  const mots = (texte.length > 28 ? texte.slice(0, 27).trimEnd() + '.' : texte).toUpperCase().match(/[^\s-]+-?|-/g) || []
  return <span className={`q9-volets${large ? ' large' : ''}`} style={{ '--long': Math.max(...mots.map(m => m.length)) }}><span className="q9-lu">{texte}</span><span aria-hidden="true">{mots.map((mot, m) => <span key={m}>{[...mot].map((c, i) => <i key={i + c} className={c === ':' ? 'deux' : c === '-' ? 'trait' : undefined} style={{ '--n': m * 3 + i }}>{c}</i>)}</span>)}</span></span>
}

// L'horloge ronde du quai. La trotteuse avance toute seule, sans redessiner la page.
function Horloge({ d, zone }) {
  const [h, m] = heure(d, zone).split(':').map(Number), aiguille = useRef(null)
  useEffect(() => { const tourne = () => aiguille.current?.setAttribute('transform', `rotate(${new Date().getSeconds() * 6} 50 50)`); tourne(); const id = setInterval(tourne, 1000); return () => clearInterval(id) }, [])
  return (
    <svg className="q9-horloge-quai" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="47" fill="#fff" stroke="#cfcbe2" strokeWidth="5" />
      {[...Array(60)].map((_, i) => <path key={i} d={i % 5 ? 'M50 9v3' : 'M50 9v9'} stroke="#1d1838" strokeWidth={i % 5 ? 1.2 : 3.4} transform={`rotate(${i * 6} 50 50)`} />)}
      <path d="M50 57V28" stroke="#1d1838" strokeWidth="6" transform={`rotate(${h * 30 + m / 2} 50 50)`} />
      <path d="M50 58V14" stroke="#1d1838" strokeWidth="4.5" transform={`rotate(${m * 6} 50 50)`} />
      <g ref={aiguille} fill="#d13f1f" stroke="#d13f1f"><path d="M50 60V26" strokeWidth="1.8" /><circle cx="50" cy="24" r="4.5" /><circle cx="50" cy="50" r="2" /></g>
    </svg>
  )
}

// En haut du séjour : l'heure et le temps qu'il fait là-bas, sur un panneau de gare
export default function SurPlace({ trip, complet, vid, lieu }) {
  const d = useHeure(), { weather } = useWeather(trip.lat, trip.lon), zone = useFuseau(trip.lat, trip.lon, weather?.zone), infos = useAlertes(complet, vid)
  const diff = zone ? avance(d, zone) - avance(d, ICI) : 0, jour = date(d, zone || undefined), chez = date(d)
  const versMeteo = () => document.getElementById('meteo')?.scrollIntoView({ behavior: 'smooth' })
  return (
    <section className="q9-surplace">
      <div className="q9-in">
        <div className="q9-tableau">
          <div className="q9-tableau-tete"><b>{jour}</b><Horloge d={d} zone={zone || undefined} /></div>
          <ul>
            <li>
              <time><Volets texte={heure(d, zone || undefined)} /></time>
              <Volets large texte={zone ? lieu : 'Heure locale'} />
              {weather && <button className="q9-tableau-ciel" onClick={versMeteo} aria-label={`${weather.temp} degrés, ${weather.label || 'en ce moment'}. Voir la météo heure par heure`}><Ciel code={weather.wc ?? 3} nuit={weather.nuit} size={46} /><Volets texte={`${weather.temp}°`} /><small><u>{weather.label || 'Heure par heure'}</u>Ressenti {weather.feelsLike}°</small></button>}
            </li>
            {diff !== 0 && <li><time><Volets texte={heure(d)} /></time><Volets large texte="Chez toi" /><small>{ecartDit(-diff)}{chez !== jour && `, ${chez.replace(/ \d{4}$/, '')}`}</small></li>}
            <li className="petit"><time><Volets texte={heure(d, 'UTC')} /></time><Volets large texte="UTC" /><small>Heure universelle</small></li>
          </ul>
          {infos.length > 0 && <div className="q9-tableau-infos" role="status"><b>Info voyageurs</b><ListeAlertes l={infos} /></div>}
        </div>
      </div>
    </section>
  )
}
