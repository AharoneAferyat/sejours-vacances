import { texteRdv } from '../utils/rendezvous'
import Icon from './Icon'
import { demander } from '../utils/dire'
import { useState } from 'react'
import { Details, Faits } from './Fiche'
import { DIFFICULTY } from '../data/defaults'
import { calcDayStats, formatDuration } from '../utils'
import { enLettres, jourMois, jourNumero, nombre } from '../utils/texte'
import { combien } from '../utils/separe'
import { ChampDate } from './Champs'
import ActivityForm from './ActivityForm'
import { meConcerne } from '../utils/prive'
import Commentaires from '../idees/Commentaires'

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

function ActivityDetail({ lecture, messagesDe, onMessage, act, date, nbLa, auBudget, voyageurs, moi, onSeparer, onUpdate, onDelete, onMove, onRang, onValidate }) {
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
export default function DayCard({ lecture, messagesDe, onMessage, day, voyageurs = [], moi, tous, couleur, isToday, absent, bord, aBudget = [], rdv, aussi = [], onValidateDay, onDeleteDay,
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
    <section id={'day-' + day.id} className={`q9-journee ${couleur}`}>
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
                  <ActivityDetail lecture={lecture} messagesDe={messagesDe} onMessage={fn => onMessage(day.id, act.id, fn)} act={act} date={day.date} nbLa={nbLa} auBudget={aBudget.includes(act.id)} voyageurs={voyageurs} moi={moi} onRang={rang(i)} onSeparer={() => onSplitActivity(day.id, act)}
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
