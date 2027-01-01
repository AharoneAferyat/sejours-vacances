import { useState } from 'react'
import { Fond, ChampDate, Coche, Choix } from './Elements'
import { OPTIONS } from '../options'
import { MAX_JOURS } from './Pistes'
import { ecart, jourCourt, getDaysBetween, getTodayStr, genId, formatDate } from '../utils/base'
import { avertir, demander } from '../utils/dire'
import { DECORS, decorDe, couleurs, Paysage } from './Dessins'
import { rangeEtapes } from '../utils/actions'
import { MonnaieEtape } from './Monnaies'
import { situe } from '../hooks/useWeather'
import { invitedDaysOf, inviteEmail } from '../firebase'
import { tripDates } from '../utils/sejour'

// ─── TripForm ──────────────────────────────────────────────────────────

const COLORS = ['#0F6E56','#185FA5','#A32D2D','#BA7517','#7C3AED','#0891B2','#BE185D','#065F46','#92400E','#1E3A5F']

export function TripForm({ initial: brut, actuel, onSave, onClose, onImport }) {
  // Séjour à étapes : le haut du formulaire est la première étape
  const [initial] = useState(() => { const d = brut?.destinations?.[0]; return d ? { ...brut, destination: d.name, startDate: d.startDate, endDate: d.endDate, color: d.color, lat: d.lat, lon: d.lon, devise: d.devise, headerPhoto: d.headerPhoto, accommodation: d.accommodation, accommodationPhone: d.accommodationPhone, days: d.days || [] } : brut })
  const [form, setForm] = useState(() => initial ? {
    name: initial.name, subtitle: initial.subtitle || '',
    destination: initial.destination || '',
    accommodation: initial.accommodation || '',
    accommodationPhone: initial.accommodationPhone || '',
    startDate: initial.startDate || '', endDate: initial.endDate || '',
    color: initial.color || '#0F6E56', decor: initial.decor || '',
    lat: initial.lat || null, lon: initial.lon || null, devise: initial.devise || '',
  } : {
    name: '', subtitle: '', destination: '', accommodation: '',
    accommodationPhone: '', startDate: '', endDate: '',
    color: '#185FA5', decor: '', lat: null, lon: null, devise: '',
  })

  // Multi-destination: extra destinations (the first one uses main form fields)
  const existingDests = initial?.destinations || []
  const [extraDests, setExtraDests] = useState(
    existingDests.length > 1 ? existingDests.slice(1).map(d => ({
      id: d.id, name: d.name || '', startDate: d.startDate || '', endDate: d.endDate || '',
      accommodation: d.accommodation || '', accommodationPhone: d.accommodationPhone || '', color: d.color || '#A32D2D',
      lat: d.lat || null, lon: d.lon || null, devise: d.devise || '',
    })) : []
  )

  const [cherche, setCherche] = useState(false), [nbJours, setNbJours] = useState(3) // dates pas encore choisies : le groupe les cherche
  const [geocoding, setGeocoding] = useState(false)
  const [geoResult, setGeoResult] = useState(null)
  // Nouvelle ville : l'ancienne position ne vaut plus rien, elle sera recherchée automatiquement
  const set = (k, v) => setForm(f => ({ ...f, [k]: v, ...(k === 'destination' && v !== f.destination ? { lat: null, lon: null, devise: '' } : {}), ...(k === 'accommodation' && v !== f.accommodation ? { lat: null, lon: null } : {}) }))

  const nbDays = form.startDate && form.endDate && form.endDate >= form.startDate
    ? getDaysBetween(form.startDate, form.endDate).length : null

  const handleGeocode = async () => {
    if (!form.accommodation.trim() && !form.destination.trim()) return avertir("Écris d'abord une ville ou une adresse")
    setGeocoding(true)
    const res = await situe(form.accommodation, form.destination)
    setGeocoding(false)
    if (res) {
      setGeoResult(res)
      setForm(f => ({ ...f, lat: res.lat, lon: res.lon }))
    } else {
      avertir(form.destination.trim() ? 'Adresse introuvable. Vérifie le nom de la ville' : "Adresse introuvable. Écris la ville dans 'Destination', elle suffit pour la météo")
    }
  }

  const handleSave = async () => {
    if (!form.name.trim()) return avertir('Donne un nom au séjour')
    if (cherche) {
      if (!form.startDate || !form.endDate) return avertir('Choisis la période où chercher')
      if (form.startDate < getTodayStr()) return avertir('La période commence dans le passé')
      if (ecart(form.startDate, form.endDate) + 1 < nbJours) return avertir(`Il faut au moins ${nbJours} jours entre les deux dates`)
      if (ecart(form.startDate, form.endDate) + 1 > MAX_JOURS) return avertir('Choisis une période de quatre mois au plus')
      return onSave({ id: genId('trip'), ...form, startDate: '', endDate: '', days: [], dispos: { du: form.startDate, au: form.endDate, jours: nbJours, oui: {} } })
    }
    if (!form.startDate || !form.endDate) return avertir("Choisis les dates d'arrivée et de départ")
    if (form.endDate < form.startDate) return avertir("Le départ est avant l'arrivée")

    if (extraDests.some(d => !d.name.trim() || !d.startDate || !d.endDate || d.endDate < d.startDate)) return avertir('Vérifie la ville et les dates de chaque étape')

    const validDates = new Set(getDaysBetween(form.startDate, form.endDate))
    if (validDates.size > 400) return avertir('Vérifie les dates : le séjour dure plus d\'un an')

    // Pendant que la fenêtre était ouverte, quelqu'un a pu changer le programme : on part de la dernière version
    const vraies = actuel?.destinations?.length ? actuel.destinations : null, joursDe = (id, avant) => (vraies ? vraies.find(d => d.id === id)?.days : null) || avant || []
    const premiers = existingDests.length ? joursDe(existingDests[0].id, initial.days) : actuel?.days || initial?.days || []
    if (initial) {
      const garde = (l, d) => l.filter(j => !d || j.date < d.startDate || j.date > d.endDate)
      const partent = [...garde(premiers, form), ...existingDests.slice(1).flatMap(d => garde(joursDe(d.id, d.days), extraDests.find(x => x.id === d.id)))].flatMap(j => j.activities || [])
      if (partent.length && !await demander(`Enregistrer ces dates ? ${partent.length > 1 ? `${partent.length} activités sont` : `« ${partent[0].title} » est`} en dehors, et ${partent.length > 1 ? 'seront supprimées' : 'sera supprimée'} du planning. Déplace-les d'abord si tu veux les garder.`)) return
    }

    let days
    if (initial) {
      // Keep existing days that are IN the range (preserving activities)
      const kept = premiers.filter(d => validDates.has(d.date))
      const keptDates = new Set(kept.map(d => d.date))
      // Add new dates not already present
      const added = [...validDates].filter(d => !keptDates.has(d)).map(date => ({
        id: genId('day'), date, label: formatDate(date),
        type: 'rando', validated: false, activities: []
      }))
      days = [...kept, ...added].sort((a, b) => a.date.localeCompare(b.date))
    } else {
      days = [...validDates].sort().map(date => ({
        id: genId('day'), date, label: formatDate(date),
        type: date === form.startDate || date === form.endDate ? 'voyage' : 'rando',
        validated: false, activities: []
      }))
    }

    onSave({ id: initial?.id || genId('trip'), ...form, days, ...(extraDests.length > 0 ? {
      ...(extraDests.some(d => d.name === brut?.destination) ? { destination: brut.destination } : {}), ...rangeEtapes([
        { id: existingDests[0]?.id || 'dest_main', name: form.destination, startDate: form.startDate, endDate: form.endDate, color: form.color, lat: form.lat, lon: form.lon, devise: form.devise, headerPhoto: initial?.headerPhoto || null, accommodation: form.accommodation, accommodationPhone: form.accommodationPhone, days },
        ...extraDests.map(ed => {
          const edDates = ed.startDate && ed.endDate ? getDaysBetween(ed.startDate, ed.endDate) : []
          const existDest = existingDests.find(d => d.id === ed.id)
          let edDays
          if (existDest?.days) {
            const kept = joursDe(ed.id, existDest.days).filter(d => edDates.includes(d.date))
            const keptDates = new Set(kept.map(d => d.date))
            const added = edDates.filter(d => !keptDates.has(d)).map(date => ({ id: genId('day'), date, label: formatDate(date), validated: false, activities: [] }))
            edDays = [...kept, ...added].sort((a, b) => a.date.localeCompare(b.date))
          } else {
            edDays = edDates.sort().map(date => ({ id: genId('day'), date, label: formatDate(date), validated: false, activities: [] }))
          }
          return { id: ed.id || genId('dest'), name: ed.name, startDate: ed.startDate, endDate: ed.endDate, color: ed.color, lat: ed.lat, lon: ed.lon, devise: ed.devise || '', headerPhoto: existDest?.headerPhoto || null, accommodation: ed.accommodation, accommodationPhone: ed.accommodationPhone || '', days: edDays }
        })
      ]),
    } : existingDests.length ? { destinations: [] } : {}) })
  }

  return (
    <Fond onClose={onClose}>
      <div className="modal" style={{ maxWidth: 540 }}>
        <h2>{initial ? 'Modifier le séjour' : 'Nouveau séjour'}</h2>

        {!initial && <button className="q9-coller" onClick={onImport}><b>Séjour déjà organisé ?</b>Donne la page ou le PDF, l'IA remplit tout.</button>}

        <div className="form-group">
          <label>Nom du séjour *</label>
          <input name="q9-name" value={form.name} onChange={e => set('name', e.target.value)} placeholder="ex: Val d'Isère, Barcelone…" />
        </div>

        <div className="form-group">
          <label>Sous-titre</label>
          <input name="q9-subtitle" value={form.subtitle} onChange={e => set('subtitle', e.target.value)} placeholder="ex: Lacs & Cascades" />
        </div>

        <div className="form-row">
          <div className="form-group"><label htmlFor="sej-debut">{cherche ? 'Pas avant le *' : 'Arrivée *'}</label><ChampDate id="sej-debut" etiquette={cherche ? 'Pas avant le' : 'Arrivée'} value={form.startDate} du={form.startDate} au={form.endDate} ouvre={form.endDate} onChange={e => set('startDate', e.target.value)} /></div>
          <div className="form-group"><label htmlFor="sej-fin">{cherche ? 'Pas après le *' : 'Départ *'}</label><ChampDate id="sej-fin" etiquette={cherche ? 'Pas après le' : 'Départ'} value={form.endDate} du={form.startDate} au={form.endDate} ouvre={form.startDate} onChange={e => set('endDate', e.target.value)} /></div>
        </div>

        {!initial && OPTIONS.dispos && !extraDests.length && <div className="form-group"><Coche on={cherche} onChange={setCherche}>On cherche encore la date ensemble</Coche>
          {cherche && <><small>Chacun cochera ses jours libres, et Wagon 9 trouvera la meilleure période.</small>
            <label htmlFor="sej-jours" style={{ marginTop: 12 }}>Combien de jours sur place ?</label><Choix id="sej-jours" etiquette="Nombre de jours" value={nbJours} onChange={e => setNbJours(+e.target.value)}>{Array.from({ length: 21 }, (_, i) => <option key={i} value={i + 1}>{i ? `${i + 1} jours` : 'Une journée'}</option>)}</Choix></>}</div>}

        {nbDays !== null && !cherche && (
          <div style={{ fontSize: '.8rem', color: 'var(--green)', marginBottom: '.75rem', fontWeight: 500 }}>
            {nbDays} jour{nbDays > 1 ? 's' : ''}
            {initial
              ? <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}> · les jours hors de cette plage seront supprimés, les nouveaux ajoutés</span>
              : <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}> · {nbDays} journées créées automatiquement</span>}
          </div>
        )}

        <div className="form-group">
          <label>Adresse hébergement</label>
          <input name="accommodation" value={form.accommodation} onChange={e => set('accommodation', e.target.value)}
            placeholder="ex: 116 Avenue Olympique" />
        </div>

        <div className="form-group">
          <label>Destination (ville)</label>
          <input name="q9-destination" value={form.destination} onChange={e => set('destination', e.target.value)}
            placeholder="ex: Val d'Isère, Barcelone…" />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', marginBottom: '.9rem' }}>
          <button className="btn btn-primary" onClick={handleGeocode} disabled={geocoding} style={{ fontSize: '.8rem' }}>
            {geocoding ? 'Je cherche…' : 'Trouver sur la carte'}
          </button>
          {form.lat && (
            <span style={{ fontSize: '.8rem', color: 'var(--green)', fontWeight: 500 }}>
              Trouvé : {geoResult ? geoResult.name.split(',').slice(0, geoResult.ville ? 1 : 3).join(',') : `${form.lat?.toFixed(3)}, ${form.lon?.toFixed(3)}`}
              {geoResult?.ville && form.accommodation.trim() && ' (la ville seulement : la carte ne connaît pas cette rue)'}
            </span>
          )}
        </div>

        {OPTIONS.monnaies && <div className="form-group">
          <label htmlFor="sejour-devise">Monnaie sur place</label>
          <MonnaieEtape id="sejour-devise" etape={{ name: form.destination || form.name, lat: form.lat, lon: form.lon }} value={form.devise} onChange={d => set('devise', d)} />
        </div>}

        <div className="form-group">
          <label>Téléphone hébergement</label>
          <input name="q9-accommodationPhone" value={form.accommodationPhone} onChange={e => set('accommodationPhone', e.target.value)}
            placeholder="ex: 04 79 06 19 65" />
        </div>

        <div className="form-group">
          <span className="q9-etiquette">Décor</span>
          <div className="q9-decors" role="group" aria-label="Décor">
            {[{ id: '', nom: 'Automatique' }, ...DECORS].map(d => (
              <button type="button" key={d.id} aria-pressed={form.decor === d.id} onClick={() => set('decor', d.id)}>
                <span style={{ background: couleurs().sky }}><Paysage c={couleurs()} decor={d.id || decorDe({ ...initial, ...form, decor: '' })} /></span>{d.nom}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label>Couleur du séjour</label>
          <div style={{ display: 'flex', gap: '.4rem', flexWrap: 'wrap', marginTop: '.3rem' }}>
            {COLORS.map(c => (
              <button type="button" key={c} className="q9-pastille" aria-label={`Couleur ${c}`} aria-pressed={form.color === c} onClick={() => set('color', c)} style={{ background: c }} />
            ))}
          </div>
        </div>

        {/* ── ÉTAPES SUPPLÉMENTAIRES ── */}
        {extraDests.length > 0 && (
          <div style={{ marginBottom: '.75rem' }}>
            <div style={{ fontFamily: 'var(--titre)', fontSize: '1.4rem', fontWeight: 800, lineHeight: 1.1, color: 'var(--text)', marginBottom: '.5rem' }}>Étapes supplémentaires</div>
            {extraDests.map((ed, idx) => (
              <div key={ed.id || idx} style={{ background: 'var(--bg)', borderRadius: 12, padding: '.75rem', marginBottom: '.4rem', border: `2px solid ${ed.color || 'var(--border)'}` }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.4rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '.3rem' }}>
                    <div style={{ width: 14, height: 14, borderRadius: '50%', background: ed.color }} />
                    <span style={{ fontSize: '.82rem', fontWeight: 600 }}>Étape {idx + 2}</span>
                  </div>
                  <button onClick={() => setExtraDests(prev => prev.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '.8rem', color: 'var(--red)' }}>Supprimer</button>
                </div>
                <div className="form-group" style={{ marginBottom: '.4rem' }}>
                  <input name="q9-destination-grenoble" value={ed.name} onChange={e => setExtraDests(prev => prev.map((d, i) => i === idx ? { ...d, name: e.target.value, lat: null, lon: null, devise: '' } : d))} placeholder="Destination (ex: Grenoble)" style={{ fontSize: '.82rem' }} />
                </div>
                <div className="form-row" style={{ gap: '.4rem', marginBottom: '.4rem' }}>
                  <div className="form-group"><ChampDate etiquette="Arrivée à l\'étape" vide="Arrivée" value={ed.startDate} du={ed.startDate} au={ed.endDate} ouvre={ed.endDate || form.endDate} onChange={e => setExtraDests(prev => prev.map((d, i) => i === idx ? { ...d, startDate: e.target.value } : d))} /></div>
                  <div className="form-group"><ChampDate etiquette="Départ de l\'étape" vide="Départ" value={ed.endDate} du={ed.startDate} au={ed.endDate} ouvre={ed.startDate || form.endDate} onChange={e => setExtraDests(prev => prev.map((d, i) => i === idx ? { ...d, endDate: e.target.value } : d))} /></div>
                </div>
                <div className="form-group" style={{ marginBottom: '.3rem' }}>
                  <input name="q9-hebergement-optionnel" value={ed.accommodation} onChange={e => setExtraDests(prev => prev.map((d, i) => i === idx ? { ...d, accommodation: e.target.value, lat: null, lon: null } : d))} placeholder="Hébergement (optionnel)" style={{ fontSize: '.82rem' }} />
                </div>
                {OPTIONS.monnaies && <div className="form-group" style={{ marginBottom: '.4rem' }}><MonnaieEtape etape={ed} value={ed.devise} onChange={devise => setExtraDests(prev => prev.map((d, i) => i === idx ? { ...d, devise } : d))} /></div>}
                <div style={{ display: 'flex', gap: '.3rem', flexWrap: 'wrap' }}>
                  {COLORS.map(c => (
                    <button type="button" key={c} className="q9-pastille petite" aria-label={`Couleur ${c}`} aria-pressed={ed.color === c} onClick={() => setExtraDests(prev => prev.map((d, i) => i === idx ? { ...d, color: c } : d))} style={{ background: c }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {!cherche && <button onClick={() => {
          const usedColors = [form.color, ...extraDests.map(d => d.color)]
          const nextColor = COLORS.find(c => !usedColors.includes(c)) || COLORS[2]
          setExtraDests(prev => [...prev, { id: genId('dest'), name: '', startDate: '', endDate: '', accommodation: '', color: nextColor, lat: null, lon: null }])
        }} className="q9-tirets">Ajouter une étape</button>}

        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={handleSave}>
            {initial ? 'Enregistrer' : 'Créer le séjour'}
          </button>
        </div>
      </div>
    </Fond>
  )
}

// ─── AjouteEtape ───────────────────────────────────────────────────────

// Une étape de plus dans le séjour, avant ou après les autres
export function AjouteEtape({ trip, etapes, voyageurs, monId, chef, onAjoute, onClose }) {
  const DEST_COLORS = ['#0F6E56','#185FA5','#A32D2D','#BA7517','#7C3AED','#0891B2','#BE185D','#065F46']
  const usedColors = (trip.destinations || []).map(d => d.color)
  const autres = voyageurs.filter(v => v.id !== monId)
  const enAttente = chef ? (trip.invitedEmails || []).filter(m => !invitedDaysOf(trip, m)) : []
  const nextColor = DEST_COLORS.find(c => !usedColors.includes(c)) || DEST_COLORS[0]
  const [lieu, setLieu] = useState(''), [devise, setDevise] = useState('')
  return (
    <Fond onClose={onClose}>
      <div className="modal" style={{ maxWidth: 460 }}>
        <h2>Ajouter une étape</h2>
        <form onSubmit={e => {
          e.preventDefault()
          const fd = new FormData(e.target)
          const name = fd.get('destName')?.trim()
          const startDate = fd.get('startDate')
          const endDate = fd.get('endDate')
          if (!name || !startDate || !endDate) return avertir("Il manque la destination ou les dates")
          if (endDate < startDate) return avertir("Le départ est avant l'arrivée")

          const days = getDaysBetween(startDate, endDate).map(date => ({ id: genId('day'), date, label: jourCourt(date), activities: [], validated: false }))
          const newDest = { id: 'dest_' + Date.now(), name, startDate, endDate, color: fd.get('color') || nextColor, accommodation: fd.get('accommodation') || '', accommodationPhone: '', lat: null, lon: null, devise, headerPhoto: null, days }

          // Les étapes restent dans l'ordre des dates : on peut en ajouter une avant la première
          const update = rangeEtapes([...etapes, newDest])
          // Les autres gardent leurs jours s'ils ne viennent pas à cette étape
          if (autres.length + enAttente.length > 0 && !fd.get('tous')) {
            const jours = tripDates(trip)
            update.voyageurs = trip.voyageurs.map(v => (autres.includes(v) && !v.days && !v.destinationIds ? { ...v, days: jours } : v))
            enAttente.forEach(m => inviteEmail(trip.id, m, jours).catch(e => console.warn('Invitation :', e.code))) // sans leur renvoyer d'e-mail
          }
          onAjoute(update, newDest)
        }}>
          <div className="form-group"><label>Destination *</label><input name="destName" placeholder="ex: Grenoble, Annecy…" required autoFocus value={lieu} onChange={e => setLieu(e.target.value)} /></div>
          <div className="form-row">
            <div className="form-group"><label>Début *</label><ChampDate name="startDate" etiquette="Début" ouvre={trip.startDate} /></div>
            <div className="form-group"><label>Fin *</label><ChampDate name="endDate" etiquette="Fin" ouvre={trip.endDate} /></div>
          </div>
          {autres.length + enAttente.length > 0 && (
            <div className="form-group">
              <label className="q9-coche"><input type="checkbox" name="tous" defaultChecked /><span>Tout le monde vient à cette étape</span></label>
              <small>Décoche si tu y vas sans les autres : ils gardent leurs jours et ne paient pas pour les tiens.</small>
            </div>
          )}
          <div className="form-group"><label>Hébergement</label><input name="accommodation" placeholder="Adresse ou nom" /></div>
          {OPTIONS.monnaies && <div className="form-group"><label htmlFor="etape-devise">Monnaie sur place</label><MonnaieEtape id="etape-devise" etape={{ name: lieu }} value={devise} onChange={setDevise} /></div>}
          <div className="form-group"><label>Couleur</label>
            <div style={{ display: 'flex', gap: '.35rem', flexWrap: 'wrap' }}>
              {DEST_COLORS.map(c => (
                <input key={c} type="radio" name="color" value={c} defaultChecked={c === nextColor} className="q9-pastille" aria-label={`Couleur ${c}`} style={{ background: c }} />
              ))}
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose}>Annuler</button>
            <button type="submit" className="btn btn-primary">Ajouter l'étape</button>
          </div>
        </form>
      </div>
    </Fond>
  )
}
