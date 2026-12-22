import Icon from './Icon'
import { avertir, demander } from '../utils/dire'
import { useState } from 'react'
import DayPicker from './DayPicker'
import { datesOf, isPartial, isOrganizer } from '../utils/presence'

function AddEmailInline({ voyageurId, onAdd }) {
  const [editing, setEditing] = useState(false)
  const [email, setEmail] = useState('')
  if (!editing) return (
    <button onClick={() => setEditing(true)} style={{ background: 'rgba(15,110,86,.08)', border: '1px dashed rgba(15,110,86,.3)', borderRadius: 7, padding: '4px 10px', color: 'var(--green)', cursor: 'pointer', fontFamily: 'inherit', fontSize: '.8rem', fontWeight: 500, width: '100%', textAlign: 'left' }}>
      ＋ Inviter par e-mail
    </button>
  )
  return (
    <div style={{ display: 'flex', gap: '.3rem' }}>
      <input value={email} onChange={e => setEmail(e.target.value)} placeholder="prenom@exemple.com" type="email"
        style={{ flex: 1, border: '1px solid var(--border)', borderRadius: 7, padding: '5px 8px', fontSize: '.8rem', fontFamily: 'inherit', outline: 'none' }}
        onKeyDown={e => e.key === 'Enter' && email && onAdd(email)} autoFocus />
      <button onClick={() => { if (email) onAdd(email); setEditing(false) }} className="btn btn-primary" style={{ fontSize: '.8rem', padding: '5px 10px' }}>OK</button>
      <button onClick={() => setEditing(false)} className="btn" style={{ fontSize: '.8rem', padding: '5px 8px' }} aria-label="Annuler"><Icon name="croix" size={17} /></button>
    </div>
  )
}

function Avatar({ name, size = 44, color, index = 0 }) {
  const colors = ['#d13f1f','#1c5f98','#1d1838','#8a5a00','#8a3465','#2f7fc4','#5b2c5c']
  const bg = color || colors[index % colors.length]
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', background: bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.4, fontWeight: 700, color: '#fff', flexShrink: 0,
      boxShadow: '0 2px 8px rgba(0,0,0,.12)'
    }}>
      {name.charAt(0).toUpperCase()}
    </div>
  )
}

