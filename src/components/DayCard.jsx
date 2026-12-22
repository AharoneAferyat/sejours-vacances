import { useState } from 'react'
import { escapeHtml, safeUrl } from '../utils/safe'
import { DIFFICULTY } from '../data/defaults'
import { calcDayStats, formatDuration, displayToISO } from '../utils'
import { jourMois, jourNumero, nombre } from '../utils/texte'
import ActivityForm from './ActivityForm'

// Convertit **gras** et _italique_ en HTML
function renderMd(text) {
  if (!text) return ''
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/_(.+?)_/g, '<em>$1</em>')
}

const FEATURE_MAP = {
  lac: ['pill-lac', '🏞 Lac'],
  cascade: ['pill-cascade', '💦 Cascade'],
  faune: ['pill-faune', '🦌 Faune'],
  vue: ['pill-vue', '🔭 Vue'],
}

function MoveModal({ onMove, onClose }) {
  const [display, setDisplay] = useState('')

  const handleChange = (e) => {
    let v = e.target.value.replace(/[^\d/]/g, '')
    const digits = v.replace(/\D/g, '')
    if (digits.length <= 2) v = digits
    else if (digits.length <= 4) v = digits.slice(0,2) + '/' + digits.slice(2)
    else v = digits.slice(0,2) + '/' + digits.slice(2,4) + '/' + digits.slice(4,8)
    setDisplay(v)
  }

  const handleConfirm = () => {
    const iso = displayToISO(display)
    if (!iso) return alert('Date invalide — format JJ/MM/AAAA')
    onMove(iso)
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 340 }}>
        <h2>📅 Déplacer l'activité</h2>
        <div className="form-group">
          <label>Nouvelle date (JJ/MM/AAAA)</label>
          <input value={display} onChange={handleChange} placeholder="ex: 09/07/2026" maxLength={10} />
        </div>
        <p style={{ fontSize: '.8rem', color: 'var(--text-muted)', marginBottom: '.75rem' }}>
          Si la date n'existe pas encore dans le planning, elle sera créée automatiquement.
        </p>
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={handleConfirm}>Déplacer</button>
        </div>
      </div>
    </div>
  )
}

