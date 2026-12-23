import { useEffect, useMemo, useState } from 'react'
import Fenetre from '../components/Fenetre'
import { Coche } from '../components/Champs'
import { bilanImage, chiffres, FORMATS } from '../utils/bilanImage'
import { visitPhoto } from '../utils/photos'
import { photoDest, tripPhoto } from '../utils/tripPhoto'

// Le bilan du séjour en image, pour une story ou un message. Tout se fait sur l'appareil.
export default function Bilan({ trip, moi, photos, onClose }) {
  const { moments } = useMemo(() => chiffres(trip, moi), [trip, moi])
  const paysage = tripPhoto(trip), auteur = visitPhoto(photoDest(trip))
  const [format, setFormat] = useState('story')
  const [photo, setPhoto] = useState(photos[0]?.data || paysage)
  const [choix, setChoix] = useState(moments.slice(0, 3))
  const [prenoms, setPrenoms] = useState(false)
  const [image, setImage] = useState(null)
  const [note, setNote] = useState('')

  useEffect(() => {
    let ici = true, url
    bilanImage(trip, { moi, format, photo, moments: choix, prenoms, credit: photo === auteur?.url ? auteur.credit : '' })
      .then(b => { if (ici) { url = URL.createObjectURL(b); setImage({ b, url }) } })
      .catch(() => ici && setNote("L'image n'a pas pu être créée. Essaie une autre photo."))
    return () => { ici = false; if (url) URL.revokeObjectURL(url) }
  }, [format, photo, choix, prenoms])

  const fichier = () => new File([image.b], `${trip.name.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'sejour'}-${format}.png`, { type: 'image/png' })
  const enregistre = () => { const f = fichier(), a = Object.assign(document.createElement('a'), { href: image.url, download: f.name }); a.click(); setNote('Image enregistrée. Ajoute-la à ta story depuis ta galerie.') }
  const partage = () => navigator.share({ files: [fichier()] }).catch(e => { if (e.name !== 'AbortError') setNote("Le partage n'a pas marché. Enregistre l'image, puis envoie-la.") })
  const peut = image && navigator.canShare?.({ files: [fichier()] })
  const max = format === 'story' ? 3 : 2
  const bascule = m => setChoix(l => { const vus = l.slice(0, max); return vus.includes(m) ? vus.filter(k => k !== m) : [...vus, m].slice(-max) })

  return (
    <Fenetre titre="Ton souvenir à partager" onClose={onClose}>
      <div className="q9-onglets petit" role="group" aria-label="Format">{Object.entries(FORMATS).map(([id, f]) => <button key={id} type="button" aria-pressed={format === id} onClick={() => setFormat(id)}>{f.nom}</button>)}</div>
      <div className="q9-bilan-vue">{image ? <img src={image.url} alt={`Souvenir du séjour ${trip.name}`} /> : <p role="status">Je prépare l'image</p>}</div>
      <div className="q9-actions q9-bilan-boutons">
        {peut && <button className="q9-btn q9-jaune" onClick={partage}>Partager</button>}
        <button className={`q9-btn${peut ? '' : ' q9-jaune'}`} disabled={!image} onClick={enregistre}>Enregistrer l'image</button>
      </div>
      <p className="q9-bilan-note" role="status">{note}</p>
      <h3>La photo</h3>
      <div className="q9-bilan-photos">
        {[{ id: 'paysage', data: paysage }, ...photos].map((p, i) => <button key={p.id} aria-pressed={photo === p.data} aria-label={i ? `Photo ${i} du séjour` : 'Le paysage'} onClick={() => setPhoto(p.data)}><img src={p.data} alt="" /></button>)}
      </div>
      {!photos.length && <p>Ajoute des photos dans « Voir les photos » pour en mettre une à toi.</p>}
      {moments.length > 0 && <><h3>Les meilleurs moments</h3><p>{max === 3 ? 'Trois' : 'Deux'} au maximum sur l'image.</p><div className="q9-idees">{moments.map(m => <button key={m} aria-pressed={choix.slice(0, max).includes(m)} onClick={() => bascule(m)}>{m}</button>)}</div></>}
      {trip.voyageurs?.length > 1 && <div className="q9-bilan-noms"><Coche on={prenoms} onChange={setPrenoms}>Écrire les prénoms des autres</Coche></div>}
    </Fenetre>
  )
}
