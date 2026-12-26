// Choisit la langue, puis charge seulement cette version du site
import { OPTIONS } from './options'
import './index.css'
import './landing.css'
import './theme.css'
import './appli.css'
import './champs.css'
import './idees/idees.css'
import './idees/petites.css'
import './idees/groupe.css'
import './idees/voyage.css'
import './idees/visuel.css'
import './passages.css'
import './responsive.css'

function langue() {
  if (!OPTIONS.anglais) return 'fr'
  const u = new URL(window.location.href), voulue = u.searchParams.get('langue')
  if (voulue === 'fr' || voulue === 'en') {
    try { localStorage.setItem('q9_langue', voulue) } catch { /* navigation privée */ }
    u.searchParams.delete('langue')
    window.history.replaceState(null, '', u)
    return voulue
  }
  try { const l = localStorage.getItem('q9_langue'); if (l === 'fr' || l === 'en') return l } catch { /* navigation privée */ }
  // Première visite : le français, sauf si le navigateur ne le connaît pas. Les moteurs de recherche voient le français.
  const l = navigator.languages?.length ? navigator.languages : [navigator.language || 'fr']
  return l.some(x => /^fr/i.test(x)) || /bot|crawl|spider/i.test(navigator.userAgent) ? 'fr' : 'en'
}

if (langue() === 'en') {
  document.documentElement.lang = 'en'
  document.title = 'Wagon 9: plan trips with your friends'
  document.querySelector('meta[name=description]')?.setAttribute('content', 'Vote for the destination, plan the days with AI, share the budget and the packing lists: your trip with friends, all in one place.')
  document.querySelector('link[rel=manifest]')?.setAttribute('href', '/manifest-en.webmanifest')
  import('./main.jsx?en')
} else import('./main.jsx')
