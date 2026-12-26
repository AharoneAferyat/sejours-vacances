import { useEffect, useState } from 'react'

// Installe la copie du site sur l'appareil, pour l'ouvrir sans réseau
export function installe() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  const garde = async () => {
    try {
      await navigator.serviceWorker.register('/sw.js')
      const { active } = await navigator.serviceWorker.ready
      await document.fonts?.ready
      active?.postMessage({ garder: performance.getEntriesByType('resource').map(r => r.name).filter(n => /\/assets\/|fonts\.(googleapis|gstatic)\.com/.test(n)) })
    } catch (e) { console.warn('Copie hors connexion :', e.message) }
  }
  // Le choix de la langue retarde le site : la page a parfois fini de charger avant
  if (document.readyState === 'complete') garde(); else window.addEventListener('load', garde)
}

export function useEnLigne() {
  const [la, setLa] = useState(navigator.onLine)
  useEffect(() => {
    const f = () => setLa(navigator.onLine)
    window.addEventListener('online', f); window.addEventListener('offline', f)
    return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f) }
  }, [])
  return la
}
