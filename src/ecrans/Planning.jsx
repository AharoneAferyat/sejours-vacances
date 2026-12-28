import { useRef, useState, useEffect } from 'react'
import { OPTIONS } from '../options'
import { genId, calcDayStats, formatDuration, getTodayStr, prix, enLettres, nombre, jourNumero, jourMois, ecart, enListe, jourSemaine, cap, escapeHtml, safeUrl, lis, retiens } from '../utils/base'
import { aussiDu, Corvees, Repas, Envies } from './Organisation'
import { avertir, annulable, demander } from '../utils/dire'
import { messagesDe, estAuBord, enleveJour, surJours, insere, combien, separe } from '../utils/actions'
import { isThere, meConcerne, texteRdv, rdvDu } from '../utils/sejour'
import { useEtroit, Fond, Icon, ChampHeure, Choix, Coche, ChampDate } from './Elements'
import { DIFFICULTY, ACTIVITY_TYPES, EMOJIS, typeDe } from '../data/defaults'
import { surLaCarte, lieuxDe, dansCombien, usePrevisions } from './Plan'
import { Visage } from './Dessins'
import { useTaux, LigneTaux, ChoixMonnaie, enDeux } from './Monnaies'
import { deviseDuJour } from '../utils/monnaies'
import { enDevise, enEuros, signe } from '../utils/comptes'
import { Dicter } from './Dicter'

// Une activité, présentée partout pareil : chiffres, description, conseil, liens

// ─── Fiche ─────────────────────────────────────────────────────────────

// Convertit **gras** et _italique_ en HTML
function renderMd(text) {
  if (!text) return ''
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/_(.+?)_/g, '<em>$1</em>')
}

