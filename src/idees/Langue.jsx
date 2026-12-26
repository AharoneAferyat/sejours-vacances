import { OPTIONS } from '../options'
import { avertir } from '../utils/dire'
import { changeLangue, EN } from '../langue'

// L'autre langue du site, écrite dans cette langue : on la reconnaît même sans lire celle qui est affichée
const AUTRE = EN ? 'fr' : 'en'
export default function Langue({ className = 'q9-lien' }) {
  if (!OPTIONS.anglais) return null
  return <button type="button" lang={AUTRE} className={className} onClick={() => (navigator.onLine ? changeLangue(AUTRE) : avertir('Il faut du réseau pour changer de langue.'))}>{EN ? 'Lire en français' : 'Read in English'}</button>
}
