import { useEffect, useState } from 'react'
import { Coche } from '../components/Champs'
import { OPTIONS } from '../options'
import { alertesPretes, allume, essaie, etatAlertes, eteint } from '../utils/alertesTel'
import { avertir } from '../utils/dire'
import { useInstallation } from '../utils/installation'

const ETAPES = {
  iphone: ['Ouvre Wagon 9 dans Safari.', "Touche le bouton Partager : un carré avec une flèche vers le haut. S'il n'est pas visible, il est derrière les trois points.", "Choisis « Sur l'écran d'accueil », puis « Ajouter »."],
  android: ['Ouvre Wagon 9 dans Chrome.', 'Touche les trois points, en haut à droite.', "Choisis « Ajouter à l'écran d'accueil », puis « Installer »."],
  ordinateur: ['Ouvre Wagon 9 dans Chrome ou Edge.', "Clique sur la petite icône d'installation, à droite de l'adresse du site.", 'Confirme avec « Installer ».'],
}

export function Installer() {
  const { faite, installe, appareil } = useInstallation()
  if (faite) return null
  return (
    <div className="info-card" id="installer">
      <h3>Installer Wagon 9</h3>
      <p>{appareil === 'ordinateur' ? 'Il aura sa propre fenêtre et son icône.' : "Il aura son icône sur ton écran d'accueil, comme une appli."}{appareil === 'iphone' ? " Sur iPhone, c'est nécessaire pour recevoir les alertes." : ''}</p>
      {installe ? <button className="btn btn-primary" onClick={installe}>Installer Wagon 9</button>
        : <ol className="q9-etapes">{ETAPES[appareil].map(t => <li key={t}>{t}</li>)}</ol>}
    </div>
  )
}

export function AlertesTel({ uid }) {
  const [pret, setPret] = useState(false), [etat, setEtat] = useState(''), [occupe, setOccupe] = useState(false)
  useEffect(() => { alertesPretes().then(c => setPret(!!c)); etatAlertes(uid).then(setEtat) }, [uid])
  if (!OPTIONS.alertesTel || !pret || !etat || etat === 'impossible') return null
  const change = async on => {
    setOccupe(true)
    if (!on) { await eteint(uid); setEtat('off') } else {
      const r = await allume(uid)
      setEtat(r === 'erreur' ? 'off' : r)
      if (r === 'erreur') avertir("Les alertes n'ont pas pu s'allumer. Réessaie dans un instant.")
      if (r === 'on') await teste()
    }
    setOccupe(false)
  }
  const teste = async () => { const { envoye, limite } = await essaie(); if (!envoye) avertir(limite ? "Assez d'essais pour aujourd'hui." : "L'alerte d'essai n'est pas partie. Réessaie dans un instant.") }
  return (
    <div className="info-card">
      <h3>Alertes sur cet appareil</h3>
      <p>Une semaine avant, la veille, et deux heures avant un rendez-vous, un train ou un vol. Même quand Wagon 9 est fermé.</p>
      {etat === 'installer' ? <p>Sur iPhone, installe d'abord Wagon 9 : les étapes sont juste au-dessus. Ouvre-le ensuite avec son icône, et reviens ici.</p>
        : etat === 'bloque' ? <p>Les notifications de Wagon 9 sont bloquées sur cet appareil. Autorise-les dans les réglages du navigateur ou du téléphone, puis reviens ici.</p>
          : <><Coche on={etat === 'on'} onChange={v => !occupe && change(v)}>{occupe ? 'Un instant…' : 'Me prévenir sur cet appareil'}</Coche>
            {etat === 'on' && <button className="btn" onClick={teste}>Envoyer une alerte d'essai</button>}</>}
    </div>
  )
}