export default function VoyageursModal({ trip, voyageurs, canInvite, onAdd, onRemove, onUpdateEmail, onUpdateVoyageur, onClose }) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [showAccess, setShowAccess] = useState(null)
  const [newDays, setNewDays] = useState(null) // jours de présence du nouveau voyageur

  const COLORS = ['#d13f1f','#1c5f98','#1d1838','#8a5a00','#8a3465','#2f7fc4','#5b2c5c']

  const handleAdd = () => {
    if (!name.trim()) return avertir('Il manque le prénom')
    onAdd(name.trim(), email.trim() || null, newDays)
    setName(''); setEmail(''); setNewDays(null); setAdding(false)
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 460 }}>

        {/* Header */}
        <div style={{ marginBottom: '1.1rem' }}>
          <h2 style={{ marginBottom: '.2rem' }}>Voyageurs</h2>
          <div style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>{trip?.name} · {voyageurs.length} participant{voyageurs.length > 1 ? 's' : ''}</div>
        </div>

        {/* Avatars row */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
          {voyageurs.map((v, i) => (
            <div key={v.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.35rem', cursor: 'pointer' }}
              onClick={() => setShowAccess(showAccess === v.id ? null : v.id)}>
              <div style={{ position: 'relative' }}>
                <Avatar name={v.name} size={52} index={i} />
                {isOrganizer(v, trip) && (
                  <div style={{ position: 'absolute', bottom: -2, right: -2, fontSize: '.8rem', background: '#fff', borderRadius: '50%', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,.15)' }}><Icon name="valide" size={13} /></div>
                )}
              </div>
              <div style={{ fontSize: '.8rem', fontWeight: 500, color: 'var(--text)', textAlign: 'center' }}>{v.name}</div>
              {v.email && <div style={{ fontSize: '.8rem', color: 'var(--text-muted)', maxWidth: 70, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.email.split('@')[0]}</div>}
            </div>
          ))}

          {/* Add button */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.35rem', cursor: 'pointer' }}
            onClick={() => setAdding(true)}>
            <div style={{ width: 52, height: 52, borderRadius: '50%', border: '2px dashed var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', color: 'var(--text-muted)' }}><Icon name="ajout" size={24} /></div>
            <div style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>Ajouter</div>
          </div>
        </div>

        {/* Access info panel */}
        {showAccess && (() => {
          const v = voyageurs.find(x => x.id === showAccess)
          const i = voyageurs.findIndex(x => x.id === showAccess)
          if (!v) return null
          return (
            <div style={{ background: 'var(--gray-light)', borderRadius: 10, padding: '.9rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '.6rem' }}>
                  <Avatar name={v.name} size={36} index={i} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '.88rem' }}>{v.name}</div>
                    {isOrganizer(v, trip) && <div style={{ fontSize: '.8rem', color: 'var(--green)' }}>Organisateur</div>}
                  </div>
                </div>
                {!isOrganizer(v, trip) && (canInvite || !v.uid) && (
                  <button className="btn btn-danger" style={{ fontSize: '.8rem' }}
                    onClick={async () => { if (await demander(`Retirer ${v.name} ?`)) { onRemove(v.id); setShowAccess(null) } }}>
                    Retirer
                  </button>
                )}
              </div>

              <DayPicker trip={trip} value={isPartial(v, trip) ? datesOf(v, trip) : null} label="Présence"
                onChange={days => onUpdateVoyageur?.(v.id, { days, destinationIds: null })} />
              {!isOrganizer(v, trip) && (
                <>
                  <div style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: '.4rem' }}>
                    Accès au séjour
                  </div>

                  {v.uid ? <p style={{ fontSize: '.85rem' }}>Est à bord avec son compte{v.email ? ` (${v.email})` : ''}.</p>
                    : v.email ? <p style={{ fontSize: '.85rem' }}>Invitation en attente : {v.email}</p>
                    : canInvite ? <AddEmailInline voyageurId={v.id} onAdd={email => onUpdateEmail(v.id, email)} />
                    : <p style={{ fontSize: '.85rem' }}>N'a pas encore de compte.</p>}
                </>
              )}
            </div>
          )
        })()}

        {/* Add form */}
        {adding && (
          <div style={{ background: 'var(--green-light)', borderRadius: 10, padding: '.9rem', marginBottom: '.75rem', border: '1px solid rgba(15,110,86,.2)' }}>
            <div style={{ fontWeight: 600, fontSize: '.85rem', marginBottom: '.75rem', color: 'var(--green)' }}>Nouveau voyageur</div>
            <div className="form-group">
              <label>Prénom *</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="ex: Sarah, Papa…"
                onKeyDown={e => e.key === 'Enter' && handleAdd()} autoFocus />
            </div>
            {canInvite && <div className="form-group">
              <label>E-mail (facultatif) : l'invitation arrive dans son compte</label>
              <input value={email} onChange={e => setEmail(e.target.value)} placeholder="prenom@exemple.com" type="email" />
            </div>}
            <DayPicker trip={trip} value={newDays} onChange={setNewDays} label="Pour quels jours ?" />
            <div style={{ display: 'flex', gap: '.4rem' }}>
              <button className="btn" onClick={() => { setAdding(false); setName(''); setEmail('') }}>Annuler</button>
              <button className="btn btn-primary" onClick={handleAdd}>Ajouter</button>
            </div>
          </div>
        )}

        <div className="modal-actions">
          <button className="btn btn-primary" onClick={onClose}>Fermer</button>
        </div>
      </div>
    </div>
  )
}
