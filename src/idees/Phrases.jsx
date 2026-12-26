import { useState } from 'react'
import { LANGUES, languesDe, PHRASES } from '../data/phrases'
import { Choix } from '../components/Champs'
import { avertir } from '../utils/dire'

// La voix vient de l'appareil. Sans voix dans cette langue, on ne propose pas d'écouter.
const parle = typeof window !== 'undefined' && 'speechSynthesis' in window
function ecoute(texte, code) {
  const voix = speechSynthesis.getVoices(), la = voix.find(v => v.lang.replace('_', '-').toLowerCase().startsWith(code.slice(0, 2)))
  if (voix.length && !la) return avertir('Ton appareil n\'a pas de voix dans cette langue. Sers-toi de la prononciation écrite.')
  speechSynthesis.cancel()
  const d = new SpeechSynthesisUtterance(texte.replace(/\s*\([^)]*\)/g, ''))
  d.lang = code; d.rate = .85
  if (la) d.voice = la
  speechSynthesis.speak(d)
}

export default function Phrases({ zone }) {
  const { langue, chezSoi } = languesDe(zone)
  const [choisie, setChoisie] = useState(''), [ouvert, setOuvert] = useState(false)
  const id = choisie || langue || Object.keys(LANGUES)[0], [nom, code, liste] = LANGUES[id]
  // En France, ou tant qu'on ne sait pas où c'est, la liste attend qu'on la demande
  if (!langue && !ouvert) return (
    <section id="phrases"><div className="q9-in"><h2>Quelques mots sur place</h2><p>{chezSoi ? 'Ici, on parle français. Un détour par un autre pays ?' : 'Dix phrases utiles, lisibles sans réseau.'}</p><button className="q9-btn" onClick={() => setOuvert(true)}>Choisir une langue</button></div></section>
  )
  return (
    <section id="phrases"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Quelques mots sur place</h2>
        <p>Dix phrases utiles, lisibles sans réseau. En dessous, comment les dire à voix haute.</p>
        <div className="form-group"><label htmlFor="phrases-langue">Langue</label><Choix id="phrases-langue" etiquette="Langue" value={id} onChange={e => setChoisie(e.target.value)}>{Object.entries(LANGUES).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</Choix></div>
      </div>
      <div className="q9-carte">
        <ul className="q9-phrases" aria-label={nom}>{liste.map(([ecrit, dire], i) => (
          <li key={i}><span><small>{id === 'en' && i === 8 ? 'Parlez-vous français ?' : PHRASES[i]}</small><b lang={code} dir={id === 'ar' ? 'rtl' : undefined}>{ecrit}</b><small>{dire}</small></span>
            {parle && <button className="q9-lien" aria-label={`Écouter : ${PHRASES[i]}`} onClick={() => ecoute(ecrit, code)}>Écouter</button>}</li>
        ))}</ul>
      </div>
    </div></section>
  )
}
