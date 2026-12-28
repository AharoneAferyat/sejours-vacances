import { useState, useEffect } from 'react'
import { lis, retiens, sansAccents } from './base'
import { auth } from '../firebase'

// ─── photos ─────────────────────────────────────────────────────────────

// Photos de destination : une photo différente à chaque visite.
// On garde une dizaine de photos par destination dans le navigateur (pour ne pas
// épuiser le quota Unsplash) et on en montre une autre à chaque ouverture du site.

const PREFIX = 'q9_photos:'
const WEEK = 7 * 86400000
const chosen = {}   // destination -> photo choisie pour cette visite
const loading = {}  // destination -> requête en cours
const listeners = new Set()

export const photoKey = (dest = '') => dest.trim().toLowerCase()

const read = key => lis(PREFIX + key), write = (key, v) => retiens(PREFIX + key, v)

function pick(key, stock) {
  if (chosen[key] || !stock?.photos?.length) return
  // Jamais la même photo que la dernière fois, s'il y a le choix
  const others = stock.photos.filter(p => p.url !== stock.last)
  const list = others.length ? others : stock.photos
  chosen[key] = list[Math.floor(Math.random() * list.length)]
  write(key, { ...stock, last: chosen[key].url })
}

const demande = async (url, options) => {
  const jeton = await auth.currentUser?.getIdToken().catch(() => null)
  return fetch(url, { ...options, headers: jeton ? { Authorization: `Bearer ${jeton}` } : {} })
}

// Prévient Unsplash qu'une de ses photos part dans une image enregistrée ou partagée
export const photoUtilisee = photo => {
  if (photo?.suivi && auth.currentUser) demande('/api/unsplash', { method: 'POST', body: JSON.stringify({ suivi: photo.suivi }) }).catch(() => {})
}

function load(dest) {
  const key = photoKey(dest)
  if (!key || loading[key]) return
  const stock = read(key)
  pick(key, stock)
  if (stock?.photos?.length && Date.now() - stock.at < WEEK) return
  loading[key] = demande(`/api/unsplash?q=${encodeURIComponent(key + ' landscape travel')}`)
    .then(r => r.json())
    .then(data => {
      const photos = data.photos || (data.url ? [{ url: data.url, credit: data.credit, creditUrl: data.creditUrl }] : [])
      if (!photos.length) return
      const fresh = { photos, at: Date.now(), last: read(key)?.last }
      write(key, fresh)
      pick(key, fresh)
      listeners.forEach(fn => fn())
    })
    .catch(() => {}) // Unsplash indisponible : la photo de secours reste affichée
}

// Photo de cette visite, ou null si aucune n'est encore connue
export function visitPhoto(dest) {
  const key = photoKey(dest)
  if (key && !chosen[key]) pick(key, read(key))
  return chosen[key] || null
}

// Charge les photos des destinations données et réaffiche quand elles arrivent
export function useVisitPhotos(dests) {
  const [, refresh] = useState(0)
  const list = dests.filter(Boolean).join('|')
  useEffect(() => {
    const fn = () => refresh(n => n + 1)
    listeners.add(fn)
    list.split('|').filter(Boolean).forEach(load)
    fn()
    return () => listeners.delete(fn)
  }, [list])
}

// ─── tripPhoto ──────────────────────────────────────────────────────────

