// « Installer Wagon 9 » : Chrome et Edge prêtent leur bouton, ailleurs on explique
import { useEffect, useState } from 'react'
import { estIphone, installee } from './alertesTel'

let offre = null
const suivis = new Set()
const change = o => { offre = o; suivis.forEach(f => f(o)) }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); change(e) })
window.addEventListener('appinstalled', () => change(null))

export function useInstallation() {
  const [o, setO] = useState(offre)
  useEffect(() => { suivis.add(setO); setO(offre); return () => { suivis.delete(setO) } }, [])
  const installe = async () => { offre.prompt(); if ((await offre.userChoice).outcome === 'accepted') change(null) }
  return { faite: installee(), installe: o ? installe : null, appareil: estIphone() ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'ordinateur' }
}
