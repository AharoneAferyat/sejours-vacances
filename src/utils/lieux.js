// Où c'est, et à combien de pas : coordonnées trouvées une fois, puis gardées sur l'appareil
import { geocodeAddress } from '../hooks/useWeather'

const CLE = 'q9_lieux'
const lit = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {} } catch { return {} } }
let file = Promise.resolve() // une demande par seconde : c'est la règle de Nominatim

export function trouve(adresse) {
  const q = (adresse || '').trim().toLowerCase()
  if (!q) return Promise.resolve(null)
  const la = lit()[q]
  if (la) return Promise.resolve(la)
  const r = file.then(async () => {
    const vu = lit()[q]
    if (vu) return vu
    const g = await geocodeAddress(q)
    if (!g) return null
    const p = { lat: +g.lat.toFixed(5), lon: +g.lon.toFixed(5), nom: g.name }
    try { localStorage.setItem(CLE, JSON.stringify(Object.fromEntries([...Object.entries(lit()), [q, p]].slice(-120)))) } catch {}
    return p
  })
  file = r.then(() => new Promise(f => setTimeout(f, 1100)))
  return r
}

export function distanceKm(a, b) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

// L'adresse d'abord avec la ville : « La Raclette » existe partout
async function pres(adresse, ville) {
  for (const q of [ville && !adresse.toLowerCase().includes(ville.toLowerCase()) && `${adresse}, ${ville}`, adresse].filter(Boolean)) { const p = await trouve(q); if (p) return p }
  return null
}

// « Environ 8 minutes à pied depuis le logement ». Vide si on ne sait pas, ou si c'est trop loin pour que ça aide.
export async function depuisLogement(lieu, logement, ville) {
  if (!lieu || !logement) return ''
  const [a, b] = await Promise.all([pres(lieu, ville), pres(logement, ville)])
  if (!a || !b) return ''
  const km = distanceKm(a, b) * 1.3 // les rues ne vont pas tout droit
  if (km > 80) return ''
  if (km < .08) return 'Juste à côté du logement'
  if (km <= 3) return `Environ ${Math.max(2, Math.round(km / 4.6 * 60))} minutes à pied depuis le logement`
  return `À environ ${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km du logement`
}

export const itineraire = lieu => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lieu)}`
export const surLaCarte = lieu => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lieu)}`
// « La Raclette » devient « La Raclette, Val d'Isère », pour tomber au bon endroit
export const avecVille = (lieu, ville) => (ville && !lieu.toLowerCase().includes(ville.toLowerCase()) ? `${lieu}, ${ville}` : lieu)