// Photos spécifiques par destination (vraie photo de l'endroit)
const DEST_PHOTOS = {
  // France
  'paris':'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1600&q=80&fit=crop',
  'lyon':'https://images.unsplash.com/photo-1524484485831-a92ffc0de03f?w=1600&q=80&fit=crop',
  'marseille':'https://images.unsplash.com/photo-1589254065878-42c9da997008?w=1600&q=80&fit=crop',
  'toulouse':'https://images.unsplash.com/photo-1582764885765-f32ce06c7585?w=1600&q=80&fit=crop',
  'bordeaux':'https://images.unsplash.com/photo-1593352216840-1aee13f45818?w=1600&q=80&fit=crop',
  'nice':'https://images.unsplash.com/photo-1491166617655-0723a0999cfc?w=1600&q=80&fit=crop',
  'strasbourg':'https://images.unsplash.com/photo-1608026043972-0a1c08e6e787?w=1600&q=80&fit=crop',
  'montpellier':'https://images.unsplash.com/photo-1592318474000-1b22ff26e1f3?w=1600&q=80&fit=crop',
  'nantes':'https://images.unsplash.com/photo-1605627079912-97c3810a11a4?w=1600&q=80&fit=crop',
  'lille':'https://images.unsplash.com/photo-1577168519532-3d05e7c78d8e?w=1600&q=80&fit=crop',
  'grenoble':'https://images.unsplash.com/photo-1583425423320-1a6b1a2a5d30?w=1600&q=80&fit=crop',
  'annecy':'https://images.unsplash.com/photo-1609250353656-0b3e8201da88?w=1600&q=80&fit=crop',
  'chamonix':'https://images.unsplash.com/photo-1522926193341-e9ffd686c60f?w=1600&q=80&fit=crop',
  'corse':'https://images.unsplash.com/photo-1560703650-ef3e0f254ae0?w=1600&q=80&fit=crop',
  'biarritz':'https://images.unsplash.com/photo-1598978483038-02df04aba437?w=1600&q=80&fit=crop',
  'avignon':'https://images.unsplash.com/photo-1588172028879-25a13e1e9ef8?w=1600&q=80&fit=crop',
  'bretagne':'https://images.unsplash.com/photo-1559128010-7c1ad6e1b6a5?w=1600&q=80&fit=crop',
  // Europe
  'barcelone':'https://images.unsplash.com/photo-1583422409516-2895a77efed6?w=1600&q=80&fit=crop',
  'barcelona':'https://images.unsplash.com/photo-1583422409516-2895a77efed6?w=1600&q=80&fit=crop',
  'londres':'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1600&q=80&fit=crop',
  'london':'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1600&q=80&fit=crop',
  'amsterdam':'https://images.unsplash.com/photo-1534351590666-13e3e96b5017?w=1600&q=80&fit=crop',
  'rome':'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=1600&q=80&fit=crop',
  'roma':'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=1600&q=80&fit=crop',
  'berlin':'https://images.unsplash.com/photo-1560969184-10fe8719e047?w=1600&q=80&fit=crop',
  'madrid':'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=1600&q=80&fit=crop',
  'lisbonne':'https://images.unsplash.com/photo-1588168333986-5078d3ae3976?w=1600&q=80&fit=crop',
  'venise':'https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=1600&q=80&fit=crop',
  'prague':'https://images.unsplash.com/photo-1541849546-216549ae216d?w=1600&q=80&fit=crop',
  'vienne':'https://images.unsplash.com/photo-1516550893923-42d28e5677af?w=1600&q=80&fit=crop',
  'athènes':'https://images.unsplash.com/photo-1555993539-1732b0258235?w=1600&q=80&fit=crop',
  'dublin':'https://images.unsplash.com/photo-1549918864-48ac978761a4?w=1600&q=80&fit=crop',
  'zurich':'https://images.unsplash.com/photo-1515488764276-beab0607c7ca?w=1600&q=80&fit=crop',
  'istanbul':'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=1600&q=80&fit=crop',
  'santorini':'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1600&q=80&fit=crop',
  'santorin':'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1600&q=80&fit=crop',
  'dubrovnik':'https://images.unsplash.com/photo-1555990793-da11153b2473?w=1600&q=80&fit=crop',
  'bruxelles':'https://images.unsplash.com/photo-1559113202-c916b8e44373?w=1600&q=80&fit=crop',
  // Monde
  'new york':'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=1600&q=80&fit=crop',
  'tokyo':'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1600&q=80&fit=crop',
  'dubai':'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1600&q=80&fit=crop',
  'bali':'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1600&q=80&fit=crop',
  'marrakech':'https://images.unsplash.com/photo-1597211833712-5e41faa202ea?w=1600&q=80&fit=crop',
  'maroc':'https://images.unsplash.com/photo-1597211833712-5e41faa202ea?w=1600&q=80&fit=crop',
  'islande':'https://images.unsplash.com/photo-1504829857797-ddff29c27927?w=1600&q=80&fit=crop',
  'norvège':'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1600&q=80&fit=crop',
  'canada':'https://images.unsplash.com/photo-1503614472-8c93d56e92ce?w=1600&q=80&fit=crop',
  'japon':'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1600&q=80&fit=crop',
  'grèce':'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1600&q=80&fit=crop',
  'thailande':'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?w=1600&q=80&fit=crop',
  'mexique':'https://images.unsplash.com/photo-1518638150340-f706e86654de?w=1600&q=80&fit=crop',
  'egypte':'https://images.unsplash.com/photo-1539768942893-daf53e448371?w=1600&q=80&fit=crop',
}

// Fallback par type si la destination exacte n'est pas trouvée
const TYPE_PHOTOS = {
  mountain: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1600&q=80&fit=crop',
  beach:    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&q=80&fit=crop',
  city:     'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1600&q=80&fit=crop',
  forest:   'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1600&q=80&fit=crop',
  lake:     'https://images.unsplash.com/photo-1439066615861-d1af74d74000?w=1600&q=80&fit=crop',
  admin:    'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=80&fit=crop',
  default:  'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1600&q=80&fit=crop',
}

export function fallbackPhoto(name='', dest='') {
  const t = sansAccents(name + ' ' + dest)
  
  // 1. Chercher une correspondance exacte dans le mapping
  for (const [key, url] of Object.entries(DEST_PHOTOS)) {
    const k = key.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    if (t.includes(k)) return url
  }
  
  // 2. Fallback par type de paysage
  if (/mont|alp|ski|neige|glacier|pyren|sommet|altitude|col |trek|snow|peak/.test(t)) return TYPE_PHOTOS.mountain
  if (/mer|ocean|plage|cote|beach|sea|surf|ile |island|coast/.test(t)) return TYPE_PHOTOS.beach
  if (/foret|bois|nature|campagne|parc|arbre|jungle|forest|wood|countryside/.test(t)) return TYPE_PHOTOS.forest
  if (/lac|riviere|cascade|gorge|canyon|lake|river|waterfall/.test(t)) return TYPE_PHOTOS.lake
  if (/ville|city|urban|centre|town/.test(t)) return TYPE_PHOTOS.city
  
  // 3. Défaut
  return TYPE_PHOTOS.default
}

// Photo du séjour : une différente à chaque visite, sinon une photo de secours
export const photoDest = t => t?.destination || t?.name || ''
export const tripPhoto = t => visitPhoto(photoDest(t))?.url || t?.headerPhoto || fallbackPhoto(t?.name, t?.destination)

// ─── billet ─────────────────────────────────────────────────────────────

// Une journée est poinçonnée quand elle est passée, ou marquée comme faite
export const estPoinconne = (day, today) => !!day.date && (day.date < today || (day.date === today && !!day.validated))
