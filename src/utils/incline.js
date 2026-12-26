import { useEffect, useRef } from 'react'
import { OPTIONS } from '../options'

const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Le billet penche vers la souris ou le doigt, comme un vrai bout de carton. À poser en `ref`.
export function useIncline() {
  const ref = useRef(null)
  useEffect(() => {
    const e = ref.current
    if (!e || !OPTIONS.incline || calme()) return
    const suit = p => {
      const r = e.getBoundingClientRect(), x = (p.clientX - r.left) / r.width - .5, y = (p.clientY - r.top) / r.height - .5
      e.classList.add('q9-tenu')
      e.style.setProperty('--ry', `${(Math.max(-.5, Math.min(.5, x)) * 14).toFixed(1)}deg`)
      e.style.setProperty('--rx', `${(Math.max(-.5, Math.min(.5, y)) * -10).toFixed(1)}deg`)
    }
    const lache = () => { e.classList.remove('q9-tenu'); e.style.removeProperty('--rx'); e.style.removeProperty('--ry') }
    // Au doigt, il se redresse quand on lève la main ou quand la page défile
    const leve = p => p.pointerType !== 'mouse' && lache()
    e.classList.add('q9-vif')
    const l = [['pointerdown', suit], ['pointermove', suit], ['pointerleave', lache], ['pointercancel', lache], ['pointerup', leve]]
    l.forEach(([n, f]) => e.addEventListener(n, f))
    return () => { l.forEach(([n, f]) => e.removeEventListener(n, f)); lache(); e.classList.remove('q9-vif') }
  }, [])
  return ref
}
