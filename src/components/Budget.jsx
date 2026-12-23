import { Choix } from './Champs'
import { annulable, avertir, demander } from '../utils/dire'
import { useState } from 'react'
import { isThere, isPartial } from '../utils/presence'
import { monCout } from '../utils/prive'
import { sharesOf, calcBalances } from '../utils/budget'
import { OPTIONS } from '../options'
import { gensDesComptes } from '../utils/voyageurs'
import { cap, euros, jourCourt } from '../utils/texte'

const SP = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 }
const CAT_LABELS = { transport: 'Transport', repas: 'Repas', activites: 'Activités', hebergement: 'Hébergement', courses: 'Courses', autre: 'Autre' }
// Au centime près dans les listes, pour s'y retrouver avec ses factures
const centimes = n => (+n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(+n) ? 0 : 2 })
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
    parts: initial?.parts ? Object.fromEntries(Object.entries(initial.parts).map(([k, v]) => [k, String(v)])) : null,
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
  // Montants différents : le total suit ce qu'on écrit pour chacun
  const nb = v => Math.round((parseFloat(String(v ?? '').replace(',', '.')) || 0) * 100) / 100
  const sommeParts = p => Math.round(Object.values(p || {}).reduce((t, v) => t + nb(v), 0) * 100) / 100
  const partage = form.parts ? 'montants' : form.byNights ? 'nuits' : 'egal'
  const changePartage = m => setForm(f => {
    const ids = f.participants.length ? f.participants : voyageurs.map(v => v.id)
    const depart = sharesOf({ ...f, parts: null, participants: ids }, voyageurs, trip)
    return { ...f, byNights: m === 'nuits', participants: m === 'nuits' ? voyageurs.map(v => v.id) : ids, parts: m === 'montants' ? Object.fromEntries(depart.map(p => [p.id, p.amount ? String(Math.round(p.amount * 100) / 100) : ''])) : null }
  })
  const submit = () => {
    if (form.type === 'common' && form.parts) {
      const parts = Object.fromEntries(Object.entries(form.parts).map(([k, v]) => [k, nb(v)]).filter(([, v]) => v > 0))
      if (!form.label.trim() || !Object.keys(parts).length) return avertir('Il manque la description ou les montants')
      onAdd({ ...(initial || { id: 'exp_' + Date.now(), createdAt: Date.now() }), ...form, parts, participants: Object.keys(parts), byNights: false, amount: sommeParts(parts) })
      return onClose()
    }
    if (!form.label.trim() || !(parseFloat(form.amount) > 0)) return avertir('Il manque la description ou le montant')
    if (isEditing) {
      onAdd({ ...initial, ...form, parts: null, amount:parseFloat(form.amount), activityId: form.activityId || '' })
    } else {
      onAdd({ ...form, parts: null, id:'exp_'+Date.now(), amount:parseFloat(form.amount), createdAt:Date.now(), activityId: form.activityId || '' })
    }
    onClose()
  }
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth:480 }}>
        <h2 style={{ marginBottom:SP.lg }}>{isEditing ? 'Modifier la dépense' : 'Nouvelle dépense'}</h2>
        <div className="form-group"><label>Description *</label><input value={form.label} onChange={e=>set('label',e.target.value)} placeholder="ex: Déjeuner au refuge…" autoFocus /></div>
        <div className="form-row">
          <div className="form-group"><label>Montant (€) *</label><input type="number" inputMode="decimal" min="0" step="0.01" value={form.type === 'common' && form.parts ? sommeParts(form.parts) : form.amount} readOnly={form.type === 'common' && !!form.parts} onChange={e=>set('amount',e.target.value)} placeholder="0" /></div>
          <div className="form-group"><label>Catégorie</label>
            <Choix etiquette="Catégorie" value={form.category} onChange={e=>set('category',e.target.value)}>{Object.entries(CAT_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Choix>
          </div>
        </div>
        <div className="form-group"><label>Journée</label>
          <Choix etiquette="Journée" value={form.dayId} onChange={e => { const day=days.find(d=>d.id===e.target.value); set('dayId',e.target.value); set('date',day?.date||''); set('activityId',''); set('participants', present(day?.date)) }}>
            <option value="">Sans journée</option>
            {days.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
          </Choix>
        </div>
        {dayActivities.length > 0 && (
          <div className="form-group"><label>Associer à une activité</label>
            <Choix etiquette="Activité" value={form.activityId} onChange={e => set('activityId', e.target.value)}>
              <option value="">Aucune activité</option>
              {dayActivities.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
            </Choix>
          </div>
        )}
        <div className="form-group"><label>Type de dépense</label>
          <div style={{ display:'flex', gap:SP.sm }}>
            {[['common','Pour le groupe','Partagée entre voyageurs'],['perso','Pour moi','Toi seul peux la voir']].map(([val,lbl,desc])=>(
              <button type="button" key={val} className="q9-carte-choix" aria-pressed={form.type===val} onClick={()=>set('type',val)}><b>{lbl}</b><small>{desc}</small>
              </button>
            ))}
          </div>
        </div>
        {form.type==='common' && (<>
          <div className="form-group"><label>Payé par</label>
            <Choix etiquette="Payé par" value={form.payerId} onChange={e=>set('payerId',e.target.value)}>{gensDesComptes(trip, voyageurs).filter(v => !v.parti || v.id === form.payerId).map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</Choix>
          </div>
          <div className="form-group"><label>Pour qui</label>
            {!form.parts && <div className="q9-onglets petit">
              <button type="button" aria-pressed={form.participants.length===voyageurs.length} onClick={()=>set('participants', voyageurs.map(v=>v.id))}>Tous</button>
              {voyageurs.map(v=>(
                <button type="button" key={v.id} aria-pressed={form.participants.includes(v.id)} onClick={()=>toggleP(v.id)}>{v.name}</button>
              ))}
            </div>}
            {voyageurs.length > 1 && <div className="form-group"><label htmlFor="dep-partage">Comment partager ?</label>
              <Choix id="dep-partage" etiquette="Comment partager" value={partage} onChange={e => changePartage(e.target.value)}>
                <option value="egal">À parts égales</option>
                {(voyageurs.some(v => isPartial(v, trip)) || form.byNights) && <option value="nuits">Selon les nuits de chacun</option>}
                <option value="montants">Un montant par personne</option>
              </Choix></div>}
            {form.parts && <ul className="q9-parts">{voyageurs.map(v => <li key={v.id}><label htmlFor={'part-' + v.id}>{v.name}</label><input id={'part-' + v.id} inputMode="decimal" maxLength={9} placeholder="0" value={form.parts[v.id] || ''} onChange={e => { const x = e.target.value.replace(/[^\d,.]/g, ''); setForm(f => ({ ...f, parts: { ...f.parts, [v.id]: x } })) }} /><span>€</span></li>)}</ul>}
            {form.amount && !form.parts && <div style={{ fontSize: '.8rem', color:'var(--text-muted)', marginTop:SP.xs }}>{form.byNights
              ? sharesOf(form, voyageurs, trip).map(p => `${voyageurs.find(v => v.id === p.id)?.name} ${euros(p.amount)}`).join(', ')
              : `= ${euros(parseFloat(form.amount)/form.participants.length)} / personne`}</div>}
          </div>
        </>)}
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={submit}>{isEditing ? 'Enregistrer' : 'Ajouter'}</button>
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

  const cout = monCout(trip, activeVoyageurId), total = cout.total
  const { balances, debts } = calcBalances(toutes, voyageurs, trip)
  // Quelqu'un parti avec des dépenses en cours reste dans les comptes
  const gens = gensDesComptes(trip, voyageurs)
  const nom = id => gens.find(v => v.id === id)?.name || 'quelqu\'un'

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
  const supprimer = async e => {
    if (!await demander(e.settled ? 'Annuler ce remboursement ?' : 'Supprimer cette dépense ?')) return
    annulable(e.settled ? 'Remboursement annulé' : 'Dépense supprimée', () => (e.type === 'common' ? onUpdate({ expenses: toutes.filter(x => x.id !== e.id) }) : savePerso(perso.filter(x => x.id !== e.id))))
  }
  const regler = d => ajouter({ id: 'exp_settle_' + Date.now(), label: `${d.from.name} a remboursé ${d.to.name}`, amount: d.amount, category: 'autre', type: 'common', payerId: d.from.id, participants: [d.to.id], dayId: '', date: '', settled: true, createdAt: Date.now() })

  // Un petit mot tout prêt pour récupérer son argent
  const relance = async d => {
    const text = `Salut ${d.from.name} ! Pour « ${trip.name} », il reste ${centimes(d.amount)} à me rembourser. Tu peux me les envoyer quand tu as un moment ? Merci !`
    try { if (navigator.share) return await navigator.share({ text }); await navigator.clipboard.writeText(text); avertir(`Message copié. Colle-le à ${d.from.name} où tu veux.`) } catch (e) { if (e.name !== 'AbortError') avertir(text) }
  }
  const liste = [...(filtre === 'perso' ? [] : communes), ...(filtre === 'communes' ? [] : perso)]
    .filter(e => (e.label || '').toLowerCase().includes(cherche.toLowerCase()))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  // « Où part ton argent » : mes dépenses, et ma part de celles du groupe
  const miennes = [...perso, ...communes.map(e => ({ ...e, amount: sharesOf(e, voyageurs, trip).find(p => p.id === activeVoyageurId)?.amount || 0 }))]
  const parCat = Object.entries(CAT_LABELS).map(([id, label]) => [label, somme(miennes.filter(e => (e.category || 'autre') === id))]).filter(r => r[1]).sort((a, b) => b[1] - a[1])
  const parJour = days.map(d => [cap(jourCourt(d.date)), somme(miennes.filter(e => e.dayId === d.id))])
  const parPersonne = gens.map(v => [v.name, somme(communes.filter(e => e.payerId === v.id))]).filter(r => r[1])

  return (
    <>
      <section className="q9-bleu">
        <div className="q9-in q9-duo q9-inverse">
          <div>
            <p className="q9-chiffre">{euros(total)}</p>
            {budget > 0 && <div className="q9-jauge"><i style={{ width: `${Math.min(100, total / budget * 100)}%` }} /></div>}
            <label className="q9-montant">pour toi, sur
              <input key={budget} type="number" inputMode="decimal" min="0" aria-label="Ton budget en euros" defaultValue={budget || ''} placeholder="ton budget" onBlur={e => { const n = parseFloat(e.target.value) || 0; if (n !== budget) onUpdate({ monBudget: n }) }} /> €
            </label>
          </div>
          <div>
            <h2>{!budget ? 'Quel est ton budget ?' : total > budget ? 'Ton budget est dépassé' : 'Ton budget tient'}</h2>
            <p>{total > 0 ? `${euros(cout.perso)} payés pour toi seul, et ${euros(cout.part)} pour ta part des dépenses du groupe (${euros(cout.groupe)} en tout). Chacun voit son propre total.` : 'Note chaque dépense, pour toi seul ou pour le groupe. Chacun voit son propre total.'}</p>
            <button className="q9-btn q9-jaune" onClick={() => setShowAdd(true)}>Ajouter une dépense</button>
          </div>
        </div>
      </section>

      <section id="remboursements">
        <div className="q9-in q9-duo q9-haut">
          <div>
            <h2>Qui doit combien</h2>
            <p>Chacun paie pour ce qu'il partage, selon les jours où il est là.</p>
            <ul className="q9-soldes">{gens.filter(v => !v.parti || Math.abs(balances[v.id]) > 0.05).map(v => <li key={v.id}><span>{v.name}{v.parti && ' (parti)'}</span><b>{balances[v.id] > 0.05 ? `reçoit ${centimes(balances[v.id])}` : balances[v.id] < -0.05 ? `doit ${centimes(-balances[v.id])}` : 'à jour'}</b></li>)}</ul>
          </div>
          <div>
            {debts.length === 0 ? <p className="q9-vide-liste">Tout le monde est quitte.</p> : (
              <ul className="q9-lignes">
                {debts.map(d => <li key={d.from.id + d.to.id}><b>{d.from.name} rembourse {d.to.name}</b><b>{centimes(d.amount)}</b><button className="q9-lien" onClick={() => regler(d)}>C'est réglé</button>{OPTIONS.relance && d.to.id === activeVoyageurId && !d.from.parti && <button className="q9-lien" onClick={() => relance(d)}>Lui rappeler</button>}</li>)}
              </ul>
            )}
            {rendus.length > 0 && (
              <details className="q9-rendus"><summary>Déjà remboursé ({rendus.length})</summary>
                <ul>{rendus.map(e => <li key={e.id}><span>{e.label}, {centimes(e.amount)}</span><button className="q9-lien" onClick={() => supprimer(e)}>Annuler</button></li>)}</ul>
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
                  <b>{e.label}</b><b>{centimes(e.amount)}</b>
                  <span>{e.type === 'common' ? `Payé par ${nom(e.payerId)}, ta part ${centimes(Math.round((sharesOf(e, voyageurs, trip).find(p => p.id === activeVoyageurId)?.amount || 0) * 100) / 100)}` : 'Pour toi seul'}, {CAT_LABELS[e.category] || 'Autre'}{e.date ? `, ${jourCourt(e.date)}` : ''}</span>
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
            <h2>Où part ton argent</h2>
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
