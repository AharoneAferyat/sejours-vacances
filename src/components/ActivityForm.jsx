import { Choix, ChampHeure, Coche } from './Champs'
import { avertir } from '../utils/dire'
import React, { useState } from 'react'
import { EMOJIS, ACTIVITY_TYPES, DIFFICULTY } from '../data/defaults'
import { genId } from '../utils'

function RichTextArea({ value, onChange, placeholder, rows = 3 }) {
  const ref = React.useRef(null)

  const insert = (before, after = '') => {
    const el = ref.current
    if (!el) return
    const s = el.selectionStart, e = el.selectionEnd
    const selected = value.slice(s, e)
    const newVal = value.slice(0, s) + before + selected + after + value.slice(e)
    onChange(newVal)
    setTimeout(() => { el.focus(); el.setSelectionRange(s + before.length, s + before.length + selected.length) }, 0)
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: '.25rem', flexWrap: 'wrap', marginBottom: '.35rem', alignItems: 'center' }}>
        <button type="button" className="q9-style" aria-label="Gras" onClick={() => insert('**','**')}><b>G</b></button>
        <button type="button" className="q9-style" aria-label="Italique" onClick={() => insert('_','_')}><i>I</i></button>
      </div>
      <textarea ref={ref} value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder} rows={rows}
        style={{ width: '100%', fontFamily: 'inherit' }} />
    </div>
  )
}

function RichInput({ value, onChange, placeholder }) {
  const ref = React.useRef(null)

  const insert = (before, after = '') => {
    const el = ref.current
    if (!el) return
    const s = el.selectionStart, e = el.selectionEnd
    const selected = value.slice(s, e)
    const newVal = value.slice(0, s) + before + selected + after + value.slice(e)
    onChange(newVal)
    setTimeout(() => { el.focus(); el.setSelectionRange(s + before.length, s + before.length + selected.length) }, 0)
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: '.25rem', flexWrap: 'wrap', marginBottom: '.25rem', alignItems: 'center' }}>
        <button type="button" className="q9-style" aria-label="Gras" onClick={() => insert('**','**')}><b>G</b></button>
        <button type="button" className="q9-style" aria-label="Italique" onClick={() => insert('_','_')}><i>I</i></button>
      </div>
      <input ref={ref} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} style={{ width: '100%' }} />
    </div>
  )
}


const FEATURES = [
  { id: 'lac', label: 'Lac', cls: 'pill-lac' },
  { id: 'cascade', label: 'Cascade', cls: 'pill-cascade' },
  { id: 'faune', label: 'Faune', cls: 'pill-faune' },
  { id: 'vue', label: 'Vue', cls: 'pill-vue' },
]

const EMPTY = {
  emoji: '🥾', title: '', subtitle: '', type: 'rando', difficulty: 'facile',
  startTime: '', endTime: '', distanceKm: '', dplus: '', durationMin: '', durationH: '', durationM: '', price: '',
  features: [], desc: '', gear: '', tip: '', lieu: '',
  links: '', // "url|label,url|label"
  notes: [], done: false, pour: '',
}

