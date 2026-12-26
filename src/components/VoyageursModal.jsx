import Icon from './Icon'
import { avertir, demander } from '../utils/dire'
import { OPTIONS } from '../options'
import Regime from '../idees/Regime'
import { texteRegime, videRegime } from '../utils/regime'
import Prenom from '../idees/Prenom'
import { MonVisage, Visage } from '../idees/Avatar'
import { Choix } from './Champs'
import { traces } from '../utils/voyageurs'
import { useState } from 'react'
import DayPicker from './DayPicker'
import { datesOf, isPartial, isOrganizer } from '../utils/presence'

function AddEmailInline({ onAdd }) {
  const [email, setEmail] = useState('')
  return (
    <form className="add-row" onSubmit={e => { e.preventDefault(); onAdd(email); setEmail('') }}>
      <input value={email} onChange={e => setEmail(e.target.value)} placeholder="prenom@exemple.com" type="email" required aria-label="Son e-mail" />
      <button className="btn btn-primary">Inviter</button>
    </form>
  )
}

// Retirer quelqu'un : s'il partage des dépenses, on demande ce qu'elles deviennent
function Retirer({ v, trip, compte, onRemove }) {
  const [ouvert, setOuvert] = useState(false)
  const { paye, partage } = traces(trip, v.id)
  if (!ouvert) return <button className="btn btn-danger" onClick={() => setOuvert(true)}>Retirer</button>
  const e = paye.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
  return (
    <div className="q9-retirer" role="group" aria-label={`Retirer ${v.name}`}>
      <b>Retirer {v.name} du séjour ?</b>
      <p>{[compte && v.uid && 'Il n\'y aura plus accès.', 'Sa valise est effacée.', paye > 0 && `${v.name} a payé ${e} pour le groupe : ses remboursements restent dans les comptes.`, partage > 0 && `${partage > 1 ? `${partage} dépenses sont partagées` : 'Une dépense est partagée'} avec ${v.name}.`].filter(Boolean).join(' ').replace("Il n'y aura plus accès.", `${v.name} n'y aura plus accès.`)}</p>
      <div className="q9-actions">
        {partage > 0 ? <>
          <button className="btn btn-danger" onClick={() => onRemove(true)}>Retirer, sa part lui reste</button>
          <button className="btn btn-danger" onClick={() => onRemove(false)}>Retirer, les autres prennent sa part</button>
        </> : <button className="btn btn-danger" onClick={() => onRemove(true)}>Oui, retirer</button>}
        <button className="btn" onClick={() => setOuvert(false)}>Annuler</button>
      </div>
    </div>
  )
}

