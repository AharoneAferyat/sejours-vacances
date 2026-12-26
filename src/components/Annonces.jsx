import { useEffect, useRef, useState } from 'react'
import { branche } from '../utils/dire'

const VERBES = ['Supprimer', 'Quitter', 'Retirer', 'Refuser', 'Clore', 'Archiver', 'Ajouter', 'Allonger', 'Vider', 'Enregistrer', 'Effacer', 'Confier']

function Question({ q, fin }) {
  const non = useRef(null)
  const coupe = q.message.search(/\?/) + 1
  const titre = coupe ? q.message.slice(0, coupe) : q.message, suite = coupe ? q.message.slice(coupe).trim() : ''
  const verbe = VERBES.find(v => q.message.toLowerCase().startsWith(v.toLowerCase())) || 'Oui'
  useEffect(() => {
    const avant = document.activeElement
    non.current?.focus()
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); fin(false) } }
    document.addEventListener('keydown', touche, true)
    return () => { document.removeEventListener('keydown', touche, true); avant?.focus?.({ preventScroll: true }) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const tab = e => { if (e.key === 'Tab') { e.preventDefault(); const l = [...e.currentTarget.querySelectorAll('button')]; l[(l.indexOf(document.activeElement) + 1) % l.length].focus() } }
  return (
    <div className="q9-voile sombre" onClick={e => e.target === e.currentTarget && fin(false)}>
      <div className="q9-question" role="alertdialog" aria-modal="true" aria-label={titre} onKeyDown={tab}>
        <h2>{titre}</h2>
        {suite && <p>{suite}</p>}
        <div><button ref={non} className="q9-btn" onClick={() => fin(false)}>{verbe === 'Oui' ? 'Non' : 'Annuler'}</button><button className={`q9-btn ${/Supprimer|Quitter|Retirer|Effacer|Delete|Leave|Remove|Clear|Erase/.test(verbe) ? 'danger' : 'q9-jaune'}`} onClick={() => fin(true)}>{verbe}</button></div>
      </div>
    </div>
  )
}

export default function Annonces() {
  const [question, setQuestion] = useState(null)
  const [annonce, setAnnonce] = useState(null)
  useEffect(() => branche(x => (x.reponse ? setQuestion(avant => { avant?.reponse(false); return x }) : setAnnonce(x))), [])
  useEffect(() => { if (!annonce) return; const t = setTimeout(() => setAnnonce(null), (annonce.retour ? 6000 : 3000) + annonce.message.length * 55); return () => clearTimeout(t) }, [annonce])
  return (
    <>
      {question && <Question q={question} fin={r => { question.reponse(r); setQuestion(null) }} />}
      <div className="q9-annonce" role="alert">{annonce && <p key={annonce.id}>{annonce.message}{annonce.retour ? <button onClick={() => { annonce.retour(); setAnnonce(null) }}>Annuler</button> : <button aria-label="Fermer le message" onClick={() => setAnnonce(null)}>OK</button>}</p>}</div>
    </>
  )
}
