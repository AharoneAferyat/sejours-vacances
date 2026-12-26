import { useState, useEffect } from 'react'

const WC_LBL = { 0:'Ciel dégagé',1:'Peu nuageux',2:'Partiellement nuageux',3:'Couvert',45:'Brouillard',51:'Bruine légère',61:'Pluie légère',63:'Pluie',65:'Forte pluie',71:'Neige légère',73:'Neige',75:'Forte neige',77:'Neige',85:'Averses de neige',86:'Averses de neige',80:'Averses',95:'Orage' }

export async function geocodeAddress(address) {
  if (!address) return null
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`
    const r = await fetch(url, { headers: { 'Accept-Language': 'fr' } })
    const data = await r.json()
    if (data?.[0]) return { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), name: data[0].display_name }
  } catch {}
  return null
}

const arrondi = n => Math.round(n || 0)
const heure = iso => (iso ? iso.slice(11, 16) : '--:--') // l'heure de là-bas, telle quelle

// La météo du jour à cet endroit, relue toutes les cinq minutes
export function useWeather(lat, lon) {
  const [weather, setWeather] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Autre lieu : on oublie la météo du précédent
    setWeather(null)
    if (!lat || !lon) { setLoading(false); return }
    let ici = true
    async function charge() {
      setLoading(true)
      try {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weathercode,windspeed_10m,apparent_temperature,is_day&hourly=temperature_2m,weathercode&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=auto&forecast_days=1`)
        const { current: c, hourly, daily: j, timezone } = await r.json()
        if (!ici) return
        // L'heure qu'il est là-bas, pas celle de l'appareil
        const la = c.time ? parseInt(c.time.slice(11, 13), 10) : new Date().getHours()
        const hours = hourly.time.slice(0, 24).map((t, i) => ({ h: +t.slice(11, 13), temp: Math.round(hourly.temperature_2m[i]), wc: hourly.weathercode[i], isNow: +t.slice(11, 13) === la }))
        setWeather({
          zone: timezone || '', nuit: c.is_day === 0, wc: c.weathercode, label: WC_LBL[c.weathercode] || '',
          temp: Math.round(c.temperature_2m), feelsLike: Math.round(c.apparent_temperature || c.temperature_2m), wind: Math.round(c.windspeed_10m),
          tempMax: arrondi(j?.temperature_2m_max?.[0]), tempMin: arrondi(j?.temperature_2m_min?.[0]), rainProb: j?.precipitation_probability_max?.[0] || 0,
          sunrise: heure(j?.sunrise?.[0]), sunset: heure(j?.sunset?.[0]),
          hasStorm: hours.some(h => [95, 96, 99, 80, 81, 82].includes(h.wc) && h.h >= 12), hours,
        })
      } catch { if (ici) setWeather(null) } finally { if (ici) setLoading(false) }
    }
    charge()
    const id = setInterval(charge, 5 * 60 * 1000)
    return () => { ici = false; clearInterval(id) }
  }, [lat, lon])
  return { weather, loading }
}
