import { Choix } from './Champs'
import { annulable, avertir, demander } from '../utils/dire'
import { useEffect, useRef, useState } from 'react'
import { isThere, isPartial } from '../utils/presence'
import { monCout } from '../utils/prive'
import { sharesOf, calcBalances } from '../utils/budget'
import { OPTIONS } from '../options'
import { gensDesComptes } from '../utils/voyageurs'
import { cap, euros, jourCourt, jourMois } from '../utils/texte'
import { derniereDevise, DEVISES, connue, ecritTaux, enDevise, enEuros, nombreDe, nomDevise, signe, tauxDuJour } from '../utils/devises'
import { pluieDeTickets } from '../utils/fete'
import { lisTicket } from '../utils/ticket'
import { Visage } from '../idees/Avatar'
import TicketSejour from '../idees/TicketSejour'
import Vide from '../idees/Vides'
import Prevu from '../idees/Prevu'
import { MonPaiement, Payer } from '../idees/Rembourser'
import Icon from './Icon'
import { getTodayStr } from '../utils'

const SP = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 }
const CAT_LABELS = { transport: 'Transport', repas: 'Repas', activites: 'Activités', hebergement: 'Hébergement', courses: 'Courses', autre: 'Autre' }
// Au centime près dans les listes, pour s'y retrouver avec ses factures
const centimes = n => (+n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(+n) ? 0 : 2 })
const montant = e => parseFloat(e.amount) || 0
const nb = v => Math.round(nombreDe(v) * 100) / 100
const somme = list => list.reduce((t, e) => t + montant(e), 0)

