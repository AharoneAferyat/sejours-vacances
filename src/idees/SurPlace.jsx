import { useEffect, useState } from 'react'
import { getTodayStr } from '../utils'
import { daysOf, datesOf } from '../utils/presence'
import { seulementMoi } from '../utils/prive'
import { ecart } from '../utils/texte'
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
const ecartDit = m => { const a = Math.abs(m), h = Math.floor(a / 60), mn = a % 60; return `${h ? `${h} h` : ''}${h && mn ? ' ' : ''}${mn ? `${mn} min` : ''} ${m > 0 ? 'de plus' : 'de moins'} que chez toi` }

function useHeure() {
  const [d, setD] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setD(x => { const n = new Date(); return n.getMinutes() === x.getMinutes() && n - x < 60000 ? x : n }), 1000); return () => clearInterval(id) }, [])
  return d
}

// Le fuseau du lieu vient avec la météo. On le garde pour que l'heure reste juste sans réseau.
function useFuseau(lat, lon, zone) {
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

export function Alertes({ trip, vid }) {
  const l = useAlertes(trip, vid)
  if (!l.length) return null
  return (
    <div className="q9-alertes" role="status">
      <ul>{l.map(a => <li key={a.id} className={a.grave ? 'grave' : undefined}><Icon name="alerte" size={22} />{a.texte}</li>)}</ul>
      <small>D'après les prévisions Open-Meteo. En France, les alertes officielles sont sur <a href="https://vigilance.meteofrance.fr" target="_blank" rel="noreferrer">Météo France Vigilance</a>.</small>
    </div>
  )
}

// En haut du séjour : l'heure et le temps qu'il fait là-bas, comme sur un panneau de gare
export default function SurPlace({ trip, complet, vid, lieu }) {
  const d = useHeure(), { weather } = useWeather(trip.lat, trip.lon), zone = useFuseau(trip.lat, trip.lon, weather?.zone)
  const diff = zone ? avance(d, zone) - avance(d, ICI) : 0, dedans = trip.startDate && ecart(getTodayStr(), trip.startDate) <= 0
  return (
    <section className="q9-surplace">
      <div className="q9-in">
        <div className="q9-tableau">
          <div className="q9-tableau-heure">
            <span>{zone && !(dedans && !diff) ? `Heure à ${lieu}` : 'Heure locale'}</span>
            <strong><time>{heure(d, zone || undefined)}</time></strong>
            <b>{date(d, zone || undefined)}</b>
          </div>
          {diff !== 0 && <div className="q9-tableau-heure"><span>Chez toi</span><strong><time>{heure(d)}</time></strong><b>{date(d)}</b><small>{`${lieu} : ${ecartDit(diff)}`}</small></div>}
          {weather && <a className="q9-tableau-ciel" href="#meteo" onClick={e => { e.preventDefault(); document.getElementById('meteo')?.scrollIntoView({ behavior: 'smooth' }) }}><Ciel code={weather.wc ?? 3} nuit={weather.nuit} size={58} /><span><b>{weather.temp}°</b><small>{weather.label || 'En ce moment'}, ressenti {weather.feelsLike}°</small><small className="q9-lien">Heure par heure</small></span></a>}
          <p>UTC <time>{heure(d, 'UTC')}</time></p>
        </div>
        <Alertes trip={complet} vid={vid} />
      </div>
    </section>
  )
}
