import { useRef, useState } from 'react'

// La vidéo de présentation : en hauteur sur téléphone, en largeur ailleurs. Chargée seulement si on la lance.
export default function Film({ auto = false }) {
  const [haut] = useState(() => window.matchMedia('(max-width: 640px)').matches)
  const [lancee, setLancee] = useState(auto)
  const ref = useRef(null)
  const nom = haut ? 'quai9-telephone' : 'quai9'
  return (
    <div className={`q9-film${haut ? ' haut' : ''}`}>
      <video ref={ref} src={`/${nom}.mp4`} poster={`/${nom}.jpg`} preload="none" playsInline controls={lancee} autoPlay={auto} aria-label="Présentation de Quai 9 en vidéo, sans voix, avec les textes à l'écran" />
      {!lancee && <button onClick={() => { setLancee(true); ref.current.play().catch(() => {}) }}><svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26"><path d="M6 3.500V20.500L21 12Z" fill="currentColor" /></svg>Lancer la vidéo</button>}
    </div>
  )
}