/* ─── ADD EXPENSE MODAL ────────────────────────────────────────── */
function AddExpenseForm({ trip, voyageurs, days, onAdd, onClose, currentVoyageurId, initial, notees = [] }) {
  const present = date => voyageurs.filter(v => isThere(v, date, trip)).map(v => v.id)
  // Pendant le séjour, une nouvelle dépense est pour aujourd'hui
  const depart = days.find(d => d.date === getTodayStr()) || days[0]
  const [form, setForm] = useState({
    label: initial?.label || '', amount: (initial?.devise && initial.montantDevise) || initial?.amount || '', category: initial?.category || 'repas', type: initial?.type || 'common',
    payerId: initial?.payerId || currentVoyageurId || voyageurs[0]?.id || '',
    participants: initial?.participants?.length ? initial.participants : present(initial ? initial.date : depart?.date),
    byNights: initial?.byNights || false,
    parts: initial?.parts ? Object.fromEntries(Object.entries(initial.parts).map(([k, v]) => [k, String(!initial.devise ? v : enEuros(initial.partsDevise?.[k], initial.taux) === v ? initial.partsDevise[k] : nb(v * initial.taux))])) : null,
    dayId: initial ? initial.dayId || '' : depart?.id || '', date: initial ? initial.date || '' : depart?.date || '',
    activityId: initial?.activityId || ''
  })
  const isEditing = !!initial
  const touches = useRef(new Set()) // ce que la personne a rempli elle-même : le ticket ne l'écrase pas
  const set = (k,v) => { touches.current.add(k); setForm(f => ({ ...f, [k]: v })) }

  // Dans une autre monnaie, on écrit la somme payée et le site la convertit. Tout est enregistré en euros.
  const [devise, setDevise] = useState(initial ? initial.devise || 'EUR' : OPTIONS.monnaies ? derniereDevise(notees) : 'EUR')
  const [taux, setTaux] = useState(initial?.taux ? ecritTaux(initial.taux) : '')
  const [duTaux, setDuTaux] = useState(null) // { date, ancien }, 'cherche', 'absent', 'main'
  const [ouvreTaux, setOuvreTaux] = useState(false)
  const pose = useRef(initial?.devise ? `${initial.devise} ${initial.date}` : '')
  useEffect(() => {
    const cle = `${devise} ${form.date}`
    if (devise === 'EUR' || pose.current === cle || pose.current === `${devise} main`) return
    pose.current = cle
    let la = true
    setDuTaux('cherche'); setTaux('')
    tauxDuJour(devise, form.date).then(t => { if (la) { setTaux(t ? ecritTaux(t.taux) : ''); setDuTaux(t || 'absent') } })
    return () => { la = false }
  }, [devise, form.date])
  const ecrisTaux = v => { pose.current = `${devise} main`; setDuTaux('main'); setTaux(v.replace(/[^\d,.]/g, '')) }
  const vaut = nombreDe(taux), autre = devise !== 'EUR'

  // La photo du ticket remplit le formulaire, puis la personne vérifie
  const [lecture, setLecture] = useState(null) // 'cours', { ok, note } ou { erreur }
  const photographie = async file => {
    if (!file) return
    setLecture('cours')
    try {
      const t = await lisTicket(file, { debut: days[0]?.date, fin: days.at(-1)?.date }), mien = touches.current
      const d = t.devise || devise, jour = days.find(x => x.date === t.date)
      if (d !== 'EUR' && !OPTIONS.monnaies) throw new Error(`Ce ticket est de ${enDevise(t.montant, d)}. Écris le montant en euros.`)
      setDevise(d)
      setForm(f => ({
        ...f, amount: t.montant, parts: null, byNights: false, label: mien.has('label') && f.label.trim() ? f.label : t.titre, category: mien.has('category') ? f.category : t.categorie,
        ...(jour && !mien.has('dayId') && { dayId: jour.id, date: jour.date, activityId: '', ...(!mien.has('participants') && { participants: present(jour.date) }) }),
      }))
      const double = notees.some(e => !e.settled && (e.devise || 'EUR') === d && Math.abs((e.devise ? e.montantDevise : e.amount) - t.montant) < 0.01 && (!t.date || !e.date || e.date === t.date))
      setLecture({ ok: true, note: double ? 'Une dépense du même montant est déjà notée : vérifie que ce n\'est pas le même ticket.' : t.date && !jour ? `Le ticket est du ${jourMois(t.date)}, en dehors du séjour. Choisis la journée.` : '' })
    } catch (e) { setLecture({ erreur: e.message }) }
  }
  const selectedDay = days.find(d => d.id === form.dayId)
  const dayActivities = selectedDay?.activities?.filter(a => !a.skipped) || []
  const toggleP = (vid) => {
    const p = form.participants.includes(vid) ? form.participants.filter(x=>x!==vid) : [...form.participants, vid]
    if (p.length > 0) set('participants', p)
  }
  // Montants différents : le total suit ce qu'on écrit pour chacun
  const sommeParts = p => Math.round(Object.values(p || {}).reduce((t, v) => t + nb(v), 0) * 100) / 100
  const partage = form.parts ? 'montants' : form.byNights ? 'nuits' : 'egal'
  const changePartage = m => setForm(f => {
    const ids = f.participants.length ? f.participants : voyageurs.map(v => v.id)
    const depart = sharesOf({ ...f, parts: null, participants: ids }, voyageurs, trip)
    return { ...f, byNights: m === 'nuits', participants: m === 'nuits' ? voyageurs.map(v => v.id) : ids, parts: m === 'montants' ? Object.fromEntries(depart.map(p => [p.id, p.amount ? String(Math.round(p.amount * 100) / 100) : ''])) : null }
  })
  const submit = () => {
    const parNom = form.type === 'common' && form.parts
    const parts = parNom ? Object.fromEntries(Object.entries(form.parts).map(([k, v]) => [k, nb(v)]).filter(([, v]) => v > 0)) : null
    const paye = parNom ? sommeParts(parts) : nombreDe(form.amount)
    if (!form.label.trim() || !(paye > 0)) return avertir(parNom ? 'Il manque la description ou les montants' : 'Il manque la description ou le montant')
    if (autre && duTaux === 'cherche') return avertir('Je cherche encore le taux, une seconde.')
    if (autre && !(vaut > 0)) { setOuvreTaux(true); return avertir(`Il manque le taux : combien vaut 1 € en ${signe(devise)} ?`) }
    const enE = parts && (autre ? Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, enEuros(v, vaut)])) : parts)
    const amount = parts ? sommeParts(enE) : autre ? enEuros(paye, vaut) : paye
    if (!(amount > 0)) return avertir('Cette somme fait moins d\'un centime')
    const { devise: _d, montantDevise: _m, partsDevise: _p, taux: _t, ...avant } = initial || { id: 'exp_' + Date.now(), createdAt: Date.now() }
    onAdd({
      ...avant, ...form, amount, parts: enE, activityId: form.activityId || '', ...(parts && { participants: Object.keys(parts), byNights: false }),
      ...(autre && { devise, montantDevise: paye, taux: vaut, ...(parts && { partsDevise: parts }) }),
    })
    onClose()
  }
  // Ce que ça fait en euros, pour l'aperçu
  const total = form.type === 'common' && form.parts ? sommeParts(form.parts) : nombreDe(form.amount), enE = autre ? enEuros(total, vaut) : total
  return (
    <div className="modal-overlay" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth:480 }}>
        <h2 style={{ marginBottom:SP.lg }}>{isEditing ? 'Modifier la dépense' : 'Nouvelle dépense'}</h2>
        {!isEditing && OPTIONS.ticket && (
          <div className="form-group">
            <label className="q9-fichiers q9-photo-ticket" aria-busy={lecture === 'cours'}>
              <span><Icon name="ai" />{lecture === 'cours' ? 'Je lis le ticket…' : lecture?.ok ? 'Prendre un autre ticket' : 'Prendre le ticket en photo'}</span>
              <input type="file" accept="image/*,application/pdf" disabled={lecture === 'cours'} onChange={e => { photographie(e.target.files[0]); e.target.value = '' }} />
            </label>
            <p className="q9-note-ticket" role="status">{lecture?.ok ? <><b>C'est rempli. Vérifie avant d'ajouter.</b> {lecture.note}</> : lecture?.erreur || (lecture !== 'cours' && 'L\'IA remplit la dépense, tu vérifies. La photo n\'est pas gardée.')}</p>
          </div>
        )}
        <div className="form-group"><label>Description *</label><input value={form.label} onChange={e=>set('label',e.target.value)} placeholder="ex: Déjeuner au refuge…" autoFocus={isEditing || !OPTIONS.ticket} /></div>
        <div className={OPTIONS.monnaies ? 'q9-somme' : ''}>
          <div className="form-group"><label htmlFor="dep-montant">Montant ({signe(devise)}) *</label><input id="dep-montant" type="number" inputMode="decimal" min="0" step="0.01" value={form.type === 'common' && form.parts ? sommeParts(form.parts) : form.amount} readOnly={form.type === 'common' && !!form.parts} onChange={e=>set('amount',e.target.value)} placeholder="0" /></div>
          {OPTIONS.monnaies && <div className="form-group"><label htmlFor="dep-devise">Monnaie</label>
            <Choix id="dep-devise" etiquette="Monnaie" value={devise} onChange={e => { setDevise(e.target.value); setOuvreTaux(false) }}>{(connue(devise) ? DEVISES : [[devise, devise, devise], ...DEVISES]).map(([k, n]) => <option key={k} value={k}>{`${n} (${signe(k)})`}</option>)}</Choix>
          </div>}
        </div>
        {autre && (
          <div className="q9-taux" role="status">
            {duTaux === 'cherche' ? <p>Je cherche le taux du jour…</p> : vaut > 0 ? <p><b>{total > 0 ? `= ${centimes(enE)}` : 'Converti en euros'}</b> 1 € = {taux} {signe(devise)}{duTaux?.date ? `, ${duTaux.ancien ? 'dernier taux connu, du' : 'taux du'} ${jourMois(duTaux.date)}` : ''}</p>
              : <p>{duTaux === 'main' ? 'Écris ce que vaut 1 €.' : 'Je ne trouve pas le taux. Écris-le, ou choisis « Euro » et note la somme vue sur ton compte.'}</p>}
            {ouvreTaux || (!(vaut > 0) && duTaux !== 'cherche') ? <label>1 € = <input inputMode="decimal" maxLength={12} aria-label={`Ce que vaut 1 € en ${nomDevise(devise)}`} value={taux} onChange={e => { setOuvreTaux(true); ecrisTaux(e.target.value) }} /> {signe(devise)}</label>
              : vaut > 0 && <button type="button" className="q9-lien" onClick={() => setOuvreTaux(true)}>Changer le taux</button>}
          </div>
        )}
        <div className="form-row">
          <div className="form-group"><label>Catégorie</label>
            <Choix etiquette="Catégorie" value={form.category} onChange={e=>set('category',e.target.value)}>{Object.entries(CAT_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Choix>
          </div>
        <div className="form-group"><label>Journée</label>
          <Choix etiquette="Journée" value={form.dayId} onChange={e => { const day=days.find(d=>d.id===e.target.value); set('dayId',e.target.value); set('date',day?.date||''); set('activityId',''); set('participants', present(day?.date)) }}>
            <option value="">Sans journée</option>
            {days.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
          </Choix>
        </div>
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
            {form.parts && <ul className="q9-parts">{voyageurs.map(v => <li key={v.id}><label htmlFor={'part-' + v.id}>{v.name}</label><input id={'part-' + v.id} inputMode="decimal" maxLength={9} placeholder="0" value={form.parts[v.id] || ''} onChange={e => { const x = e.target.value.replace(/[^\d,.]/g, ''); setForm(f => ({ ...f, parts: { ...f.parts, [v.id]: x } })) }} /><span>{signe(devise)}</span></li>)}</ul>}
            {enE > 0 && !form.parts && <div style={{ fontSize: '.8rem', color:'var(--text-muted)', marginTop:SP.xs }}>{form.byNights
              ? sharesOf({ ...form, amount: enE }, voyageurs, trip).map(p => `${voyageurs.find(v => v.id === p.id)?.name} ${euros(p.amount)}`).join(', ')
              : `= ${centimes(Math.round(enE / form.participants.length * 100) / 100)} / personne`}</div>}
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

export default function Budget({ uid, trip, voyageurs, activeVoyageurId, onUpdate, ouvre, onOuvert }) {
  const [showAdd, setShowAdd] = useState(!!ouvre)
  useEffect(() => { if (ouvre) { setShowAdd(true); onOuvert?.() } }, [ouvre])
  const [editing, setEditing] = useState(null) // dépense en cours de modification
  const [paie, setPaie] = useState(null) // la dette à rembourser, ou 'moi' pour mes coordonnées
  const [ticket, setTicket] = useState(false)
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
  // Le dernier remboursement est noté, par moi ou par un ami depuis ma dernière visite : ça se fête
  const du = debts.length > 0, quitte = !du && rendus.length > 0 && communes.length > 0
  useEffect(() => {
    const cle = `q9_comptes_${trip.id}`
    try {
      if (du) localStorage.setItem(cle, '1')
      else if (localStorage.getItem(cle)) { localStorage.removeItem(cle); if (quitte && OPTIONS.fete) { pluieDeTickets(); avertir('Tous les comptes sont réglés. Bien joué !') } }
    } catch {}
  }, [trip.id, du, quitte])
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
  // La date fait foi : le jour a pu être recréé en changeant les dates du séjour
  const jourDe = e => days.find(d => (e.date ? d.date === e.date : d.id === e.dayId))?.id
  const parJour = days.map(d => [cap(jourCourt(d.date)), somme(miennes.filter(e => jourDe(e) === d.id))]).filter(r => r[1])
  const sansJour = somme(miennes.filter(e => !jourDe(e)))
  if (sansJour) parJour.push(['Hors du séjour ou sans date', sansJour])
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

      {OPTIONS.prevu && <Prevu key={trip.id} trip={trip} moi={activeVoyageurId} budget={budget} onChange={onUpdate} onBudget={n => onUpdate({ monBudget: n })} />}

      <section id="remboursements" className={OPTIONS.prevu ? 'q9-bleu' : undefined}>
        <div className="q9-in q9-duo q9-haut">
          <div>
            <h2>Qui doit combien</h2>
            <p>Chacun paie pour ce qu'il partage, selon les jours où il est là.</p>
            <ul className="q9-soldes">{gens.filter(v => !v.parti || Math.abs(balances[v.id]) > 0.05).map(v => <li key={v.id}><span>{OPTIONS.avatars && <Visage v={v} taille={34} />}{v.name}{v.parti && ' (parti)'}</span><b>{balances[v.id] > 0.05 ? `reçoit ${centimes(balances[v.id])}` : balances[v.id] < -0.05 ? `doit ${centimes(-balances[v.id])}` : 'à jour'}</b></li>)}</ul>
            {OPTIONS.rembourser && uid && voyageurs.length > 1 && <button className="q9-lien" onClick={() => setPaie('moi')}>Comment me rembourser</button>}
            {OPTIONS.ticketSejour && communes.length > 0 && <button className="q9-btn" onClick={() => setTicket(true)}>Imprimer le ticket du séjour</button>}
          </div>
          <div>
            {debts.length === 0 ? <p className="q9-vide-liste">Tout le monde est quitte.</p> : (
              <ul className="q9-lignes">
                {debts.map(d => <li key={d.from.id + d.to.id}><b>{d.from.name} rembourse {d.to.name}</b><b>{centimes(d.amount)}</b>{OPTIONS.rembourser && uid && d.from.id === activeVoyageurId && d.to.uid && <button className="q9-btn q9-jaune" onClick={() => setPaie(d)}>Rembourser</button>}<button className="q9-lien" onClick={() => regler(d)}>C'est réglé</button>{OPTIONS.relance && d.to.id === activeVoyageurId && !d.from.parti && <button className="q9-lien" onClick={() => relance(d)}>Lui rappeler</button>}</li>)}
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
          {!communes.length && !perso.length ? <Vide dessin="ticket" titre="Personne n'a rien payé" bouton="Ajouter une dépense" onClick={() => setShowAdd(true)}>C'est le moment d'offrir un café au groupe.</Vide> : liste.length === 0 ? <p className="q9-vide-liste">{cherche ? 'Aucune dépense ne correspond.' : 'Aucune dépense pour le moment.'}</p> : (
            <ul className="q9-lignes">
              {liste.map(e => (
                <li key={e.id} data-ligne={e.id}>
                  <b>{e.label}</b><b>{centimes(e.amount)}</b>
                  <span>{e.type === 'common' ? `Payé par ${nom(e.payerId)}, ta part ${centimes(Math.round((sharesOf(e, voyageurs, trip).find(p => p.id === activeVoyageurId)?.amount || 0) * 100) / 100)}` : 'Pour toi seul'}, {CAT_LABELS[e.category] || 'Autre'}{e.devise && e.montantDevise ? `, ${enDevise(e.montantDevise, e.devise)} payés` : ''}{e.date ? `, ${jourCourt(e.date)}` : ''}</span>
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

      {ticket && <TicketSejour trip={trip} onClose={() => setTicket(false)} />}
      {paie === 'moi' && <MonPaiement uid={uid} onClose={() => setPaie(null)} />}
      {paie?.to && <Payer trip={trip} dette={paie} onRegle={() => regler(paie)} onClose={() => setPaie(null)} />}
      {showAdd && <AddExpenseForm trip={trip} voyageurs={voyageurs} days={days} notees={[...toutes, ...perso]} onAdd={ajouter} onClose={() => setShowAdd(false)} currentVoyageurId={activeVoyageurId} />}
      {editing && <AddExpenseForm trip={trip} voyageurs={voyageurs} days={days} initial={editing} onAdd={modifier} onClose={() => setEditing(null)} currentVoyageurId={activeVoyageurId} />}
    </>
  )
}
