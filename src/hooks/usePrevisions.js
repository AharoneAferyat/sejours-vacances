import { useEffect, useState } from 'react'
import { meteoDuSejour } from '../utils/meteoValise'

// Les jours prévus pour ces lieux, ou null tant qu'on ne sait pas. Sans réseau : null aussi, plutôt qu'une erreur.
export function usePrevisions(lieux, actif) {
  const cle = JSON.stringify(lieux)
  const [lu, setLu] = useState(null)
  useEffect(() => {
    if (!actif || !lieux.length) return
    let ici = true
    meteoDuSejour(JSON.parse(cle)).then(jours => ici && setLu({ cle, jours })).catch(() => {})
    return () => { ici = false }
  }, [cle, actif])
  return lu?.cle === cle ? lu.jours : null
}
