import { useEffect, useState } from 'react'
import Fenetre from '../components/Fenetre'
import { imageTicket, lignesDuTicket } from '../utils/ticketSejour'

// Le ticket sort de la caisse, puis se partage ou s'enregistre
export default function TicketSejour({ trip, onClose }) {
  const [image, setImage] = useState(null), [note, setNote] = useState(''), [t] = useState(() => lignesDuTicket(trip))
  useEffect(() => {
    let la = true, url
    imageTicket(trip).then(b => { if (la) { url = URL.createObjectURL(b); setImage({ b, url }) } }).catch(() => la && setNote("Le ticket n'a pas pu être imprimé. Réessaie."))
    return () => { la = false; if (url) URL.revokeObjectURL(url) }
  }, [])
  const fichier = () => new File([image.b], 'ticket-du-sejour.png', { type: 'image/png' })
  const enregistre = () => { Object.assign(document.createElement('a'), { href: image.url, download: 'ticket-du-sejour.png' }).click(); setNote('Ticket enregistré.') }
  const partage = () => navigator.share({ files: [fichier()] }).catch(e => { if (e.name !== 'AbortError') setNote("Le partage n'a pas marché. Enregistre le ticket, puis envoie-le.") })
  const peut = image && navigator.canShare?.({ files: [fichier()] })
  return (
    <Fenetre titre="Le ticket du séjour" onClose={onClose}>
      <div className="q9-caisse">{image ? <img src={image.url} alt={`Ticket de caisse. ${[...t.achats.map(l => l.join(' ')), `Total du groupe ${t.total}`, t.chacun && `En moyenne ${t.chacun} par personne`, ...t.dettes.map(l => l.join(' '))].filter(Boolean).join('. ')}`} /> : !note && <p role="status">La caisse imprime…</p>}</div>
      <div className="q9-actions q9-bilan-boutons">
        {peut && <button className="q9-btn q9-jaune" onClick={partage}>Partager</button>}
        <button className={`q9-btn${peut ? '' : ' q9-jaune'}`} disabled={!image} onClick={enregistre}>Enregistrer</button>
      </div>
      <p className="q9-bilan-note" role="status">{note}</p>
    </Fenetre>
  )
}
