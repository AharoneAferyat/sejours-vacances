import { useWeather } from '../hooks/useWeather'

const NUAGE = 'M14 38h24a9 9 0 0 0 1-18 13 13 0 0 0-25-2 10 10 0 0 0 0 20Z'
const genre = c => (c === 0 ? 'soleil' : c <= 2 ? 'eclaircie' : c === 3 ? 'nuage' : c <= 48 ? 'brume' : c >= 95 ? 'orage' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'neige' : 'pluie')

// Le ciel, dessiné avec les couleurs du site
export function Ciel({ code, nuit, size = 40 }) {
  const g = genre(code), astre = nuit ? '#8fb4d9' : '#ffc552'
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 52 52" style={{ display: 'block', flex: 'none' }}>
      {g === 'soleil' && (nuit ? <path d="M33 8a19 19 0 1 0 12 28A17 17 0 0 1 33 8Z" fill={astre} /> : <><circle cx="26" cy="26" r="11" fill={astre} /><path d="M26 5v5M26 42v5M5 26h5M42 26h5M11 11l3.500 3.500M37.500 37.500 41 41M41 11l-3.500 3.500M14.500 37.500 11 41" stroke="#d13f1f" strokeWidth="3.500" strokeLinecap="round" /></>)}
      {g === 'eclaircie' && <circle cx="37" cy="15" r="12" fill="#ffc552" />}
      {g === 'brume' ? <path d="M8 16h28M16 25h28M8 34h24M20 43h22" stroke="#7da7cc" strokeWidth="4.500" strokeLinecap="round" /> : g !== 'soleil' && <path d={NUAGE} fill={['nuage', 'eclaircie', 'neige'].includes(g) ? '#8fb9dc' : '#1c5f98'} />}
      {g === 'pluie' && <path d="m17 42-2 6M27 42l-2 6M37 42l-2 6" stroke="#2f7fc4" strokeWidth="3.500" strokeLinecap="round" />}
      {g === 'neige' && <g fill="#1c5f98"><circle cx="16" cy="45" r="2.600" /><circle cx="26" cy="48" r="2.600" /><circle cx="36" cy="45" r="2.600" /></g>}
      {g === 'orage' && <path d="m28 32-8 10h6l-2 9 9-12h-6l3-7Z" fill="#ffc552" stroke="#1d1838" strokeWidth="1.500" strokeLinejoin="round" />}
    </svg>
  )
}

export default function WeatherStrip({ lat, lon }) {
  const { weather, loading } = useWeather(lat, lon)
  if (!lat || !lon) return <p className="q9-vide-liste">Indique la ville du séjour pour voir la météo.</p>
  if (loading) return <p className="q9-vide-liste">Je regarde le ciel…</p>
  if (!weather) return <p className="q9-vide-liste">La météo ne répond pas pour le moment.</p>

  const maintenant = weather.hours.find(h => h.isNow)
  const suite = weather.hours.filter(h => h.h >= (maintenant ? maintenant.h : 6))
  const nuit = h => h < parseInt(weather.sunrise) || h > parseInt(weather.sunset)

  return (
    <div className="q9-meteo">
      <div className="q9-meteo-tete">
        <Ciel code={weather.wc ?? maintenant?.wc ?? 3} nuit={maintenant && nuit(maintenant.h)} size={92} />
        <strong>{weather.temp}°</strong>
        <p><b>{weather.label}</b><br />Ressenti {weather.feelsLike}°</p>
      </div>
      <dl>
        {[['Mini, maxi', `${weather.tempMin}° / ${weather.tempMax}°`], ['Vent', `${weather.wind} km/h`], ['Risque de pluie', `${weather.rainProb} %`], ['Soleil', `${weather.sunrise} à ${weather.sunset}`]].map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}
      </dl>
      <ul tabIndex={0} aria-label="Prévisions heure par heure">
        {suite.map((h, i) => <li key={i} className={h.isNow ? 'la' : undefined}><span>{h.isNow ? 'Là' : `${h.h} h`}</span><Ciel code={h.wc} nuit={nuit(h.h)} /><b>{h.temp}°</b></li>)}
      </ul>
      {weather.hasStorm && <p className="q9-alerte">Orages prévus : prudence en montagne.</p>}
    </div>
  )
}
