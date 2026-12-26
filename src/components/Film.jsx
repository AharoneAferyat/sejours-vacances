import { useEffect, useRef, useState } from 'react'
import { EN } from '../langue'

const garde = v => { try { localStorage.setItem('q9_film_son', v) } catch {} }
const sansSon = () => { try { return localStorage.getItem('q9_film_son') === 'non' } catch { return false } }
// Appareil réglé pour éviter les animations ou économiser les données : on attend un clic
const calme = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData

// La vidéo de présentation : en hauteur sur téléphone, en largeur ailleurs. `auto` la lance toute seule, avec le son.
export default function Film({ auto = false }) {
  const [haut] = useState(() => window.matchMedia('(max-width: 640px)').matches)
  const [lancee, setLancee] = useState(false)
  const [coupe, setCoupe] = useState(false) // le navigateur a refusé le son
  const ref = useRef(null), refuse = useRef(false)
  const nom = (haut ? 'wagon9-telephone' : 'wagon9') + (EN ? '-en' : '')

  const lance = () => { setLancee(true); ref.current.play().catch(() => setLancee(false)) }
  useEffect(() => {
    const v = ref.current
    if (!auto || calme()) return
    let parti = false
    v.muted = sansSon()
    setLancee(true)
    v.play().catch(e => {
      if (parti || e.name !== 'NotAllowedError') return
      // Page ouverte sans aucun clic : les navigateurs n'acceptent la vidéo que sans le son
      v.muted = true; refuse.current = true; setCoupe(true)
      v.play().catch(() => { if (!parti) { v.muted = false; setCoupe(false); setLancee(false) } })
    })
    return () => { parti = true; v.pause() }
  }, [auto])

  // La musique s'arrête quand la vidéo sort de l'écran, et reprend quand elle revient
  useEffect(() => {
    const v = ref.current
    let suspendue = false
    const o = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && !v.paused) { suspendue = true; v.pause() }
      else if (e.isIntersecting && suspendue) { suspendue = false; v.play().catch(() => {}) }
    })
    o.observe(v)
    return () => o.disconnect()
  }, [])

  return (
    <div className={`q9-film${haut ? ' haut' : ''}`}>
      <video ref={ref} src={`/${nom}.mp4`} poster={`/${nom}.jpg`} preload="none" playsInline controls={lancee}
        onVolumeChange={e => { if (!e.target.muted) { refuse.current = false; setCoupe(false); garde('oui') } else if (!refuse.current) garde('non') }}
        aria-label="Présentation de Wagon 9 en vidéo, sans voix, avec les textes à l'écran" />
      {!lancee && <button onClick={lance}><svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26"><path d="M6 3.500V20.500L21 12Z" fill="currentColor" /></svg>Lancer la vidéo</button>}
      {lancee && coupe && <button className="q9-son" onClick={() => { ref.current.muted = false }}>Mettre le son</button>}
    </div>
  )
}
