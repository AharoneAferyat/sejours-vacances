import { connectedUser, json } from '../lib/base.mjs'

// Renvoie un stock de photos d'une destination. Le site en choisit une différente à chaque visite.

// Sans compte, seules les destinations du billet de l'accueil (DESTINATIONS dans src/ecrans/Accueil.jsx) sont servies :
// personne ne peut épuiser le quota de photos en demandant n'importe quoi
const ACCUEIL = ["val d'isère", 'chamonix', 'annecy', 'biarritz', 'rome', 'barcelone', 'barcelona'].map(d => `${d} landscape travel`)

// Unsplash demande d'être prévenu quand quelqu'un se sert d'une photo (image souvenir, billet partagé)
const SUIVI = /^https:\/\/api\.unsplash\.com\/photos\/[\w-]+\/download(\?[\w=&%.-]*)?$/

// Les réponses réussies sont gardées 24 h par Netlify : une destination = une seule requête Unsplash par jour
const CACHE = {
  'Cache-Control': 'public, max-age=0, must-revalidate',
  'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=86400',
  'Netlify-Vary': 'query=q',
}

export default async function handler(req) {
  const key = process.env.UNSPLASH_ACCESS_KEY
  if (req.method === 'POST') {
    if (!await connectedUser(req)) return json({ error: 'CONNEXION' }, 401)
    const { suivi } = await req.json().catch(() => ({}))
    if (!key || !SUIVI.test(suivi || '')) return json({ error: 'Bad request' }, 400)
    const res = await fetch(suivi, { headers: { Authorization: `Client-ID ${key}` } }).catch(() => null)
    return json({ ok: !!res?.ok })
  }

  const query = (new URL(req.url, 'http://localhost').searchParams.get('q') || '').trim().slice(0, 120)
  if (!query) return json({ error: 'Missing query' }, 400)
  if (!ACCUEIL.includes(query) && !await connectedUser(req)) return json({ error: 'CONNEXION' }, 401)
  if (!key) return json({ error: 'No API key' }, 500)

  const search = async q => {
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&orientation=landscape&per_page=20&content_filter=high&order_by=relevant`,
      { headers: { Authorization: `Client-ID ${key}` } }
    )
    if (!res.ok) throw new Error(`Unsplash ${res.status}`)
    return (await res.json()).results || []
  }

  try {
    let results = await search(`${query} landmark cityscape panorama skyline`)
    // Trop peu de choix pour varier : on élargit avec la recherche simple
    if (results.length < 6) {
      const more = await search(query).catch(() => [])
      results = [...results, ...more.filter(m => !results.some(r => r.id === m.id))]
    }
    if (!results.length) return json({ url: null, photos: [] }, 200, CACHE)

    const photos = results.map(p => ({
      // Recadrage intelligent au format bandeau (large et court)
      url: p.urls.raw + '&w=1600&h=500&fit=crop&crop=entropy&auto=format&q=80',
      thumb: p.urls.small,
      credit: p.user.name,
      creditUrl: p.user.links.html,
      suivi: p.links?.download_location,
    }))
    return json({ ...photos[0], photos }, 200, CACHE)
  } catch (e) {
    return json({ error: e.message }, 500)
  }
}

// Le billet de l'accueil a besoin d'une photo sans être connecté : on limite donc par appareil (adresse IP)
export const config = { path: '/api/unsplash', rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain'] } }
