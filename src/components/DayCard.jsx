import { texteRdv } from '../utils/rendezvous'
import Icon from './Icon'
import { demander } from '../utils/dire'
import { useState } from 'react'
import { escapeHtml, safeUrl } from '../utils/safe'
import { DIFFICULTY } from '../data/defaults'
import { calcDayStats, formatDuration } from '../utils'
import { enLettres, jourMois, jourNumero, nombre } from '../utils/texte'
import { combien } from '../utils/separe'
import { ChampDate } from './Champs'
import ActivityForm from './ActivityForm'
import { meConcerne } from '../utils/prive'
import Commentaires from '../idees/Commentaires'

// Convertit **gras** et _italique_ en HTML
function renderMd(text) {
  if (!text) return ''
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/_(.+?)_/g, '<em>$1</em>')
}

const FEATURE_MAP = {
  lac: ['pill-lac', 'Lac'],
  cascade: ['pill-cascade', 'Cascade'],
  faune: ['pill-faune', 'Faune'],
  vue: ['pill-vue', 'Vue'],
}

function MoveModal({ depart, onMove, onClose }) {
  const [date, setDate] = useState(depart)
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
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
    </div>
  )
}

function ActivityDetail({ lecture, messagesDe, onMessage, act, date, nbLa, auBudget, voyageurs, moi, onSeparer, onUpdate, onDelete, onMove, onValidate }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [moving, setMoving] = useState(false)

  const mots = messagesDe?.(act).length || 0
  const diff = DIFFICULTY.find(d => d.id === act.difficulty) || DIFFICULTY[0]

  return (
    <>
      <button className="q9-arret" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <b>{act.title}</b>
        <small>{[act.pour && (act.pour === moi ? 'Pour toi' : `Pour ${voyageurs.find(v => v.id === act.pour)?.name || 'un voyageur'}`), act.skipped ? 'Non fait' : act.done && 'Fait', act.subtitle, diff.id !== 'facile' && diff.label, mots > 0 && `${mots} message${mots > 1 ? 's' : ''}`].filter(Boolean).join(', ') || 'Voir le détail'}</small>
      </button>

      {open && (
        <div className="act-detail">
          {/* Stats */}
          {(act.distanceKm > 0 || act.dplus > 0 || act.durationMin > 0 || act.startTime || parseFloat(act.price) > 0) && (
            <div className="stats">
              {act.distanceKm > 0 && <span className="stat"><Icon name="distance" size={17} /> {act.distanceKm} km</span>}
              {act.dplus > 0 && <span className="stat"><Icon name="monte" size={17} /> {act.dplus}m D+</span>}
              {act.durationMin > 0 && <span className="stat"><Icon name="heure" size={17} /> {formatDuration(act.durationMin)}</span>}
              {parseFloat(act.price) > 0 && <span className="stat"><Icon name="prix" size={17} /> {parseFloat(act.price)} € par personne</span>}
              {act.startTime && (
                <span className="stat"><Icon name="heure" size={17} /> {act.startTime}{act.endTime ? `–${act.endTime}` : ''}</span>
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
                  {l.label}
                </a>
              ))}
            </div>
          )}

          {/* Gear */}
          {(act.gear || []).length > 0 && (
            <div className="gear-block">
              <strong>Matériel recommandé</strong>
              <ul>{act.gear.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </div>
          )}

          {/* Desc */}
          {act.desc && (
            <div className="desc" dangerouslySetInnerHTML={{ __html: renderMd(act.desc) }} />
          )}

          {/* Tip */}
          {act.tip && <div className="tip" dangerouslySetInnerHTML={{ __html: '<b>Conseil :</b> ' + renderMd(act.tip) }} />}

          {messagesDe && <Commentaires act={act} voyageurs={voyageurs} moi={moi} onChange={onMessage} />}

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
            {!act.done && <button className="btn" onClick={onSeparer}><Icon name="separer" size={17} /> Séparer en {enLettres(combien(act.title))}</button>}
            <button className="btn btn-danger"
              onClick={async () => await demander('Supprimer cette activité ?') && onDelete()} aria-label="Supprimer"><Icon name="corbeille" size={17} /></button>
          </div>}
        </div>
      )}

      {editing && (
        <ActivityForm
          initial={act} voyageurs={voyageurs} moi={moi} nbLa={nbLa} auBudget={auBudget}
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
export default function DayCard({ lecture, messagesDe, onMessage, day, voyageurs = [], moi, tous, couleur, isToday, absent, bord, aBudget = [], rdv, onValidateDay, onDeleteDay,
  onAddActivity, onUpdateActivity, onDeleteActivity, onMoveActivity, onValidateActivity, onSplitActivity, onAISearch, onReorderActivities }) {
  const [showForm, setShowForm] = useState(false)
  const [dragIdx, setDragIdx] = useState(null)
  const [dragOverIdx, setDragOverIdx] = useState(null)

  // Les autres gardent leur rang dans la journée : on les cache sans les retirer
  const cachees = tous ? 0 : day.activities.filter(a => !meConcerne(a, moi)).length, visibles = day.activities.length - cachees
  const stats = calcDayStats(tous ? day.activities : day.activities.filter(a => meConcerne(a, moi)))
  const total = [stats.totalKm > 0 && `${nombre(stats.totalKm)} km`, stats.totalDplus > 0 && `${stats.totalDplus} m de montée`, stats.totalMin > 0 && formatDuration(stats.totalMin)].filter(Boolean).join(', ')
  const nbLa = Math.max(1, voyageurs.length - (absent?.length || 0))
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
          <p>{visibles ? total || jourMois(day.date) : 'Rien de prévu pour le moment.'}</p>
          {rdv && <p className="q9-absents">Rendez-vous : {texteRdv(rdv)}</p>}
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
              <li key={act.id} draggable={!lecture} className={`${act.done || act.skipped ? 'fait' : ''}${dragOverIdx === i && dragIdx !== i ? ' ici' : ''}`}
                onDragStart={() => setDragIdx(i)} onDragOver={e => { e.preventDefault(); setDragOverIdx(i) }} onDragEnd={drop} style={{ opacity: dragIdx === i ? .5 : 1 }}>
                <time>{act.startTime}</time>
                <div>
                  <ActivityDetail lecture={lecture} messagesDe={messagesDe} onMessage={fn => onMessage(day.id, act.id, fn)} act={act} date={day.date} nbLa={nbLa} auBudget={aBudget.includes(act.id)} voyageurs={voyageurs} moi={moi} onSeparer={() => onSplitActivity(day.id, act)}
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
        <ActivityForm title="Nouvelle activité" nbLa={nbLa} voyageurs={voyageurs} moi={moi} onSave={act => { onAddActivity(day.id, act); setShowForm(false) }} onClose={() => setShowForm(false)} />
      )}
    </section>
  )
}
