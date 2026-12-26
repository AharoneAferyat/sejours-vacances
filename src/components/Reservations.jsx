import { useState } from 'react'
import MonBillet from './MonBillet'
import { genId } from '../utils'
import { annulable, avertir } from '../utils/dire'
import { safeUrl } from '../utils/safe'
import { avantHeure, rangeResas, TYPES_RESA } from '../utils/resas'
import { cap, jourCourt } from '../utils/texte'
import { ChampDate, ChampHeure, Choix } from './Champs'
import Fenetre from './Fenetre'

const VIDE = { type: 'transport', titre: '', ref: '', date: '', heure: '', lieu: '', lien: '', note: '', vid: '', place: '', ligne: '', avance: '', prive: true }

function Modifier({ resa, voyageurs, moi, trip, onSave, onClose }) {
  const [r, setR] = useState(resa)
  const champ = k => ({ value: r[k] || '', onChange: e => setR(x => ({ ...x, [k]: e.target.value })) })
  const [lecture, setLecture] = useState(false)
  // Le code est lu sur l'appareil, sans l'IA
  const ajouteCode = async e => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    setLecture(true)
    try {
      const codes = (await (await import('../utils/codes')).lireCodes(f)).map(({ texte, ...c }) => c)
      codes.length ? setR(x => ({ ...x, codes })) : avertir("Je ne trouve pas de QR code dans ce fichier. Essaie avec le PDF du billet, ou une photo bien nette.")
    } catch (x) { console.warn('Code :', x); avertir("Ce fichier ne passe pas. Essaie avec le PDF du billet, ou une photo bien nette.") }
    setLecture(false)
  }
  const qui = r.prive ? 'prive' : r.vid || ''
  const enregistre = e => {
    e.preventDefault()
    if (!r.titre.trim()) return avertir('Donne un nom à cette réservation')
    if (r.lien?.trim() && !safeUrl(r.lien)) return avertir("Colle l'adresse entière du lien, avec https://")
    onSave({ ...r, titre: r.titre.trim(), vid: r.prive ? moi : r.vid === moi ? '' : r.vid })
  }
  return (
    <Fenetre titre={resa.id ? 'Modifier la réservation' : 'Nouvelle réservation'} onClose={onClose} fermer="Annuler">
      <form onSubmit={enregistre}>
        <div className="form-row">
          <div className="form-group"><label htmlFor="resa-titre">Nom</label><input id="resa-titre" maxLength={90} placeholder="Train aller" {...champ('titre')} /></div>
          <div className="form-group"><label htmlFor="resa-type">Type</label><Choix id="resa-type" etiquette="Type" {...champ('type')}>{TYPES_RESA.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Choix></div>
        </div>
        <div className="form-group"><label htmlFor="resa-ref">Référence</label><input id="resa-ref" maxLength={60} autoComplete="off" placeholder="QX7B2K" {...champ('ref')} /></div>
        <div className="form-row">
          <div className="form-group"><label htmlFor="resa-date">Date</label><ChampDate id="resa-date" etiquette="Date" ouvre={trip.startDate} du={trip.startDate} au={trip.endDate} {...champ('date')} /></div>
          <div className="form-group"><label htmlFor="resa-heure">Heure</label><ChampHeure id="resa-heure" etiquette="Heure" {...champ('heure')} /></div>
        </div>
        <div className="form-group"><label htmlFor="resa-lieu">Adresse ou gare</label><input id="resa-lieu" maxLength={200} {...champ('lieu')} /></div>
        <div className="form-group"><label htmlFor="resa-qui">Pour qui ?</label>
          <Choix id="resa-qui" etiquette="Pour qui" value={qui} onChange={e => { const v = e.target.value; setR(x => ({ ...x, prive: v === 'prive', vid: v === 'prive' ? moi : v })) }}><option value="prive">Pour moi</option><option value="">Pour le groupe</option>{voyageurs.filter(v => v.id !== moi).map(v => <option key={v.id} value={v.id}>Pour {v.name}</option>)}</Choix>
          <small>{r.prive ? 'Toi seul peux voir ce billet.' : 'Tout le groupe voit ce billet et sa référence.'}</small>
        </div>
        <div className="form-row">
          <div className="form-group"><label htmlFor="resa-place">Place</label><input id="resa-place" maxLength={40} placeholder="Voit. 12, pl. 45" {...champ('place')} /></div>
          <div className="form-group"><label htmlFor="resa-ligne">Ligne ou numéro</label><input id="resa-ligne" maxLength={40} placeholder="TGV 6421" {...champ('ligne')} /></div>
        </div>
        <div className="form-group">
          <span className="q9-etiquette">QR code</span>
          {r.codes?.length ? <p className="q9-code-pret">{r.codes.length > 1 ? `${r.codes.length} codes enregistrés` : 'Code enregistré'} <button type="button" className="q9-lien" onClick={() => setR(x => ({ ...x, codes: [] }))}>Enlever</button></p>
            : <label className="q9-fichiers"><input type="file" accept="application/pdf,image/*" disabled={lecture} onChange={ajouteCode} />{lecture ? 'Je lis le billet…' : 'Choisir le billet (PDF ou photo)'}</label>}
        </div>
        <div className="form-group"><label htmlFor="resa-lien">Lien (facultatif)</label><input id="resa-lien" inputMode="url" maxLength={500} placeholder="https://…" {...champ('lien')} /></div>
        <div className="form-group"><label htmlFor="resa-note">Note (facultatif)</label><input id="resa-note" maxLength={300} placeholder="Prendre une pièce d'identité" {...champ('note')} /></div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}

// La référence, en gros, à montrer au contrôleur ou à copier
export function Reference({ r }) {
  const [copie, setCopie] = useState(false)
  if (!r.ref) return null
  return <button className="q9-ref" aria-label={`Copier la référence ${r.ref}`} onClick={async () => { try { await navigator.clipboard.writeText(r.ref); setCopie(true); setTimeout(() => setCopie(false), 2000) } catch { avertir(r.ref) } }}><b>{r.ref}</b><small>{copie ? 'Copiée' : 'Copier'}</small></button>
}

export default function Reservations({ trip, moi, onChange, onAjouter }) {
  const [ouverte, setOuverte] = useState(null)
  const [montre, setMontre] = useState(null)
  const resas = rangeResas(trip.resas || []), voyageurs = trip.voyageurs || []
  const change = fn => onChange(t => ({ resas: fn(t.resas || []) }))
  const enregistre = r => { change(l => (r.id ? l.map(x => (x.id === r.id ? { ...x, ...r } : x)) : [...l, { ...r, id: genId('resa') }])); setOuverte(null) }
  const qui = r => (r.prive ? 'Pour toi seul' : !r.vid ? 'Pour le groupe' : r.vid === moi ? 'Pour toi, visible par le groupe' : `Pour ${voyageurs.find(v => v.id === r.vid)?.name || 'un voyageur'}`)
  return (
    <section className="q9-soleil" id="billets">
      <div className="q9-in">
        <h2>Billets et réservations</h2>
        <p>{resas.length ? 'Un billet « pour toi seul » reste caché aux autres. Tout s\'ouvre sans réseau si le séjour a déjà été ouvert sur ton téléphone.' : 'Numéros de train, références, adresses : rangez-les ici, vous les aurez sous la main le jour J.'}</p>
        {resas.length > 0 && <ul className="q9-resas">
          {resas.map(r => (
            <li key={r.id} data-ligne={r.id}>
              <small>{[TYPES_RESA.find(t => t[0] === r.type)?.[1], qui(r)].filter(Boolean).join(', ')}</small>
              <h3>{r.titre}</h3>
              {(r.date || r.heure) && <p><b>{[r.date && cap(jourCourt(r.date)), r.heure].filter(Boolean).join(', ')}</b></p>}
              {r.lieu && <p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.lieu)}`} target="_blank" rel="noreferrer">{r.lieu}</a></p>}
              {(r.place || r.ligne || avantHeure(r)) && <p>{[r.ligne, r.place, avantHeure(r) && `sois là à ${avantHeure(r)}`].filter(Boolean).join(', ')}</p>}
              {r.note && <p>{r.note}</p>}
              {r.codes?.length > 0 && <button className="q9-btn q9-jaune" onClick={() => setMontre(r)} aria-label={`Montrer le billet ${r.titre}`}>Montrer mon billet</button>}
              <Reference r={r} />
              <p className="q9-outils">
                {safeUrl(r.lien) && <a className="q9-lien" href={safeUrl(r.lien)} target="_blank" rel="noreferrer">Ouvrir le lien</a>}
                <button className="q9-lien" onClick={() => setOuverte(r)} aria-label={`Modifier ${r.titre}`}>Modifier</button>
                <button className="q9-lien" onClick={() => annulable('Réservation supprimée', () => change(l => l.filter(x => x.id !== r.id)))} aria-label={`Supprimer ${r.titre}`}>Supprimer</button>
              </p>
            </li>
          ))}
        </ul>}
        <div className="q9-actions"><button className="q9-btn" onClick={onAjouter}>Donner un billet à l'IA</button><button className="q9-btn q9-vide" onClick={() => setOuverte(VIDE)}>Écrire une réservation</button></div>
      </div>
      {montre && <MonBillet r={montre} onClose={() => setMontre(null)} />}
      {ouverte && <Modifier resa={ouverte} voyageurs={voyageurs} moi={moi} trip={trip} onSave={enregistre} onClose={() => setOuverte(null)} />}
    </section>
  )
}
