import { useState } from 'react'
import { isThere, isPartial } from '../utils/presence'
import { sharesOf, calcBalances } from '../utils/budget'
import { cap, euros, jourCourt } from '../utils/texte'

const R = 16, SP = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 }
const CAT_LABELS = { transport: 'Transport', repas: 'Repas', activites: 'Activités', hebergement: 'Hébergement', courses: 'Courses', autre: 'Autre' }
const montant = e => parseFloat(e.amount) || 0
const somme = list => list.reduce((t, e) => t + montant(e), 0)

/* ─── ADD EXPENSE MODAL ────────────────────────────────────────── */
function AddExpenseForm({ trip, voyageurs, days, onAdd, onClose, currentVoyageurId, initial }) {
  const present = date => voyageurs.filter(v => isThere(v, date, trip)).map(v => v.id)
  const [form, setForm] = useState({
    label: initial?.label || '', amount: initial?.amount || '', category: initial?.category || 'repas', type: initial?.type || 'common',
    payerId: initial?.payerId || currentVoyageurId || voyageurs[0]?.id || '',
    participants: initial?.participants?.length ? initial.participants : present(initial ? initial.date : days[0]?.date),
    byNights: initial?.byNights || false,
    dayId: initial?.dayId || days[0]?.id || '', date: initial?.date || days[0]?.date || '',
    activityId: initial?.activityId || ''
  })
  const isEditing = !!initial
  const set = (k,v) => setForm(f => ({ ...f, [k]: v }))
  const selectedDay = days.find(d => d.id === form.dayId)
  const dayActivities = selectedDay?.activities?.filter(a => !a.skipped) || []
  const toggleP = (vid) => {
    const p = form.participants.includes(vid) ? form.participants.filter(x=>x!==vid) : [...form.participants, vid]
    if (p.length > 0) set('participants', p)
  }
  const submit = () => {
    if (!form.label.trim() || !form.amount) return alert('Titre et montant requis')
    if (isEditing) {
      onAdd({ ...initial, ...form, amount:parseFloat(form.amount), activityId: form.activityId || '' })
    } else {
      onAdd({ ...form, id:'exp_'+Date.now(), amount:parseFloat(form.amount), createdAt:Date.now(), activityId: form.activityId || '' })
    }
    onClose()
  }
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth:480 }}>
        <h2 style={{ marginBottom:SP.lg }}>{isEditing ? 'Modifier la dépense' : 'Nouvelle dépense'}</h2>
        <div className="form-group"><label>Description *</label><input value={form.label} onChange={e=>set('label',e.target.value)} placeholder="ex: Déjeuner au refuge…" autoFocus /></div>
        <div className="form-row">
          <div className="form-group"><label>Montant (€) *</label><input type="number" step="0.01" value={form.amount} onChange={e=>set('amount',e.target.value)} placeholder="0" /></div>
          <div className="form-group"><label>Catégorie</label>
            <select value={form.category} onChange={e=>set('category',e.target.value)}>{Object.entries(CAT_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
          </div>
        </div>
        <div className="form-group"><label>Journée</label>
          <select value={form.dayId} onChange={e => { const day=days.find(d=>d.id===e.target.value); set('dayId',e.target.value); set('date',day?.date||''); set('activityId',''); set('participants', present(day?.date)) }}>
            <option value="">Sans journée</option>
            {days.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </div>
        {dayActivities.length > 0 && (
          <div className="form-group"><label>Associer à une activité</label>
            <select value={form.activityId} onChange={e => set('activityId', e.target.value)} style={{ fontSize: '.82rem' }}>
              <option value="">Aucune activité</option>
              {dayActivities.map(a => <option key={a.id} value={a.id}>{a.emoji || '🎯'} {a.title}</option>)}
            </select>
          </div>
        )}
        <div className="form-group"><label>Type de dépense</label>
          <div style={{ display:'flex', gap:SP.sm }}>
            {[['common','👥 Commune','Partagée entre voyageurs'],['perso','👤 Perso','Visible uniquement par toi']].map(([val,lbl,desc])=>(
              <button key={val} onClick={()=>set('type',val)} style={{
                flex:1, padding:SP.sm+'px', border:`1.5px solid ${form.type===val?'var(--green)':'var(--border)'}`,
                borderRadius:R, background:form.type===val?'var(--green-light)':'transparent', cursor:'pointer', fontFamily:'inherit', textAlign:'left'
              }}>
                <div style={{ fontSize:'.82rem', fontWeight:600, color:form.type===val?'var(--green)':'var(--text)' }}>{lbl}</div>
                <div style={{ fontSize: '.8rem', color:'var(--text-muted)', marginTop:2 }}>{desc}</div>
              </button>
            ))}
          </div>
        </div>
        {form.type==='common' && (<>
          <div className="form-group"><label>Payé par</label>
            <select value={form.payerId} onChange={e=>set('payerId',e.target.value)}>{voyageurs.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>
          </div>
          <div className="form-group"><label>Pour qui</label>
            <div style={{ display:'flex', gap:SP.xs, flexWrap:'wrap', marginTop:SP.xs, alignItems:'center' }}>
              <button onClick={()=>set('participants', form.participants.length===voyageurs.length?[]:voyageurs.map(v=>v.id))} style={{
                padding:'5px 12px', borderRadius:20, border:`1.5px solid ${form.participants.length===voyageurs.length?'var(--green)':'var(--border)'}`,
                background:form.participants.length===voyageurs.length?'var(--green)':'transparent', color:form.participants.length===voyageurs.length?'#fff':'var(--text-muted)',
                cursor:'pointer', fontFamily:'inherit', fontSize: '.8rem', fontWeight:600
              }}>👥 Tous</button>
              {voyageurs.map(v=>(
                <button key={v.id} onClick={()=>toggleP(v.id)} style={{
                  padding:'5px 12px', borderRadius:20, border:`1.5px solid ${form.participants.includes(v.id)?'var(--green)':'var(--border)'}`,
                  background:form.participants.includes(v.id)?'var(--green)':'transparent', color:form.participants.includes(v.id)?'#fff':'var(--text-muted)',
                  cursor:'pointer', fontFamily:'inherit', fontSize:'.8rem', fontWeight:500
                }}>{v.name}</button>
              ))}
            </div>
            {voyageurs.some(v => isPartial(v, trip)) && (
              <label className="q9-nuits"><input type="checkbox" checked={form.byNights} onChange={e => { set('byNights', e.target.checked); if (e.target.checked) set('participants', voyageurs.map(v => v.id)) }} /> Partager selon les nuits de chacun (logement)</label>
            )}
            {form.amount && <div style={{ fontSize: '.8rem', color:'var(--text-muted)', marginTop:SP.xs }}>{form.byNights
              ? sharesOf(form, voyageurs, trip).map(p => `${voyageurs.find(v => v.id === p.id)?.name} ${euros(p.amount)}`).join(', ')
              : `= ${euros(parseFloat(form.amount)/form.participants.length)} / personne`}</div>}
          </div>
        </>)}
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={submit}>{isEditing ? '✓ Enregistrer' : '＋ Ajouter'}</button>
        </div>
      </div>
    </div>
  )
}

// Des barres horizontales : catégories, jours, personnes
function Barres({ rows }) {
  const max = Math.max(...rows.map(r => r[1]), 1)
  return (
    <ul className="q9-barres">
      {rows.map(([nom, v]) => <li key={nom}><span>{nom}</span><b>{euros(v)}</b><i style={{ width: `${v / max * 100}%` }} /></li>)}
    </ul>
  )
}

export default function Budget({ trip, voyageurs, activeVoyageurId, onUpdate }) {
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState(null) // dépense en cours de modification
  const [filtre, setFiltre] = useState('toutes')
  const [cherche, setCherche] = useState('')

  const days = trip.days || []
  const budget = trip.budget || 0
  const toutes = trip.expenses || []
  const communes = toutes.filter(e => !e.settled)
  const rendus = toutes.filter(e => e.settled)
  const vd = trip.voyageurData || {}
  const perso = vd[activeVoyageurId]?.depenses || []
  const savePerso = depenses => onUpdate({ voyageurData: { ...vd, [activeVoyageurId]: { ...vd[activeVoyageurId], depenses } } })

  const total = somme(communes) + somme(perso)
  const { balances, debts } = calcBalances(toutes, voyageurs, trip)
  const nom = id => voyageurs.find(v => v.id === id)?.name || '?'

  const ajouter = e => (e.type === 'common' ? onUpdate({ expenses: [...toutes, e] }) : savePerso([...perso, e]))
  const modifier = e => {
    const etait = editing.type
    const id = e.id
    if (etait === e.type) return e.type === 'common' ? onUpdate({ expenses: toutes.map(x => (x.id === id ? e : x)) }) : savePerso(perso.map(x => (x.id === id ? e : x)))
    // Passée de commune à perso, ou l'inverse
    onUpdate({
      expenses: e.type === 'common' ? [...toutes, e] : toutes.filter(x => x.id !== id),
      voyageurData: { ...vd, [activeVoyageurId]: { ...vd[activeVoyageurId], depenses: e.type === 'common' ? perso.filter(x => x.id !== id) : [...perso, e] } },
    })
  }
  const supprimer = e => {
    if (!confirm(e.settled ? 'Annuler ce remboursement ?' : 'Supprimer cette dépense ?')) return
    if (e.type === 'common') onUpdate({ expenses: toutes.filter(x => x.id !== e.id) })
    else savePerso(perso.filter(x => x.id !== e.id))
  }
  const regler = d => ajouter({ id: 'exp_settle_' + Date.now(), label: `${d.from.name} a remboursé ${d.to.name}`, amount: d.amount, category: 'autre', type: 'common', payerId: d.from.id, participants: [d.to.id], dayId: '', date: '', settled: true, createdAt: Date.now() })

  const liste = [...(filtre === 'perso' ? [] : communes), ...(filtre === 'communes' ? [] : perso)]
    .filter(e => (e.label || '').toLowerCase().includes(cherche.toLowerCase()))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  const parCat = Object.entries(CAT_LABELS).map(([id, label]) => [label, somme([...communes, ...perso].filter(e => (e.category || 'autre') === id))]).filter(r => r[1]).sort((a, b) => b[1] - a[1])
  const parJour = days.map(d => [cap(jourCourt(d.date)), somme([...communes, ...perso].filter(e => e.dayId === d.id))])
  const parPersonne = voyageurs.map(v => [v.name, somme(communes.filter(e => e.payerId === v.id))])

  return (
    <>
      <section className="q9-bleu">
        <div className="q9-in q9-duo q9-inverse">
          <div>
            <p className="q9-chiffre">{euros(total)}</p>
            {budget > 0 && <div className="q9-jauge"><i style={{ width: `${Math.min(100, total / budget * 100)}%` }} /></div>}
            <label className="q9-montant">dépensés sur
              <input key={budget} type="number" inputMode="decimal" min="0" aria-label="Budget du séjour en euros" defaultValue={budget || ''} placeholder="ton budget" onBlur={e => { const n = parseFloat(e.target.value) || 0; if (n !== budget) onUpdate({ budget: n }) }} /> €
            </label>
          </div>
          <div>
            <h2>{!budget ? 'Quel est votre budget ?' : total > budget ? 'Le budget est dépassé' : 'Le budget tient'}</h2>
            <p>{somme(perso) > 0 ? `${euros(somme(communes))} pour le groupe et ${euros(somme(perso))} pour toi seul. Tes dépenses perso ne comptent pas dans les remboursements.` : 'Note chaque dépense, pour le groupe ou pour toi seul.'}</p>
            <button className="q9-btn q9-jaune" onClick={() => setShowAdd(true)}>Ajouter une dépense</button>
          </div>
        </div>
      </section>

      <section id="remboursements">
        <div className="q9-in q9-duo q9-haut">
          <div>
            <h2>Qui doit combien</h2>
            <p>Chacun paie pour ce qu'il partage, selon les jours où il est là.</p>
            <ul className="q9-soldes">{voyageurs.map(v => <li key={v.id}><span>{v.name}</span><b>{balances[v.id] > 0.5 ? `reçoit ${euros(balances[v.id])}` : balances[v.id] < -0.5 ? `doit ${euros(-balances[v.id])}` : 'à jour'}</b></li>)}</ul>
          </div>
          <div>
            {debts.length === 0 ? <p className="q9-vide-liste">Tout le monde est quitte.</p> : (
              <ul className="q9-lignes">
                {debts.map(d => <li key={d.from.id + d.to.id}><b>{d.from.name} rembourse {d.to.name}</b><b>{euros(d.amount)}</b><button className="q9-lien" onClick={() => regler(d)}>C'est réglé</button></li>)}
              </ul>
            )}
            {rendus.length > 0 && (
              <details className="q9-rendus"><summary>Déjà remboursé ({rendus.length})</summary>
                <ul>{rendus.map(e => <li key={e.id}><span>{e.label}, {euros(e.amount)}</span><button className="q9-lien" onClick={() => supprimer(e)}>Annuler</button></li>)}</ul>
              </details>
            )}
          </div>
        </div>
      </section>

      <section className="q9-soleil">
        <div className="q9-in q9-duo q9-haut">
          <div>
            <h2>Toutes les dépenses</h2>
            <div className="q9-onglets" role="group" aria-label="Quelles dépenses">
              {[['toutes', 'Toutes'], ['communes', 'Du groupe'], ['perso', 'Les miennes']].map(([id, l]) => <button key={id} aria-pressed={filtre === id} onClick={() => setFiltre(id)}>{l}</button>)}
            </div>
            <input className="q9-champ" type="search" aria-label="Rechercher une dépense" placeholder="Rechercher" value={cherche} onChange={e => setCherche(e.target.value)} />
          </div>
          {liste.length === 0 ? <p className="q9-vide-liste">{cherche ? 'Aucune dépense ne correspond.' : 'Aucune dépense pour le moment.'}</p> : (
            <ul className="q9-lignes">
              {liste.map(e => (
                <li key={e.id}>
                  <b>{e.label}</b><b>{euros(e.amount)}</b>
                  <span>{e.type === 'common' ? `Payé par ${nom(e.payerId)}` : 'Pour toi seul'}, {CAT_LABELS[e.category] || 'Autre'}{e.date ? `, ${jourCourt(e.date)}` : ''}</span>
                  <span className="q9-outils"><button className="q9-lien" onClick={() => setEditing(e)} aria-label={`Modifier ${e.label}`}>Modifier</button><button className="q9-lien" onClick={() => supprimer(e)} aria-label={`Supprimer ${e.label}`}>Supprimer</button></span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {total > 0 && (
        <section className="q9-nuit">
          <div className="q9-in">
            <h2>Où part l'argent</h2>
            <div className="q9-trois">
              <div><h3>Par catégorie</h3><Barres rows={parCat} /></div>
              <div><h3>Par jour</h3><Barres rows={parJour} /></div>
              <div><h3>Qui a payé pour le groupe</h3><Barres rows={parPersonne} /></div>
            </div>
          </div>
        </section>
      )}

      {showAdd && <AddExpenseForm trip={trip} voyageurs={voyageurs} days={days} onAdd={ajouter} onClose={() => setShowAdd(false)} currentVoyageurId={activeVoyageurId} />}
      {editing && <AddExpenseForm trip={trip} voyageurs={voyageurs} days={days} initial={editing} onAdd={modifier} onClose={() => setEditing(null)} currentVoyageurId={activeVoyageurId} />}
    </>
  )
}