function ActivityDetail({ act, onUpdate, onDelete, onMove, onValidate }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [moving, setMoving] = useState(false)

  const diff = DIFFICULTY.find(d => d.id === act.difficulty) || DIFFICULTY[0]

  return (
    <>
      <button className="q9-arret" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <b>{act.title}</b>
        <small>{[act.skipped ? 'Non fait' : act.done && 'Fait', act.subtitle, diff.id !== 'facile' && diff.label].filter(Boolean).join(', ') || 'Voir le détail'}</small>
      </button>

      {open && (
        <div className="act-detail">
          {/* Stats */}
          {(act.distanceKm > 0 || act.dplus > 0 || act.durationMin > 0 || act.startTime) && (
            <div className="stats">
              {act.distanceKm > 0 && <span className="stat">📍 {act.distanceKm} km</span>}
              {act.dplus > 0 && <span className="stat">⬆️ {act.dplus}m D+</span>}
              {act.durationMin > 0 && <span className="stat">⏱ {formatDuration(act.durationMin)}</span>}
              {act.price && parseFloat(act.price) > 0 && <span className="stat">💰 {parseFloat(act.price)}€</span>}
              {act.startTime && (
                <span className="stat">🕗 {act.startTime}{act.endTime ? `–${act.endTime}` : ''}</span>
              )}
            </div>
          )}

          {/* Features */}
          {(act.features || []).length > 0 && (
            <div className="pills">
              {act.features.map(f => FEATURE_MAP[f] && (
                <span key={f} className={`pill ${FEATURE_MAP[f][0]}`}>{FEATURE_MAP[f][1]}</span>
              ))}
            </div>
          )}

          {/* Links */}
          {(act.links || []).length > 0 && (
            <div className="links">
              {act.links.map((l, i) => (
                <a key={i} className="ext-link" href={safeUrl(l.url)} target="_blank" rel="noreferrer">
                  🗺 {l.label} ↗
                </a>
              ))}
            </div>
          )}

          {/* Gear */}
          {(act.gear || []).length > 0 && (
            <div className="gear-block">
              <strong>🎒 Matériel recommandé</strong>
              <ul>{act.gear.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </div>
          )}

          {/* Desc */}
          {act.desc && (
            <div className="desc" dangerouslySetInnerHTML={{ __html: renderMd(act.desc) }} />
          )}

          {/* Tip */}
          {act.tip && <div className="tip" dangerouslySetInnerHTML={{ __html: '💡 ' + renderMd(act.tip) }} />}

          {/* Actions */}
          <div className="card-actions">
            <button className={`btn btn-validate${act.done ? ' done' : ''}`} onClick={onValidate}>
              {act.done ? '✅ Validée' : '○ Valider'}
            </button>
            <button className={`btn${act.skipped ? ' btn-skipped' : ''}`} onClick={() => onUpdate({ skipped: !act.skipped, done: false })} style={act.skipped ? { background: 'var(--amber-light)', color: 'var(--amber)', borderColor: 'var(--amber)' } : {}}>
              ⏭ Non fait
            </button>
            <button className="btn" onClick={() => setEditing(true)}>✏️ Modifier</button>
            <button className="btn" onClick={() => setMoving(true)}>📅 Déplacer</button>
            <button className="btn btn-danger"
              onClick={() => confirm('Supprimer cette activité ?') && onDelete()}>🗑</button>
          </div>
        </div>
      )}

      {editing && (
        <ActivityForm
          initial={act}
          title="Modifier l'activité"
          onSave={(updated) => { onUpdate(updated); setEditing(false) }}
          onClose={() => setEditing(false)}
        />
      )}

      {moving && (
        <MoveModal
          onMove={(date) => { onMove(date); setMoving(false) }}
          onClose={() => setMoving(false)}
        />
      )}
    </>
  )
}

// Une journée du planning = une grande section, avec les activités comme arrêts
export default function DayCard({ day, couleur, isToday, absent, onValidateDay, onDeleteDay,
  onAddActivity, onUpdateActivity, onDeleteActivity, onMoveActivity, onValidateActivity, onAISearch, onReorderActivities }) {
  const [showForm, setShowForm] = useState(false)
  const [dragIdx, setDragIdx] = useState(null)
  const [dragOverIdx, setDragOverIdx] = useState(null)

  const stats = calcDayStats(day.activities)
  const total = [stats.totalKm > 0 && `${nombre(stats.totalKm)} km`, stats.totalDplus > 0 && `${stats.totalDplus} m de montée`, stats.totalMin > 0 && formatDuration(stats.totalMin)].filter(Boolean).join(', ')
  const drop = () => {
    if (dragIdx !== null && dragOverIdx !== null && dragIdx !== dragOverIdx) onReorderActivities?.(day.id, dragIdx, dragOverIdx)
    setDragIdx(null); setDragOverIdx(null)
  }

  return (
    <section id={'day-' + day.id} className={`q9-journee ${couleur}`}>
      <div className="q9-in q9-duo q9-haut q9-jour-duo">
        <div>
          {isToday && <span className="q9-aujourdhui">Aujourd'hui</span>}
          <h2>{jourNumero(day.date)}</h2>
          <p>{day.activities.length ? total || jourMois(day.date) : 'Rien de prévu pour le moment.'}</p>
          {absent?.length > 0 && <p className="q9-absents">Sans {absent.join(', ')}</p>}
          <div className="q9-actions">
            <button className="q9-btn q9-jaune" onClick={() => setShowForm(true)}>Ajouter une activité</button>
            <button className="q9-btn" onClick={() => onAISearch(day.id)}>Demander à l'IA</button>
          </div>
          <div className="q9-discret">
            {day.activities.length > 0 && <button className="q9-lien" aria-pressed={!!day.validated} onClick={onValidateDay}>{day.validated ? 'Journée faite ✓' : 'Marquer comme faite'}</button>}
            <button className="q9-lien" onClick={() => confirm('Supprimer ce jour et toutes ses activités ?') && onDeleteDay()}>Supprimer le jour</button>
          </div>
        </div>
        {day.activities.length > 0 && (
          <ul className="q9-arrets">
            {day.activities.map((act, i) => (
              <li key={act.id} draggable className={`${act.done || act.skipped ? 'fait' : ''}${dragOverIdx === i && dragIdx !== i ? ' ici' : ''}`}
                onDragStart={() => setDragIdx(i)} onDragOver={e => { e.preventDefault(); setDragOverIdx(i) }} onDragEnd={drop} style={{ opacity: dragIdx === i ? .5 : 1 }}>
                <time>{act.startTime}</time>
                <div>
                  <ActivityDetail act={act}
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
        <ActivityForm title="Nouvelle activité" onSave={act => { onAddActivity(day.id, act); setShowForm(false) }} onClose={() => setShowForm(false)} />
      )}
    </section>
  )
}
