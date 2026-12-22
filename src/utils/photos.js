import { useEffect, useState } from 'react'

// Photos de destination : une photo différente à chaque visite.
// On garde une dizaine de photos par destination dans le navigateur (pour ne pas
// épuiser le quota Unsplash) et on en montre une autre à chaque ouverture du site.

const PREFIX = 'q9_photos:'
const WEEK = 7 * 86400000
const chosen = {}   // destination -> photo choisie pour cette visite
const loading = {}  // destination -> requête en cours
const listeners = new Set()

export const photoKey = (dest = '') => dest.trim().toLowerCase()

function read(key) {
  try { return JSON.parse(localStorage.getItem(PREFIX + key)) } catch { return null }
}
function write(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)) } catch {}
}

function pick(key, stock) {
  if (chosen[key] || !stock?.photos?.length) return
  // Jamais la même photo que la dernière fois, s'il y a le choix
  const others = stock.photos.filter(p => p.url !== stock.last)
  const list = others.length ? others : stock.photos
  chosen[key] = list[Math.floor(Math.random() * list.length)]
  write(key, { ...stock, last: chosen[key].url })
}

function load(dest) {
  const key = photoKey(dest)
  if (!key || loading[key]) return
  const stock = read(key)
  pick(key, stock)
  if (stock?.photos?.length && Date.now() - stock.at < WEEK) return
  loading[key] = fetch(`/api/unsplash?q=${encodeURIComponent(key + ' landscape travel')}`)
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
