import { useEffect } from 'react'

// Fenêtre au centre sur ordinateur, en bas de l'écran sur téléphone
export default function Fenetre({ titre, onClose, fermer = 'Fermer', children }) {
  useEffect(() => {
    const fn = e => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', fn)
    return () => document.removeEventListener('keydown', fn)
  }, [onClose])
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titre} style={{ maxWidth: 460 }}>
        <h2>{titre}</h2>
        {children}
        <div className="modal-actions"><button className="btn" onClick={onClose}>{fermer}</button></div>
      </div>
    </div>
  )
}
