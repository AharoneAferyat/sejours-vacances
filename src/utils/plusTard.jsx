import { useEffect, useState } from 'react'

// Les écrans qu'on n'ouvre pas à chaque visite sont dans des fichiers à part : le site s'affiche plus vite.
// Ils arrivent juste après, pendant que la page est calme (toutCharge), donc on n'attend presque jamais.
const ecrans = []

// `discret` : un petit bandeau, qui arrive sans qu'on annonce son chargement
export function plusTard(importe, discret) {
  let Ecran = null, enCours = null
  const charge = () => (enCours ||= importe().then(m => { Ecran = m }, e => { enCours = null; throw e }))
  ecrans.push(charge)
  return function PlusTard(props) {
    const [etat, setEtat] = useState(Ecran ? 'la' : 'attend')
    useEffect(() => {
      if (etat !== 'attend') return
      let ici = true
      charge().then(() => ici && setEtat('la'), e => { console.warn('Écran :', e.message); if (ici) setEtat('rate') })
      return () => { ici = false }
    }, [etat])
    if (Ecran) return <Ecran {...props} />
    if (discret) return null
    if (etat === 'attend') return <p role="status">Chargement…</p>
    // Pas de réseau, ou une nouvelle version du site vient de remplacer ce fichier
    return <p className="q9-alerte" role="alert"><span><b>Cet écran n'a pas pu s'ouvrir.</b> Vérifie ta connexion, puis recharge la page.</span><button className="q9-lien" onClick={() => window.location.reload()}>Recharger la page</button></p>
  }
}

export const toutCharge = () => Promise.allSettled(ecrans.map(f => f()))