const duree = m => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${m} min`)
const prixDit = p => (/^\d+([.,]\d+)?$/.test(String(p)) ? `${prix(String(p).replace(',', '.'))} par personne` : p)

export function Faits({ act }) {
  const l = [
    act.startTime && ['heure', act.startTime + (act.endTime ? ` à ${act.endTime}` : '')],
    act.durationMin > 0 && ['heure', duree(+act.durationMin)],
    act.distanceKm > 0 && ['distance', `${String(act.distanceKm).replace('.', ',')} km`],
    act.dplus > 0 && ['monte', `${act.dplus} m de montée`],
    act.price && act.price !== '0' && ['prix', act.devise ? `${enDeux(act.prixDevise, act.devise, act.price)} par personne` : prixDit(act.price)],
  ].filter(Boolean)
  // « Facile » n'apprend rien sur un musée ou un dîner
  const niveau = DIFFICULTY.find(d => d.id === act.difficulty && (d.id !== 'facile' || act.distanceKm > 0 || act.dplus > 0))
  if (!l.length && !niveau) return null
  return <div className="q9-faits">{niveau && <span className={`badge badge-${niveau.id}`}>{niveau.label}</span>}{l.map(([i, t]) => <span className="stat" key={i + t}><Icon name={i} size={17} /> {t}</span>)}</div>
}

export function Details({ act }) {
  return <>
    {act.lieu && <p className="q9-fiche-texte"><b>Où :</b> <a href={surLaCarte(act.lieu)} target="_blank" rel="noreferrer">{act.lieu}</a></p>}
    {act.desc && <p className="q9-fiche-texte" dangerouslySetInnerHTML={{ __html: renderMd(act.desc) }} />}
    {act.tip && <p className="q9-fiche-conseil"><b>Conseil :</b> <span dangerouslySetInnerHTML={{ __html: renderMd(act.tip) }} /></p>}
    {act.gear?.length > 0 && <p className="q9-fiche-texte"><b>À prendre :</b> {act.gear.join(', ')}</p>}
    {act.links?.length > 0 && <p className="q9-fiche-liens">{act.links.map((l, i) => <a key={i} href={safeUrl(l.url)} target="_blank" rel="noreferrer">{l.label || 'Voir le lien'}</a>)}</p>}
  </>
}

// ─── ActivityForm ──────────────────────────────────────────────────────

// Un texte qu'on peut mettre en gras ou en italique. Avec `rows`, sur plusieurs lignes.
function TexteRiche({ value, onChange, placeholder, rows }) {
  const ref = useRef(null), Champ = rows ? 'textarea' : 'input'
  const entoure = signe => {
    const { selectionStart: a, selectionEnd: b } = ref.current
    onChange(value.slice(0, a) + signe + value.slice(a, b) + signe + value.slice(b))
    setTimeout(() => { ref.current.focus(); ref.current.setSelectionRange(a + signe.length, b + signe.length) }, 0)
  }
  return (
    <div>
      <div style={{ display: 'flex', gap: '.25rem', flexWrap: 'wrap', marginBottom: rows ? '.35rem' : '.25rem', alignItems: 'center' }}>
        <button type="button" className="q9-style" aria-label="Gras" onClick={() => entoure('**')}><b>G</b></button>
        <button type="button" className="q9-style" aria-label="Italique" onClick={() => entoure('_')}><i>I</i></button>
      </div>
      <Champ ref={ref} rows={rows} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} style={{ width: '100%', fontFamily: rows && 'inherit' }} />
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

export function ActivityForm({ initial, voyageurs = [], moi, nbLa = 1, auBudget, date = '', devise: duJour = 'EUR', onSave, onClose, title = 'Nouvelle activité' }) {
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
      price: initial.prixDevise || initial.price || '',
    }
  })
  // Le prix est noté dans la monnaie de l'étape, et gardé aussi en euros pour les totaux
  const [devise, setDevise] = useState(() => (OPTIONS.monnaies ? initial?.devise || (initial?.price ? 'EUR' : duJour) || 'EUR' : initial?.devise || 'EUR'))
  const t = useTaux(devise, date, initial?.taux), { vaut, autre } = t

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))
  const toggleFeature = (f) => set('features', form.features.includes(f)
    ? form.features.filter(x => x !== f)
    : [...form.features, f]
  )

  // Le prix est par personne : pour le groupe, le total suit ceux qui sont là ce jour-là
  const somme = parseFloat(form.price) || 0, n = form.pour || form.budgetType === 'perso' ? 1 : nbLa, e = x => (autre ? enDevise(x, devise) : prix(x, 2))
  const combien = n > 1 ? `${e(somme * n)}, soit ${e(somme)} pour chacun des ${n}` : e(somme)

  const handleSave = () => {
    if (!form.title.trim()) return avertir('Donne un titre à cette activité')
    if (autre && somme > 0 && t.etat === 'cherche') return avertir('Je cherche encore le taux, une seconde.')
    if (autre && somme > 0 && !(vaut > 0)) { t.setOuvert(true); return avertir(`Il manque le taux : combien vaut 1 € en ${signe(devise)} ?`) }
    const la = autre && somme > 0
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
      price: la ? String(enEuros(somme, vaut)) : form.price || '',
      ...(la ? { devise, prixDevise: somme, taux: vaut } : initial?.devise && { devise: '', prixDevise: 0, taux: 0 }),
      lieu: (form.lieu || '').trim(),
      _addToBudget: form.addToBudget || false,
      _budgetType: form.budgetType || 'common',
    })
  }

  return (
    <Fond onClose={onClose}>
      <div className="modal" style={{ maxWidth: 560 }}>
        <h2>{title}</h2>

        <div className="form-group">
          <label>Titre *</label>
          <input name="q9-title" value={form.title} onChange={e => set('title', e.target.value)} placeholder="ex: Cascade du Fornet" />
        </div>

        <div className="form-group">
          <label>Sous-titre</label>
          <input name="q9-subtitle" value={form.subtitle} onChange={e => set('subtitle', e.target.value)} placeholder="ex: Forêt et cascade" />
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
            <input name="q9-distanceKm" type="number" step="0.1" value={form.distanceKm}
              onChange={e => set('distanceKm', e.target.value)} placeholder="ex: 7.5" />
          </div>
          <div className="form-group">
            <label>D+ (mètres)</label>
            <input name="q9-dplus" type="number" value={form.dplus}
              onChange={e => set('dplus', e.target.value)} placeholder="ex: 350" />
          </div>
        </div>

        <div className="form-group">
          <label>Durée estimée</label>
          <div style={{ display: 'flex', gap: '.4rem', alignItems: 'center' }}>
            <input name="q9-durationH" type="number" min="0" value={form.durationH || ''} onChange={e => set('durationH', e.target.value)} placeholder="0" style={{ width: 72 }} />
            <span style={{ fontSize: '.82rem', color: 'var(--text-muted)' }}>h</span>
            <input name="q9-durationM" type="number" min="0" max="59" value={form.durationM || ''} onChange={e => set('durationM', e.target.value)} placeholder="00" style={{ width: 72 }} />
            <span style={{ fontSize: '.82rem', color: 'var(--text-muted)' }}>min</span>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="act-prix">Prix par personne</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
            <div style={{ position: 'relative', flex: '0 0 auto' }}>
              <input id="act-prix" type="number" inputMode="decimal" min="0" step="0.01" value={form.price || ''} onChange={e => set('price', e.target.value)} placeholder="0" style={{ width: OPTIONS.monnaies ? 96 : 90, paddingRight: OPTIONS.monnaies ? 10 : 28 }} />
              {!OPTIONS.monnaies && <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '.82rem', color: 'var(--text-muted)', pointerEvents: 'none' }}>€</span>}
            </div>
            {OPTIONS.monnaies && <div style={{ flex: '1 1 150px', minWidth: 0 }}><ChoixMonnaie value={devise} onChange={d => { setDevise(d); t.setOuvert(false) }} /></div>}
          </div>
          {somme > 0 && <LigneTaux t={t} total={somme} />}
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
          <TexteRiche value={form.desc} onChange={v => set('desc', v)} placeholder="Détails du parcours, points d'intérêt…" rows={3} />
        </div>

        <div className="form-group">
          <label>Matériel recommandé (séparé par virgules)</label>
          <input name="q9-gear" value={form.gear} onChange={e => set('gear', e.target.value)}
            placeholder="ex: Bâtons de marche, Eau 1,5L, Coupe-vent" />
        </div>

        <div className="form-group">
          <label>Liens (URL|Titre, séparés par virgules)</label>
          <input name="q9-links" value={form.links} onChange={e => set('links', e.target.value)}
            placeholder="https://...|Nom du site" />
        </div>

        <div className="form-group">
          <label>Conseil / astuce</label>
          <TexteRiche value={form.tip} onChange={v => set('tip', v)} placeholder="ex: Partir avant 8h, orages l'après-midi" />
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
    </Fond>
  )
}

// ─── Commentaires ──────────────────────────────────────────────────────

// Les messages sous une activité : « Je prends les billets », « Départ plutôt à 9 h ? »
export function Commentaires({ act, l, voyageurs, moi, onChange }) {
  const [texte, setTexte] = useState('')
  const envoie = e => {
    e.preventDefault()
    if (!texte.trim()) return
    onChange(m => [...m, { id: genId('msg'), vid: moi, texte: texte.trim(), le: Date.now() }])
    setTexte('')
  }
  return (
    <div className="q9-messages">
      {l.length > 0 && <ul>{l.map(n => (
        <li key={n.id} className={n.vid === moi ? 'moi' : undefined}>
          <small>{OPTIONS.avatars && voyageurs.some(v => v.id === n.vid) && <Visage v={voyageurs.find(v => v.id === n.vid)} taille={26} />}{n.vid === moi ? 'Toi' : voyageurs.find(v => v.id === n.vid)?.name || 'Un voyageur'}</small><span>{n.texte}</span>
          {n.vid === moi && <button className="q9-lien" aria-label={`Supprimer mon message : ${n.texte}`} onClick={() => annulable('Message supprimé', () => onChange(m => m.filter(x => x.id !== n.id)))}>Supprimer</button>}
        </li>
      ))}</ul>}
      <form className="q9-envie" onSubmit={envoie}><input name="q9-ton-mot" aria-label={`Un mot sur ${act.title}`} maxLength={240} value={texte} onChange={e => setTexte(e.target.value)} placeholder="Ton mot" /><button className="q9-btn q9-jaune">Envoyer</button></form>
    </div>
  )
}

// ─── DayCard ───────────────────────────────────────────────────────────

const FEATURE_MAP = {
  lac: ['pill-lac', 'Lac'],
  cascade: ['pill-cascade', 'Cascade'],
  faune: ['pill-faune', 'Faune'],
  vue: ['pill-vue', 'Vue'],
}

function MoveModal({ depart, onMove, onClose }) {
  const [date, setDate] = useState(depart)
  return (
    <Fond onClose={onClose}>
      <div className="modal" style={{ maxWidth: 340 }}>
        <h2>Déplacer l'activité</h2>
        <div className="form-group">
          <label htmlFor="act-date">Nouvelle date</label>
          <ChampDate id="act-date" etiquette="Nouvelle date" value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <p style={{ fontSize: '.8rem', color: 'var(--text-muted)', marginBottom: '.75rem' }}>
          Une date hors du séjour l'allonge jusque-là.
        </p>
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" disabled={!date || date === depart} onClick={() => onMove(date)}>Déplacer</button>
        </div>
      </div>
    </Fond>
  )
}

function ActivityDetail({ devise, lecture, messagesDe, onMessage, act, date, nbLa, auBudget, voyageurs, moi, onSeparer, onUpdate, onDelete, onMove, onRang, onValidate }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [moving, setMoving] = useState(false)

  const messages = messagesDe?.(act) || [], mots = messages.length
  const diff = DIFFICULTY.find(d => d.id === act.difficulty) || DIFFICULTY[0]

  return (
    <>
      <button className="q9-arret" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <b>{act.title}</b>
        <small>{[act.pour && (act.pour === moi ? 'Pour toi' : `Pour ${voyageurs.find(v => v.id === act.pour)?.name || 'un voyageur'}`), act.skipped ? 'Non fait' : act.done && 'Fait', act.subtitle, diff.id !== 'facile' && diff.label, mots > 0 && `${mots} message${mots > 1 ? 's' : ''}`].filter(Boolean).join(', ') || 'Voir le détail'}</small>
      </button>

      {open && (
        <div className="act-detail">
          <Faits act={act} />

          {/* Features */}
          {(act.features || []).length > 0 && (
            <div className="pills">
              {act.features.map(f => FEATURE_MAP[f] && (
                <span key={f} className={`pill ${FEATURE_MAP[f][0]}`}>{FEATURE_MAP[f][1]}</span>
              ))}
            </div>
          )}

          <Details act={act} />

          {messagesDe && <Commentaires act={act} l={messages} voyageurs={voyageurs} moi={moi} onChange={onMessage} />}

          {/* Actions */}
          {!lecture && <div className="card-actions">
            <button className={`btn btn-validate${act.done ? ' done' : ''}`} onClick={onValidate}>
              {act.done ? 'Fait' : 'Marquer comme fait'}
            </button>
            <button className={`btn${act.skipped ? ' btn-skipped' : ''}`} onClick={() => onUpdate({ skipped: !act.skipped, done: false })} style={act.skipped ? { background: 'var(--amber-light)', color: 'var(--amber)', borderColor: 'var(--amber)' } : {}}>
              Pas fait
            </button>
            <button className="btn" onClick={() => setEditing(true)}><Icon name="crayon" size={17} /> Modifier</button>
            <button className="btn" onClick={() => setMoving(true)}><Icon name="planning" size={17} /> Déplacer</button>
            {onRang?.haut && <button className="btn" onClick={onRang.haut}>Avancer dans la journée</button>}
            {onRang?.bas && <button className="btn" onClick={onRang.bas}>Reculer dans la journée</button>}
            {!act.done && <button className="btn" onClick={onSeparer}><Icon name="separer" size={17} /> Séparer en {enLettres(combien(act.title))}</button>}
            <button className="btn btn-danger"
              onClick={async () => await demander('Supprimer cette activité ?') && onDelete()} aria-label="Supprimer"><Icon name="corbeille" size={17} /></button>
          </div>}
        </div>
      )}

      {editing && (
        <ActivityForm
          initial={act} voyageurs={voyageurs} moi={moi} nbLa={nbLa} auBudget={auBudget} date={date} devise={devise}
          title="Modifier l'activité"
          onSave={(updated) => { onUpdate(updated); setEditing(false) }}
          onClose={() => setEditing(false)}
        />
      )}

      {moving && (
        <MoveModal depart={date}
          onMove={(date) => { onMove(date); setMoving(false) }}
          onClose={() => setMoving(false)}
        />
      )}
    </>
  )
}

// Une journée du planning = une grande section, avec les activités comme arrêts
export function DayCard({ devise, lecture, messagesDe, onMessage, day, voyageurs = [], moi, tous, couleur, isToday, absent, bord, aBudget = [], rdv, aussi = [], onValidateDay, onDeleteDay,
  onAddActivity, onUpdateActivity, onDeleteActivity, onMoveActivity, onValidateActivity, onSplitActivity, onAISearch, onReorderActivities }) {
  const [showForm, setShowForm] = useState(false)
  const [dragIdx, setDragIdx] = useState(null)
  const [dragOverIdx, setDragOverIdx] = useState(null)

  // Les autres gardent leur rang dans la journée : on les cache sans les retirer
  const cachees = tous ? 0 : day.activities.filter(a => !meConcerne(a, moi)).length, visibles = day.activities.length - cachees
  const stats = calcDayStats(tous ? day.activities : day.activities.filter(a => meConcerne(a, moi)))
  const total = [stats.totalKm > 0 && `${nombre(stats.totalKm)} km`, stats.totalDplus > 0 && `${stats.totalDplus} m de montée`, stats.totalMin > 0 && formatDuration(stats.totalMin)].filter(Boolean).join(', ')
  const nbLa = Math.max(1, voyageurs.length - (absent?.length || 0))
  // Au doigt, on ne peut pas glisser : deux boutons changent l'ordre, seulement entre activités sans heure qui les contredirait
  const libre = (a, b) => !(a?.startTime && b?.startTime)
  const rang = i => {
    const vu = k => tous || meConcerne(day.activities[k], moi)
    let h = i - 1, b = i + 1
    while (h >= 0 && !vu(h)) h--
    while (b < day.activities.length && !vu(b)) b++
    const a = day.activities[i]
    return { haut: h >= 0 && libre(a, day.activities[h]) && (() => onReorderActivities(day.id, i, h)), bas: b < day.activities.length && libre(a, day.activities[b]) && (() => onReorderActivities(day.id, i, b)) }
  }
  const drop = () => {
    if (dragIdx !== null && dragOverIdx !== null && dragIdx !== dragOverIdx) onReorderActivities?.(day.id, dragIdx, dragOverIdx)
    setDragIdx(null); setDragOverIdx(null)
  }

  return (
    <section id={'day-' + day.id} className={`q9-journee ${couleur}`} data-resume={visibles ? day.activities.filter(x => tous || meConcerne(x, moi)).map(x => x.title).join(', ') : 'Rien de prévu'}>
      <div className="q9-in q9-duo q9-haut q9-jour-duo">
        <div>
          {isToday && <span className="q9-aujourdhui">Aujourd'hui</span>}
          <h2>{jourNumero(day.date)}</h2>
          <p>{visibles ? total || jourMois(day.date) : 'Rien de prévu pour le moment.'}</p>
          {rdv && <p className="q9-absents">Rendez-vous : {texteRdv(rdv)}</p>}
          {aussi.map(t => <p key={t} className="q9-absents">{t}</p>)}
          {absent?.length > 0 && <p className="q9-absents">Sans {absent.join(', ')}</p>}
          {!lecture && <><div className="q9-actions">
            <button className="q9-btn q9-jaune" onClick={() => setShowForm(true)}>Ajouter une activité</button>
            <button className="q9-btn" onClick={() => onAISearch(day.id)}>Demander à l'IA</button>
          </div>
          <div className="q9-discret">
            {visibles > 0 && <button className="q9-lien" aria-pressed={!!day.validated} onClick={onValidateDay}>{day.validated ? 'Journée faite ✓' : 'Marquer comme faite'}</button>}
            {(bord || day.activities.length > 0) && <button className="q9-lien" onClick={async () => await demander(bord ? `Supprimer ce jour ? Le séjour sera plus court d'une journée${day.activities.length ? ', et ses activités partent avec' : ''}.` : 'Vider cette journée ? Toutes ses activités seront supprimées, pour tout le monde.') && onDeleteDay()}>{bord ? 'Supprimer le jour' : 'Vider la journée'}</button>}
          </div></>}
        </div>
        {visibles > 0 && (
          <ul className="q9-arrets">
            {day.activities.map((act, i) => (tous || meConcerne(act, moi)) && (
              <li key={act.id} data-ligne={act.id} draggable={!lecture} className={`${act.done || act.skipped ? 'fait' : ''}${dragOverIdx === i && dragIdx !== i ? ' ici' : ''}`}
                onDragStart={() => setDragIdx(i)} onDragOver={e => { e.preventDefault(); setDragOverIdx(i) }} onDragEnd={drop} style={{ opacity: dragIdx === i ? .5 : 1 }}>
                <time>{act.startTime}</time>
                <div>
                  <ActivityDetail devise={devise} lecture={lecture} messagesDe={messagesDe} onMessage={fn => onMessage(act, fn)} act={act} date={day.date} nbLa={nbLa} auBudget={aBudget.includes(act.id)} voyageurs={voyageurs} moi={moi} onRang={rang(i)} onSeparer={() => onSplitActivity(day.id, act)}
                    onUpdate={updated => onUpdateActivity(day.id, act.id, updated)}
                    onDelete={() => onDeleteActivity(day.id, act.id)}
                    onMove={date => onMoveActivity(day.id, act.id, date)}
                    onValidate={() => onValidateActivity(day.id, act.id)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {showForm && (
        <ActivityForm title="Nouvelle activité" date={day.date} devise={devise} nbLa={nbLa} voyageurs={voyageurs} moi={moi} onSave={act => { onAddActivity(day.id, act); setShowForm(false) }} onClose={() => setShowForm(false)} />
      )}
    </section>
  )
}

// ─── Planning ──────────────────────────────────────────────────────────

// L'écran « Planning » : une carte par jour, puis les repas et les corvées. `actions` : voir utils/actions
export function Planning({ trip, days, voyageurs, monId, uid, tous, setTous, versJour, onVu, actions, onDates, onIA, setTab }) {
  const { modifie, lecteur, garde, programme, regime, surJour, surMessages, surActivite, ajouteActivite, changeActivite, supprimeActivite, deplaceActivite } = actions
  const today = getTodayStr()
  const premierVide = days.find(d => d.date >= today && !d.activities.some(a => !a.skipped && meConcerne(a, monId)))
  const desPersos = days.some(d => d.activities.some(a => a.pour))
  // Aller au jour demandé, une fois l'écran affiché
  useEffect(() => {
    if (!versJour) return
    const id = setTimeout(() => {
      document.getElementById('day-' + versJour)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      onVu()
    }, 100)
    return () => clearTimeout(id)
  }, [versJour])
  // Sur téléphone, les journées sont les gares d'une ligne, et un train suit le défilement
  const etroit = useEtroit(), carte = (day, i) => (
        <DayCard
          key={day.id} day={day} devise={deviseDuJour(trip, day)} voyageurs={trip.voyageurs || []} moi={monId} tous={tous} rdv={rdvDu(trip, day.date)} aussi={aussiDu(trip, day.date, monId)} couleur={day === premierVide ? 'q9-rouge' : ['', 'q9-bleu', 'q9-soleil'][i % 3]} absent={(trip.voyageurs || []).filter(v => !isThere(v, day.date, trip)).map(v => v.name)} isToday={day.date === today}
          bord={estAuBord(trip, day.id)} aBudget={(trip.expenses || []).concat(trip.voyageurData?.[monId]?.depenses || []).filter(e => e.activityId).map(e => e.activityId)}
          onValidateDay={() => surJour(day.id, d => ({ ...d, validated: !d.validated }))}
          onDeleteDay={() => lecteur ? garde() : annulable(estAuBord(trip, day.id) ? 'Jour supprimé' : 'Journée vidée', () => programme(t => enleveJour(t, day.id)))}
          onAddActivity={ajouteActivite}
          onUpdateActivity={changeActivite}
          onDeleteActivity={supprimeActivite}
          onSplitActivity={(dayId, act) => surActivite(dayId, act.id, separe)}
          onMoveActivity={deplaceActivite}
          onReorderActivities={(dayId, from, to) => surJour(dayId, d => { const l = [...d.activities], [m] = l.splice(from, 1); l.splice(to, 0, m); return { ...d, activities: l } })}
          onValidateActivity={(dayId, actId) => surActivite(dayId, actId, a => [{ ...a, done: !a.done, skipped: false }])}
          lecture={lecteur || trip.closed} messagesDe={OPTIONS.commentaires ? a => messagesDe(a, trip) : null} onMessage={surMessages}
          onAISearch={onIA}
        />
  )
  return (
    <>
      {days.length === 0 && trip.options?.length > 0 && <section className="q9-bleu"><div className="q9-in"><h2>Il reste à choisir</h2><p>{trip.options.length} séjour{trip.options.length > 1 ? 's' : ''} en lice. Vote, puis l'organisateur tranche.</p><button className="q9-btn q9-jaune" onClick={() => setTab('dashboard')}>Aller voter</button></div></section>}
      {days.length === 0 && !trip.options?.length && <section className="q9-bleu"><div className="q9-in"><h2>Aucun jour pour le moment</h2>{OPTIONS.dispos && trip.dispos ? <><p>Le groupe cherche encore la date. Les journées seront créées quand elle sera choisie.</p><button className="q9-btn q9-jaune" onClick={() => setTab('dashboard')}>Cocher mes jours libres</button></> : <><p>Choisis les dates du séjour pour créer les journées.</p><button className="q9-btn q9-jaune" onClick={onDates}>Choisir les dates</button></>}</div></section>}
      {desPersos && voyageurs.length > 1 && <div className="q9-vue"><div className="q9-in"><div className="q9-onglets" role="group" aria-label="Quel programme"><button aria-pressed={!tous} onClick={() => setTous(false)}>Mon programme</button><button aria-pressed={tous} onClick={() => setTous(true)}>Tout le monde</button></div></div></div>}
      {etroit && days.length > 0 ? <div className="q9-rail"><i className="q9-rame faite" aria-hidden="true" /><i className="q9-rame" aria-hidden="true"><b /></i>{days.map(carte)}</div> : days.map(carte)}
      {OPTIONS.envies && !trip.closed && !trip.options?.length && !(trip.endDate < today) && <Envies key={'e' + trip.id} trip={trip} moi={monId} lecteur={lecteur} onChange={modifie} onPlace={ajouteActivite} />}
      {OPTIONS.dicter && !trip.closed && days.length > 0 && <Dicter key={'i' + trip.id} trip={trip} moi={monId} lecteur={lecteur} onActivite={ajouteActivite} onChange={modifie} />}
      {OPTIONS.repas && <Repas key={'r' + trip.id} trip={trip} moi={monId} uid={uid} lecture={!!trip.closed} onChange={modifie} onRegime={regime} setTab={setTab} />}
      {OPTIONS.corvees && <Corvees key={'k' + trip.id} trip={trip} moi={monId} lecture={!!trip.closed} onChange={modifie} />}
    </>
  )
}

// Le bon jour pour chaque sortie : si une journée dehors tombe sous la pluie et qu'une autre s'annonce belle, on propose d'échanger

// ─── bonJour ────────────────────────────────────────────────────────────

export const LOIN = 7 // au-delà, la pluie prévue change encore trop
const DEHORS = ['rando', 'sport', 'lac', 'cascade']
const FIXES = ['voyage', 'repas'] // un trajet ou une table ne change pas de jour tout seul
const mauvais = j => (j.code >= 95 ? 'Orages prévus' : j.neige < 1 && j.mm >= 3 && j.risque >= 55 ? 'Pluie prévue' : j.vent >= 60 ? 'Vent fort prévu' : '')
const beau = j => j.code < 95 && j.mm < 1 && j.risque <= 35 && j.vent < 45

const libre = a => !a.done && !a.skipped && !a.pour
const dehors = a => libre(a) && DEHORS.includes(typeDe(a.type))
const bouge = a => libre(a) && !FIXES.includes(typeDe(a.type))

// { id, de, vers, pourquoi, sorties, retours } ou null. Chaque ville garde ses journées.
export function echange(trip, jours, today, refus = []) {
  const de = new Map((jours || []).filter(j => j.date >= today && ecart(today, j.date) <= LOIN).map(j => [j.date, j]))
  // Une sortie déjà payée ou réservée a sa date : on n'y touche pas
  const payees = new Set([...(trip.expenses || []), ...Object.values(trip.voyageurData || {}).flatMap(v => v?.depenses || [])].map(e => e.activityId).filter(Boolean))
  const tenues = new Set((trip.resas || []).map(r => r.date).filter(Boolean))
  for (const e of trip.destinations?.length ? trip.destinations : [trip]) {
    const l = (e.days || []).filter(d => de.has(d.date) && !d.validated).sort((a, b) => a.date.localeCompare(b.date))
    for (const a of l) {
      const pourquoi = mauvais(de.get(a.date)), sorties = (a.activities || []).filter(dehors)
      if (!pourquoi || !sorties.length || tenues.has(a.date) || sorties.some(x => payees.has(x.id))) continue
      // « Laisser comme ça » vaut pour la journée entière, pas pour un seul des beaux jours
      const id = `${a.date}/${sorties.map(x => x.id).join()}`
      if (refus.includes(id)) continue
      const b = l.find(x => {
        const acts = x.activities || []
        return x.date !== a.date && x.date > today && beau(de.get(x.date)) && !acts.some(dehors) && !tenues.has(x.date)
          && !acts.some(y => typeDe(y.type) === 'voyage') && !acts.some(y => bouge(y) && payees.has(y.id))
          && (trip.voyageurs || []).every(v => isThere(v, a.date, trip) === isThere(v, x.date, trip))
      })
      if (b) return { id, de: a, vers: b, pourquoi, sorties, retours: (b.activities || []).filter(bouge) }
    }
  }
  return null
}

// Les sorties prennent le beau jour, ce qui s'y trouvait prend leur place. Repas et trajets ne bougent pas.
export function echangeJours(t, { de, vers, sorties, retours }) {
  const va = new Set(sorties.map(a => a.id)), vient = new Set(retours.map(a => a.id)), tout = new Map()
  surJours(t, l => { l.forEach(d => (d.activities || []).forEach(a => tout.set(a.id, a))); return l })
  const pose = (d, sans, avec) => ({ ...d, activities: [...avec].map(id => tout.get(id)).filter(Boolean).reduce(insere, (d.activities || []).filter(a => !sans.has(a.id))) })
  return surJours(t, l => l.map(d => (d.id === de.id ? pose(d, va, vient) : d.id === vers.id ? pose(d, vient, va) : d)))
}

// ─── BonJour ───────────────────────────────────────────────────────────

// « Samedi est pluvieux, dimanche s'annonce beau » : échanger les deux journées, ou laisser comme ça
export function BonJour({ trip, onChange }) {
  const cle = `q9_beaujour:${trip.id}`, today = getTodayStr()
  const [refus, setRefus] = useState(() => lis(cle, []))
  const lieux = lieuxDe(trip, null, today), avant = dansCombien(lieux, today)
  const jours = usePrevisions(lieux, avant !== null && avant <= LOIN), e = echange(trip, jours, today, refus)
  if (!e) return null
  const laisse = () => { const l = [...refus, e.id].slice(-30); setRefus(l); retiens(cle, l) }
  const noms = l => enListe(l.map(a => `« ${a.title} »`)), de = jourSemaine(e.de.date), vers = jourSemaine(e.vers.date), un = e.sorties.length === 1
  return (
    <div className="q9-beaujour" role="status">
      <p><b>{e.pourquoi} {de}, beau temps {vers}.</b> {noms(e.sorties)} {un ? 'serait' : 'seraient'} mieux {vers}.{e.retours.length > 0 && ` ${cap(noms(e.retours))} ${e.retours.length === 1 ? 'passerait' : 'passeraient'} à ${de}.`}</p>
      <div>
        <button className="q9-btn q9-jaune" onClick={() => annulable('Journées échangées', () => onChange(t => echangeJours(t, e)))}>Échanger</button>
        <button className="q9-lien" onClick={laisse}>Laisser comme ça</button>
      </div>
    </div>
  )
}
