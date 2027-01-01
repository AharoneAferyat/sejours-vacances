import { useState, useEffect } from 'react'
import { demandeIA } from '../utils/ia'
import { exemple } from '../utils/exemple'

const WC_LBL = { 0:'Ciel dégagé',1:'Peu nuageux',2:'Partiellement nuageux',3:'Couvert',45:'Brouillard',51:'Bruine légère',61:'Pluie légère',63:'Pluie',65:'Forte pluie',71:'Neige légère',73:'Neige',75:'Forte neige',77:'Neige',85:'Averses de neige',86:'Averses de neige',80:'Averses',95:'Orage' }

export async function geocodeAddress(address) {
  if (!address) return null
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1`
  // Le service tombe parfois un instant : on redemande une fois
  for (const attente of [0, 1500]) {
    if (attente) await new Promise(f => setTimeout(f, attente))
    try {
      const r = await fetch(url, { headers: { 'Accept-Language': 'fr' } })
      const data = await r.json()
      return data?.[0] ? { lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon), name: data[0].display_name, rang: data[0].place_rank } : null
    } catch {}
  }
  return null
}

const sansNumero = t => t.replace(/(^|\s)\d+\s?(bis|ter|[a-z])?(?=\s|$)/gi, ' ').replace(/\s+/g, ' ').trim()

// L'adresse telle qu'elle est écrite, puis de plus en plus simple : la carte n'écrit pas toujours la rue comme nous (surtout à l'étranger), et le service échoue parfois.
// Ensuite l'IA donne la rue dans l'écriture du pays : « Tsvi Graetz St 7 » est inconnu, « צבי גרץ 7 » se trouve au numéro près. C'est la carte qui place le point, jamais l'IA.
// À défaut de la rue, la ville suffit pour la météo : la réponse porte alors `ville`.
const RUE = 20 // au-dessous, la carte n'a reconnu qu'une ville ou un village
async function autresEcritures(adresse, ville) {
  if (exemple.actif) return []
  const r = await demandeIA('gemini', { prompt: `Voici l'adresse d'un logement : "${[adresse, ville].filter(Boolean).join(', ').slice(0, 300)}".
Une carte en ligne ne trouve pas cette rue, sûrement parce qu'elle est transcrite ou abrégée. Écris-la comme sur les plaques de rue du pays, dans la langue et l'alphabet du pays, avec son orthographe officielle.
Réponds UNIQUEMENT avec un tableau JSON de 1 à 3 textes, du plus probable au moins probable, au format "rue numéro, ville". N'invente pas une autre rue. Si ce n'est pas une adresse, réponds [].` })
  return Array.isArray(r?.data) ? r.data.filter(x => typeof x === 'string' && x.trim()).slice(0, 3) : []
}
export async function situe(adresse, ville = '') {
  const a = adresse.trim(), v = ville.trim()
  const bouts = a.split(',').map(x => x.trim()).filter((x, i, l) => x && l.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i && !/^[\d\s-]+$/.test(x) && !/^[A-Z]{2}$/.test(x))
  const rues = a ? [v && !a.toLowerCase().includes(v.toLowerCase()) && `${a}, ${v}`, a, bouts.join(', '), sansNumero(bouts.join(', '))] : []
  const villes = [v, sansNumero(bouts.slice(1).join(', '))]
  const vus = new Set()
  let large = null // une réponse trop vague, gardée si rien de mieux ne vient
  const cherche = async (liste, rue) => {
    for (const q of liste) {
      if (!q || vus.has(q)) continue
      if (vus.size) await new Promise(f => setTimeout(f, 1100)) // une demande par seconde : c'est la règle du service
      vus.add(q)
      const r = await geocodeAddress(q)
      if (r && rue && r.rang >= RUE) return { ...r, ville: false }
      large ||= r && { ...r, ville: true }
      if (large && !rue) break
    }
  }
  return await cherche(rues, true) || (a && a.toLowerCase() !== v.toLowerCase() && /[\s,]/.test(a) && await cherche(await autresEcritures(a, v), true)) || (!large && await cherche(villes), large)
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