export default function ActivityForm({ initial, voyageurs = [], moi, nbLa = 1, auBudget, onSave, onClose, title = 'Nouvelle activité' }) {
  const [form, setForm] = useState(() => {
    if (!initial) return EMPTY
    // gear peut être un tableau ou une string selon la source (IA vs manuel)
    const gearArr = Array.isArray(initial.gear) ? initial.gear : (initial.gear ? String(initial.gear).split(',').map(x=>x.trim()).filter(Boolean) : [])
    // links peut être un tableau d'objets ou vide
    const linksArr = Array.isArray(initial.links) ? initial.links : []
    return {
      ...initial,
      gear: gearArr.join(', '),
      links: linksArr.map(l => l && l.url ? `${l.url}|${l.label||'Lien'}` : '').filter(Boolean).join(','),
      desc: initial.desc || '',
      tip: initial.tip || '',
      notes: Array.isArray(initial.notes) ? initial.notes : [],
      features: Array.isArray(initial.features) ? initial.features : [],
      durationH: initial.durationMin ? String(Math.floor(initial.durationMin / 60)) : '',
      durationM: initial.durationMin ? String(initial.durationMin % 60) : '',
      price: initial.price || '',
    }
  })

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))
  const toggleFeature = (f) => set('features', form.features.includes(f)
    ? form.features.filter(x => x !== f)
    : [...form.features, f]
  )

  // Le prix est par personne : pour le groupe, le total suit ceux qui sont là ce jour-là
  const prix = parseFloat(form.price) || 0, n = form.pour || form.budgetType === 'perso' ? 1 : nbLa, e = x => x.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
  const combien = n > 1 ? `${e(prix * n)}, soit ${e(prix)} pour chacun des ${n}` : e(prix)

  const handleSave = () => {
    if (!form.title.trim()) return avertir('Donne un titre à cette activité')
    const gear = form.gear.split(',').map(x => x.trim()).filter(Boolean)
    const links = form.links.split(/,(?=\s*https?:)/).filter(x => x.includes('|')).map(x => {
      const [url, ...rest] = x.split('|')
      return { url: url.trim(), label: rest.join('|').trim() }
    })
    onSave({
      ...form,
      id: initial?.id || genId('act'),
      gear,
      links,
      distanceKm: parseFloat(form.distanceKm) || 0,
      dplus: parseFloat(form.dplus) || 0,
      durationMin: (parseFloat(form.durationH) || 0) * 60 + (parseFloat(form.durationM) || 0),
      price: form.price || '',
      lieu: (form.lieu || '').trim(),
      _addToBudget: form.addToBudget || false,
      _budgetType: form.budgetType || 'common',
    })
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 560 }}>
        <h2>{title}</h2>

        <div className="form-group">
          <label>Titre *</label>
          <input value={form.title} onChange={e => set('title', e.target.value)} placeholder="ex: Cascade du Fornet" />
        </div>

        <div className="form-group">
          <label>Sous-titre</label>
          <input value={form.subtitle} onChange={e => set('subtitle', e.target.value)} placeholder="ex: Forêt et cascade" />
        </div>

        {/* HORAIRES */}
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="act-debut">Début</label>
            <ChampHeure id="act-debut" etiquette="Début" value={form.startTime} onChange={e => set('startTime', e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="act-fin">Fin</label>
            <ChampHeure id="act-fin" etiquette="Fin" value={form.endTime} onChange={e => set('endTime', e.target.value)} />
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="act-lieu">Lieu ou adresse</label>
          <input id="act-lieu" value={form.lieu || ''} onChange={e => set('lieu', e.target.value)} placeholder="ex: 12 rue du Lac, pour savoir y aller" />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Type</label>
            <Choix etiquette="Type" value={form.type} onChange={e => set('type', e.target.value)}>
              {ACTIVITY_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </Choix>
          </div>
          <div className="form-group">
            <label>Difficulté</label>
            <Choix etiquette="Difficulté" value={form.difficulty} onChange={e => set('difficulty', e.target.value)}>
              {DIFFICULTY.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
            </Choix>
          </div>
        </div>


        {(voyageurs.length > 1 || form.pour) && <div className="form-group">
          <label htmlFor="act-qui">Pour qui ?</label>
          <Choix id="act-qui" etiquette="Pour qui" value={form.pour || ''} onChange={e => set('pour', e.target.value)}><option value="">Pour le groupe</option>{voyageurs.map(v => <option key={v.id} value={v.id}>{v.id === moi ? 'Pour moi' : `Pour ${v.name}`}</option>)}</Choix>
        </div>}

        <details className="q9-replie" open={!!(initial && (form.desc || form.distanceKm || form.gear))}>
          <summary>Plus de détails</summary>

        {/* FEATURES */}
        <div className="form-group">
          <label>Points d'intérêt</label>
          <div className="q9-onglets petit" role="group" aria-label="Points d'intérêt">
            {FEATURES.map(f => (
              <button type="button" key={f.id} aria-pressed={form.features.includes(f.id)} onClick={() => toggleFeature(f.id)}>{f.label}</button>
            ))}
          </div>
        </div>


        {/* STATS */}
        <div className="form-row">
          <div className="form-group">
            <label>Distance (km)</label>
            <input type="number" step="0.1" value={form.distanceKm}
              onChange={e => set('distanceKm', e.target.value)} placeholder="ex: 7.5" />
          </div>
          <div className="form-group">
            <label>D+ (mètres)</label>
            <input type="number" value={form.dplus}
              onChange={e => set('dplus', e.target.value)} placeholder="ex: 350" />
          </div>
        </div>

        <div className="form-group">
          <label>Durée estimée</label>
          <div style={{ display: 'flex', gap: '.4rem', alignItems: 'center' }}>
            <input type="number" min="0" value={form.durationH || ''} onChange={e => set('durationH', e.target.value)} placeholder="0" style={{ width: 72 }} />
            <span style={{ fontSize: '.82rem', color: 'var(--text-muted)' }}>h</span>
            <input type="number" min="0" max="59" value={form.durationM || ''} onChange={e => set('durationM', e.target.value)} placeholder="00" style={{ width: 72 }} />
            <span style={{ fontSize: '.82rem', color: 'var(--text-muted)' }}>min</span>
          </div>
        </div>

        <div className="form-group">
          <label>Prix</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
            <div style={{ position: 'relative', flex: '0 0 auto' }}>
              <input type="number" min="0" step="0.01" value={form.price || ''} onChange={e => set('price', e.target.value)} placeholder="0" style={{ width: 90, paddingRight: 28 }} />
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '.82rem', color: 'var(--text-muted)', pointerEvents: 'none' }}>€</span>
            </div>
            <span style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>par personne</span>
          </div>
          {form.price && parseFloat(form.price) > 0 && (
            <Coche on={form.addToBudget} onChange={v => set('addToBudget', v)}>{auBudget ? 'Mettre à jour le budget' : 'Ajouter au budget'} : {combien}</Coche>
          )}
          {form.addToBudget && form.price && parseFloat(form.price) > 0 && (
            <div style={{ display: 'flex', gap: '.4rem', marginTop: '.4rem' }}>
              {[['common','Pour le groupe'],['perso','Pour moi']].map(([v,l]) => (
                <button key={v} type="button" className="q9-carte-choix" aria-pressed={(form.budgetType || 'common') === v} onClick={() => set('budgetType', v)}><b>{l}</b></button>
              ))}
            </div>
          )}
        </div>

        <div className="form-group">
          <label>Description</label>
          <RichTextArea value={form.desc} onChange={v => set('desc', v)} placeholder="Détails du parcours, points d'intérêt…" rows={3} />
        </div>

        <div className="form-group">
          <label>Matériel recommandé (séparé par virgules)</label>
          <input value={form.gear} onChange={e => set('gear', e.target.value)}
            placeholder="ex: Bâtons de marche, Eau 1,5L, Coupe-vent" />
        </div>

        <div className="form-group">
          <label>Liens (URL|Titre, séparés par virgules)</label>
          <input value={form.links} onChange={e => set('links', e.target.value)}
            placeholder="https://...|Nom du site" />
        </div>

        <div className="form-group">
          <label>Conseil / astuce</label>
          <RichInput value={form.tip} onChange={v => set('tip', v)} placeholder="ex: Partir avant 8h, orages l'après-midi" />
        </div>

                <div className="form-group">
          <label>Icône</label>
          <div className="emoji-grid">
            {EMOJIS.map(e => (
              <button key={e} className={`emoji-btn${form.emoji === e ? ' sel' : ''}`}
                onClick={() => set('emoji', e)}>{e}</button>
            ))}
          </div>
        </div>

        </details>

        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={handleSave}>
            {initial ? 'Enregistrer' : 'Ajouter'}
          </button>
        </div>
      </div>
    </div>
  )
}