export default function VoyageursModal({ moi, uid, admin, lecteur, onDroits, onConfier, trip, voyageurs, canInvite, onAdd, onRemove, onUpdateEmail, onUpdateVoyageur, onRegime, onVisage, onClose }) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [showAccess, setShowAccess] = useState(null)
  const [regime, setRegime] = useState(null)
  const [habille, setHabille] = useState(null)
  const [newDays, setNewDays] = useState(null) // jours de présence du nouveau voyageur

  const handleAdd = () => {
    if (!name.trim()) return avertir('Il manque le prénom')
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) return avertir("Cet e-mail n'a pas l'air complet")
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
          {voyageurs.map(v => (
            <button key={v.id} type="button" className="q9-tete" aria-expanded={showAccess === v.id}
              onClick={() => setShowAccess(showAccess === v.id ? null : v.id)}>
              <div style={{ position: 'relative' }}>
                <Visage v={v} taille={52} />
                {isOrganizer(v, trip) && (
                  <div style={{ position: 'absolute', bottom: -2, right: -2, fontSize: '.8rem', background: '#fff', borderRadius: '50%', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 4px rgba(0,0,0,.15)' }}><Icon name="valide" size={13} /></div>
                )}
              </div>
              <div style={{ fontSize: '.8rem', fontWeight: 500, color: 'var(--text)', textAlign: 'center' }}>{v.name}</div>
              {v.email && <div style={{ fontSize: '.8rem', color: 'var(--text-muted)', maxWidth: 70, textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v.email.split('@')[0]}</div>}
            </button>
          ))}

          {!trip.closed && !lecteur && <>
          <button type="button" className="q9-tete" onClick={() => setAdding(true)}>
            <div style={{ width: 52, height: 52, borderRadius: '50%', border: '2px dashed var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', color: 'var(--text-muted)' }}><Icon name="ajout" size={24} /></div>
            <div style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>Ajouter</div>
          </button></>}
        </div>

        {OPTIONS.droits && canInvite && voyageurs.some(v => v.uid && v.uid !== trip.ownerUid) && !showAccess && !adding && <div className="form-group"><label htmlFor="droits">Le programme</label>
          <Choix id="droits" etiquette="Le programme" value={trip.droits || ''} onChange={e => onDroits(e.target.value)}><option value="">Tout le monde peut le changer</option><option value="lecture">Moi seul peux le changer</option></Choix>
          <small>{trip.droits === 'lecture' ? 'Les autres gardent leurs bagages, leurs billets, le budget, les votes et les messages.' : 'Chacun peut ajouter, déplacer ou supprimer une activité.'}</small></div>}

        {/* Access info panel */}
        {showAccess && (() => {
          const v = voyageurs.find(x => x.id === showAccess)
          if (!v) return null
          return (
            <div style={{ background: 'var(--gray-light)', borderRadius: 10, padding: '.9rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '.6rem' }}>
                  <Visage v={v} taille={44} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '.88rem' }}>{v.name}</div>
                    {isOrganizer(v, trip) && <div style={{ fontSize: '.8rem', color: 'var(--green)' }}>Organisateur</div>}
                  </div>
                </div>
              </div>

              {OPTIONS.avatars && !admin && (v.id === moi || (!v.uid && !lecteur && !trip.closed)) && <p style={{ marginBottom: '.8rem' }}><button className="btn" onClick={() => setHabille(v)}>{v.id === moi ? 'Changer mon visage' : 'Changer son visage'}</button></p>}
              {OPTIONS.prenoms && (admin || !v.uid || v.id === moi) && !trip.closed && !lecteur && v.id !== moi && <Prenom key={v.id + v.name} label={v.uid ? 'Prénom' : 'Prénom (ajouté à la main, sans compte)'} valeur={v.name} onSave={name => { onUpdateVoyageur(v.id, { name }) }} />}
              {(!lecteur || v.id === moi) && <DayPicker trip={trip} value={isPartial(v, trip) ? datesOf(v, trip) : null} label="Présence"
                onChange={days => onUpdateVoyageur?.(v.id, { days, destinationIds: null })} />}
              {OPTIONS.regimes && (() => {
                const mien = v.id === moi && !admin, libre = !trip.closed && (mien || (!v.uid && !lecteur))
                return (libre || !videRegime(v.regime)) && <div style={{ margin: '.6rem 0 1rem' }}>
                  <div style={{ fontSize: '.95rem', fontWeight: 600, marginBottom: '.4rem' }}>Allergies et régimes</div>
                  {!videRegime(v.regime) && <p style={{ fontSize: '.85rem', marginBottom: '.4rem' }}>{v.name} : {texteRegime(v.regime)}</p>}
                  {libre && <button className="btn" onClick={() => setRegime(v)}>{videRegime(v.regime) ? 'Remplir' : 'Changer'}</button>}
                </div>
              })()}
              {!isOrganizer(v, trip) && (
                <>
                  <div style={{ fontSize: '.95rem', fontWeight: 600, marginBottom: '.4rem' }}>
                    Accès au séjour
                  </div>

                  {v.uid ? <p style={{ fontSize: '.85rem' }}>Est à bord avec son compte{v.email ? ` (${v.email})` : ''}.</p>
                    : v.email && trip.invitedEmails?.includes(v.email.toLowerCase()) ? <p style={{ fontSize: '.85rem' }}>Invitation en attente : {v.email}</p>
                    : v.email && canInvite ? <p style={{ fontSize: '.85rem' }}>L'invitation envoyée à {v.email} a été annulée ou refusée. <button className="btn" onClick={() => onUpdateEmail(v.id, v.email)}>Inviter à nouveau</button></p>
                    : canInvite ? <AddEmailInline onAdd={email => onUpdateEmail(v.id, email)} />
                    : <p style={{ fontSize: '.85rem' }}>N'a pas encore de compte. L'organisateur peut l'inviter.</p>}
                  {OPTIONS.confier && canInvite && v.uid && <p style={{ margin: '12px 0 10px' }}><button className="btn" onClick={async () => await demander(admin ? `Confier le séjour à ${v.name} ? Cette personne en devient l'organisatrice.` : `Confier le séjour à ${v.name} ? Cette personne pourra inviter, retirer, clore et supprimer à ta place. Toi, tu restes à bord.`) && onConfier(v)}>Lui confier le séjour</button></p>}
                  {(canInvite || !v.uid) && !lecteur && <Retirer key={v.id} v={v} trip={trip} compte={canInvite} onRemove={garde => { onRemove(v.id, garde); setShowAccess(null) }} />}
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
              <p style={{ fontSize: '.95rem', marginBottom: 10 }}>Pas besoin de compte : un enfant, ou un ami pas encore inscrit, compte quand même dans les partages. S'il s'inscrit plus tard, il retrouvera sa place.</p>
              <label>Prénom *</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="ex: Sarah, Papa…"
                onKeyDown={e => e.key === 'Enter' && handleAdd()} autoFocus />
            </div>
            {canInvite && <div className="form-group">
              <label>E-mail (facultatif) : l'invitation arrive dans son compte</label>
              <input value={email} onChange={e => setEmail(e.target.value)} placeholder="prenom@exemple.com" type="email" />
            </div>}
            <DayPicker trip={trip} value={newDays} onChange={setNewDays} label="Pour quels jours ?" />
            <div style={{ display: 'flex', gap: '.4rem' }}>
              <button className="btn" onClick={() => { setAdding(false); setName(''); setEmail(''); setNewDays(null) }}>Annuler</button>
              <button className="btn btn-primary" onClick={handleAdd}>Ajouter</button>
            </div>
          </div>
        )}

        <div className="modal-actions">
          <button className="btn btn-primary" onClick={onClose}>Fermer</button>
        </div>
        {habille && <MonVisage voyageur={habille} moi={habille.id === moi} onSave={a => onVisage(habille, a)} onClose={() => setHabille(null)} />}
        {regime && <Regime voyageur={regime} uid={regime.id === moi && !admin ? regime.uid : null} onSave={r => onRegime(regime.id, r)} onClose={() => setRegime(null)} />}
      </div>
    </div>
  )
}
