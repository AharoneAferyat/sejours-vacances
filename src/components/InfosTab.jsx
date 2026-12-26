import { annulable, avertir, demander } from '../utils/dire'
import { useState } from 'react'
import { Choix } from './Champs'
import Reservations from './Reservations'
import { useWeather } from '../hooks/useWeather'
import { useFuseau } from '../idees/SurPlace'
import { urgences } from '../utils/urgences'
import { cap, jourCourt } from '../utils/texte'
import { OPTIONS } from '../options'
import Traduire from '../idees/Traduire'
import Phrases from '../idees/Phrases'

const ICONS = ['📋','🏕','🚄','📞','🗺','🛡','🚌','🍽','💊','🏥','💰','🔑','⚠️','📸','🎒','🌤','🏊','⛷','🦌','🌿','🏔','🌊','🎯','📍','🗓','💡']

function BlockForm({ initial, onSave, onClose }) {
  const [form, setForm] = useState(initial || { icon: '📋', title: '', content: '' })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  return (
    <div className="info-card" style={{ border: '2px solid var(--green)' }}>
      <div style={{ display: 'flex', gap: '.3rem', flexWrap: 'wrap', marginBottom: '.6rem' }}>
        {ICONS.map(ic => (
          <button type="button" key={ic} className={`emoji-btn${form.icon === ic ? ' sel' : ''}`} aria-pressed={form.icon === ic} onClick={() => set('icon', ic)}>{ic}</button>
        ))}
      </div>
      <div className="form-group">
        <label>Titre</label>
        <input value={form.title} onChange={e => set('title', e.target.value)} placeholder="ex: Parking, urgences" />
      </div>
      <div className="form-group">
        <label>Contenu</label>
        <textarea value={form.content} onChange={e => set('content', e.target.value)}
          rows={6} placeholder={'• Info 1\n• Info 2\n\n**Texte en gras**\nhttps://lien.com'} />
      </div>
      <div className="form-group"><label htmlFor="info-qui">Pour qui ?</label><Choix id="info-qui" etiquette="Pour qui" value={form.prive ? 'moi' : ''} onChange={e => set('prive', e.target.value === 'moi')}><option value="">Pour le groupe</option><option value="moi">Pour moi</option></Choix></div>
      <div style={{ display: 'flex', gap: '.4rem', justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" onClick={() => {
          if (!form.title.trim()) return avertir('Donne un titre à cette info')
          onSave(form)
        }}>Enregistrer</button>
      </div>
    </div>
  )
}

function renderContent(text) {
  if (!text) return null
  return text.split('\n').map((line, i) => {
    const urlMatch = line.match(/https?:\/\/\S+/)
    if (urlMatch && !line.includes('**')) {
      const url = urlMatch[0]
      const label = line.replace(url, '').replace(/^[:\s]+/, '').trim()
      return (
        <div key={i}>
          {label && <span>{label} </span>}
          <a href={url} target="_blank" rel="noreferrer" style={{ color: 'var(--green)', fontWeight: 500 }}>{url} ↗</a>
        </div>
      )
    }
    const parts = line.split(/\*\*(.*?)\*\*/g)
    const rendered = parts.map((p, j) => j % 2 === 1 ? <strong key={j}>{p}</strong> : p)
    return <div key={i}>{rendered.some(Boolean) ? rendered : '\u00A0'}</div>
  })
}


export default function InfosTab({ uid, voitures, trip, moi, onChange, onUpdateTrip, onEditTrip, onAjouter }) {
  const { weather } = useWeather(trip?.lat, trip?.lon), zone = useFuseau(trip?.lat, trip?.lon, weather?.zone)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const blocks = trip?.infoBlocks || []

  const save = (block) => {
    const newBlocks = blocks.map(b => b.id === block.id ? block : b)
    onUpdateTrip({ infoBlocks: newBlocks })
    setEditingId(null)
  }

  const add = (form) => {
    onUpdateTrip({ infoBlocks: [...blocks, { ...form, id: 'info_' + Date.now() }] })
    setAdding(false)
  }

  const del = (id) => {
    onUpdateTrip({ infoBlocks: blocks.filter(b => b.id !== id) })
  }

  if (!trip) return null

  const adresse = trip.accommodation, [phrase, numeros] = urgences(zone)
  return (
    <>
      <section className="q9-bleu">
        <div className="q9-in q9-duo q9-haut" data-ligne="logement">
          <div>
            <h2>Où vous dormez</h2>
            <p>{adresse || 'Pas encore de logement. Ajoute son adresse en modifiant le séjour.'}</p>
            <div className="q9-actions">
              {adresse && <a className="q9-btn" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`} target="_blank" rel="noreferrer">Voir sur la carte</a>}
              <button className="q9-btn" onClick={onEditTrip}>{adresse ? 'Modifier' : 'Ajouter le logement'}</button>
            </div>
          </div>
          <ul className="q9-lignes">
            {trip.startDate && <li><b>Arrivée</b><b>{cap(jourCourt(trip.startDate))}</b></li>}
            {trip.endDate && <li><b>Départ</b><b>{cap(jourCourt(trip.endDate))}</b></li>}
            {trip.accommodationPhone && <li><b>Téléphone</b><a href={`tel:${trip.accommodationPhone.replace(/\s/g, '')}`}>{trip.accommodationPhone}</a></li>}
          </ul>
        </div>
      </section>

      <Reservations trip={trip} moi={moi} onChange={onChange} onAjouter={onAjouter} />

      {voitures}

      <section>
        <div className="q9-in">
          <h2>Bon à savoir</h2>
          <p>Code de la porte, contacts, accès : le groupe voit ces infos, sauf celles que tu gardes pour toi.</p>
          <div className="q9-infos">
            {blocks.map(block => (editingId === block.id
              ? <BlockForm key={block.id} initial={block} onSave={save} onClose={() => setEditingId(null)} />
              : (
                <article key={block.id} data-ligne={block.id}>
                  <h3>{block.icon} {block.title}</h3>{block.prive && <small className="q9-pour">Pour toi seul</small>}
                  <div>{renderContent(block.content)}</div>
                  <p className="q9-outils"><button className="q9-lien" onClick={() => setEditingId(block.id)}>Modifier</button><button className="q9-lien" onClick={async () => await demander(`Supprimer « ${block.title} » ?`) && annulable('Info supprimée', () => del(block.id))}>Supprimer</button></p>
                </article>
              )))}
            {adding && <BlockForm onSave={add} onClose={() => setAdding(false)} />}
          </div>
          {!adding && <div className="q9-actions"><button className="q9-btn q9-jaune" onClick={onAjouter}>Donner un document à l'IA</button><button className="q9-btn" onClick={() => setAdding(true)}>Écrire une info</button></div>}
        </div>
      </section>

      {OPTIONS.traduire && !trip.closed && <Traduire trip={trip} moi={moi} uid={uid} />}

      {OPTIONS.phrases && !trip.closed && <Phrases key={zone} zone={zone} />}

      <section className="q9-nuit">
        <div className="q9-in">
          <h2>En cas de besoin</h2>
          <p>{phrase}</p>
          <div className="q9-secours">{numeros.map(([n, l]) => <a key={n} href={`tel:${n}`}><b>{n}</b>{l}</a>)}</div>
        </div>
      </section>
    </>
  )
}
