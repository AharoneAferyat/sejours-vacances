import { useState, useEffect, useRef } from 'react'
import { Coche, Fenetre, Fond, Choix, Vide, Icon } from './Elements'
import { avertir, demander, annulable } from '../utils/dire'
import { isThere, isPartial, monCout, sharesOf, calcBalances, gensDesComptes } from '../utils/sejour'
import { OPTIONS } from '../options'
import { euros, prix, jourMois, cap, jourCourt, periode, getTodayStr } from '../utils/base'
import { nombreDe, enEuros, derniereDevise, enDevise, signe, prevuDe, notePar, prixPlanning, POSTES, PAR, ecritIban, bonLien, colleIban, bonIban, triPaiement, siteDe, lienAvecSomme } from '../utils/comptes'
import { deviseDuJour } from '../utils/monnaies'
import { useTaux, LigneTaux, ChoixMonnaie, MonnaiesSurPlace } from './Monnaies'
import { pluieDeTickets } from '../utils/appareil'
import { lisTicket } from '../utils/ia'
import { Visage } from './Dessins'
import { TicketSejour } from './Souvenirs'
import { lesquels } from '../utils/pourQui'
import { loadUser, saveUser, auth } from '../firebase'

// ─── Prevu ─────────────────────────────────────────────────────────────

// Combien ça va coûter, avant d'avoir payé quoi que ce soit. L'estimation est commune, le total est propre à chacun.
export function Prevu({ trip, moi, budget, onChange, onBudget }) {
  const { postes, total } = prevuDe(trip, moi), note = notePar(trip, moi), gens = trip.voyageurs || [], planning = prixPlanning(trip, moi)
  const [ouvert, setOuvert] = useState(false), fini = !!trip.endDate && trip.endDate < getTodayStr()
  if (fini && !total) return null
  const maj = (id, c) => onChange(t => ({ prevu: { ...t.prevu, [id]: { m: 0, par: POSTES.find(p => p[0] === id)[2], ...t.prevu?.[id], ...c } } }))
  const chacun = gens.map(v => [v, prevuDe(trip, v.id).total]), differe = chacun.some(([, n]) => Math.abs(n - total) >= 1), paye = Object.values(note).reduce((s, n) => s + n, 0)
  const montre = total > 0 || ouvert
  return (
    <section id="prevu"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>{total ? `Environ ${euros(total)}${differe ? ' pour toi' : gens.length > 1 ? ' par personne' : ''}` : 'Combien ça va coûter ?'}</h2>
        <p>{!total ? 'Une estimation avant de réserver : le trajet, le logement, les repas, les activités. Tout le groupe la voit.' : paye > 0 ? `C'est l'estimation du groupe. Tu en as déjà noté ${euros(paye)} dans les dépenses.` : "C'est l'estimation du groupe, pour savoir où vous allez. Rien n'est encore payé."}</p>
        {differe && <ul className="q9-soldes">{chacun.map(([v, n]) => <li key={v.id}><span>{v.id === moi ? 'Toi' : v.name}</span><b>{euros(n)}</b></li>)}</ul>}
        <div className="q9-actions">
          {!montre && <button className="q9-btn" onClick={() => setOuvert(true)}>Faire l'estimation</button>}
          {total > 0 && !fini && Math.round(total) !== Math.round(budget) && <button className="q9-btn" onClick={() => onBudget(Math.round(total))}>{budget ? `Passer mon budget à ${euros(total)}` : 'En faire mon budget'}</button>}
        </div>
      </div>
      {montre && <div className="q9-carte"><ul className="q9-prevu">{POSTES.map(([id, nom, defaut]) => {
        const p = trip.prevu?.[id], par = p?.par || defaut
        return (
          <li key={id}>
            <label htmlFor={`prevu-${id}`}>{nom}</label>
            <span className="q9-prevu-somme"><input id={`prevu-${id}`} key={p?.m || 0} type="number" inputMode="decimal" min="0" max="99999" defaultValue={p?.m || ''} placeholder="0" onBlur={e => { const m = Math.min(99999, Math.max(0, parseFloat(e.target.value) || 0)); if (m !== (p?.m || 0)) maj(id, { m }) }} /> €</span>
            <Choix etiquette={`${nom}, pour qui`} value={par} onChange={e => maj(id, { par: e.target.value })}>{PAR.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</Choix>
            {(postes[id] > 0 || note[id] > 0) && <small>{[postes[id] > 0 && `${euros(postes[id])} pour toi`, note[id] > 0 && `déjà noté ${euros(note[id])}`].filter(Boolean).join(', ')}</small>}
            {id === 'activites' && !p?.m && planning > 0 && <button className="q9-lien" onClick={() => maj(id, { m: planning, par: 'personne' })}>Reprendre les prix du planning, {euros(planning)}</button>}
          </li>
        )
      })}</ul></div>}
    </div></section>
  )
}

// ─── Rembourser ────────────────────────────────────────────────────────

const copie = async (texte, dit) => { try { await navigator.clipboard.writeText(texte); avertir(dit) } catch { avertir(texte) } }

// Comment on me rembourse. Gardé dans mon compte, jamais dans le séjour : les autres voyageurs ne peuvent pas le lire.
export function MonPaiement({ uid, trip, onClose }) {
  const [p, setP] = useState(null), [montre, setMontre] = useState(true), [erreur, setErreur] = useState(''), [occupe, setOccupe] = useState(false)
  useEffect(() => { let la = true; loadUser(uid).then(u => { if (!la) return; setMontre(u?.paiement?.sejours?.[trip.id] !== false); setP({ lien: '', iban: '', nom: '', ...u?.paiement, ...(u?.paiement?.iban && { iban: ecritIban(u.paiement.iban) }) }) }).catch(() => la && setErreur('Impossible de lire ton compte. Vérifie ta connexion.')); return () => { la = false } }, [uid])
  const change = (k, v) => { setErreur(''); setP(x => ({ ...x, [k]: v })) }
  const enregistre = async e => {
    e.preventDefault()
    if (p.lien.trim() && !bonLien(p.lien)) return setErreur("Ce lien n'est pas complet. Copie-le depuis ton appli de paiement.")
    if (colleIban(p.iban) && !bonIban(p.iban)) return setErreur("Cet IBAN n'est pas bon : il manque un chiffre, ou deux sont inversés.")
    const propre = triPaiement(p), vide = !propre.lien && !propre.iban
    setOccupe(true)
    try { await saveUser(uid, { paiement: vide ? null : { ...propre, sejours: { [trip.id]: montre } } }); avertir(vide ? 'Tes coordonnées sont effacées.' : montre ? 'C\'est enregistré. Dans ce séjour, un ami qui te doit de l\'argent pourra les voir.' : 'C\'est enregistré. Personne ne les voit dans ce séjour.'); onClose() }
    catch (err) { console.warn('Paiement :', err.code); setOccupe(false); setErreur("Ça n'a pas pu être enregistré. Réessaie.") }
  }
  return (
    <Fenetre titre="Comment te rembourser ?" onClose={onClose} fermer="Annuler">
      <p style={{ marginBottom: '1rem' }}>Remplis ce que tu veux. Rien n'est montré sans ton accord, séjour par séjour.</p>
      {p && <form onSubmit={enregistre}>
        <div className="form-group"><label htmlFor="paie-lien">Ton lien de paiement</label><input id="paie-lien" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={300} value={p.lien} onChange={e => change('lien', e.target.value)} placeholder="paypal.me/ton-nom" /><small>PayPal, Lydia, Revolut… Le lien se trouve dans l'appli.</small></div>
        <div className="form-group"><label htmlFor="paie-iban">Ou ton IBAN</label><input id="paie-iban" autoCapitalize="characters" autoComplete="off" maxLength={42} value={p.iban} onChange={e => change('iban', e.target.value)} placeholder="FR76 …" /></div>
        {colleIban(p.iban) && <div className="form-group"><label htmlFor="paie-nom">Le nom sur le compte</label><input id="paie-nom" maxLength={70} value={p.nom} onChange={e => change('nom', e.target.value)} placeholder="Prénom Nom" /></div>}
        <Coche on={montre} onChange={setMontre}>Dans ce séjour, montrer à ceux qui me doivent de l'argent</Coche>
        <p className="q9-erreur" role="alert">{erreur}</p>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={occupe}>Enregistrer</button>
      </form>}
      {!p && <p role="status">{erreur || 'Un instant…'}</p>}
    </Fenetre>
  )
}

// Combien a été payé, quand ce n'est pas tout d'un coup. Renvoie la somme, ou '' si elle ne va pas.
const partDe = (texte, max) => { const n = Math.round(nombreDe(texte) * 100) / 100; return n > 0 && n <= max ? n : '' }
function Partie({ max, value, onChange }) {
  const n = partDe(value, max)
  return <div className="form-group"><label htmlFor="paie-partie">Combien ?</label><input id="paie-partie" type="number" inputMode="decimal" min="0" max={max} step="0.01" value={value} onChange={e => onChange(e.target.value)} placeholder="50" autoFocus />
    <small role="status">{!value ? `Sur ${prix(max, 2)}.` : !n ? `Écris une somme entre 0,01 et ${prix(max, 2)}.` : n < max ? `Il restera ${prix(max - n, 2)}.` : 'Tout sera réglé.'}</small></div>
}
function ReglePartie({ dette, onRegle, onClose }) {
  const [texte, setTexte] = useState(''), n = partDe(texte, dette.amount)
  return (
    <Fenetre titre={`${dette.from.name} rembourse ${dette.to.name}`} onClose={onClose} fermer="Annuler">
      <form onSubmit={e => { e.preventDefault(); if (n) { onRegle(n); onClose() } }}>
        <Partie max={dette.amount} value={texte} onChange={setTexte} />
        <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={!n}>Noter ce paiement</button>
      </form>
    </Fenetre>
  )
}

// La personne qui doit : le site vérifie la dette, puis donne le lien ou l'IBAN
export function Payer({ trip, dette, onRegle, onClose }) {
  const [r, setR] = useState(null), [part, setPart] = useState(null), qui = dette.to.name, somme = part === null ? dette.amount : partDe(part, dette.amount) // part : null pour tout payer
  useEffect(() => {
    let la = true
    ;(async () => {
      try {
        const rep = await fetch('/.netlify/functions/paiement', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser.getIdToken()}` }, body: JSON.stringify({ sejour: trip.id, vers: dette.to.id }) })
        const d = await rep.json()
        if (la) setR(rep.ok ? { ...triPaiement(d), ok: true } : { erreur: true })
      } catch { if (la) setR({ erreur: true }) }
    })()
    return () => { la = false }
  }, [trip.id, dette.to.id])
  const rien = r?.ok && !r.lien && !r.iban
  const demande = async () => {
    const text = `Salut ${qui} ! Je te dois ${prix(dette.amount, 2)} pour « ${trip.name} ». Note ton lien de paiement ou ton IBAN sur Wagon 9, dans Budget, « Comment me rembourser », et je te rembourse.`
    try { if (navigator.share) return await navigator.share({ text }) } catch (e) { if (e.name === 'AbortError') return }
    copie(text, `Message copié. Colle-le à ${qui} où tu veux.`)
  }
  return (
    <Fenetre titre={`Rembourser ${qui}`} onClose={onClose}>
      <p className="q9-a-payer">{prix(somme || dette.amount, 2)}</p>
      {part !== null && <Partie max={dette.amount} value={part} onChange={setPart} />}
      <button className="q9-lien" onClick={() => setPart(part === null ? '' : null)}>{part === null ? 'Payer seulement une partie' : 'Tout payer'}</button>
      {!r && <p role="status">Je cherche ses coordonnées…</p>}
      {r?.erreur && <p role="alert">Je n'arrive pas à lire ses coordonnées pour l'instant. Demande-lui directement, puis touche « C'est réglé ».</p>}
      {rien && <><p>{qui} n'a pas encore noté comment se faire rembourser.</p><button className="q9-btn" onClick={demande}>Lui demander</button></>}
      {r?.lien && somme && <><a className="q9-btn q9-jaune q9-payer" href={lienAvecSomme(r.lien, somme)} target="_blank" rel="noreferrer">Payer sur {siteDe(r.lien)}</a><small className="q9-payer-lien">{lienAvecSomme(r.lien, somme)}</small></>}
      {r?.iban && <div className="q9-iban"><b>Par virement</b><p>{ecritIban(r.iban)}</p>{r.nom && <p>{r.nom}</p>}
        <div className="q9-actions"><button className="q9-btn" onClick={() => copie(r.iban, 'IBAN copié')}>Copier l'IBAN</button><button className="q9-btn" disabled={!somme} onClick={() => copie(somme.toFixed(2).replace('.', ','), 'Somme copiée')}>Copier la somme</button></div></div>}
      {(r?.lien || r?.iban) && <p className="q9-note">Vérifie le nom avant d'envoyer. Wagon 9 ne touche jamais à l'argent.</p>}
      {r && <div className="form-group" style={{ marginTop: '1rem' }}><button className="q9-btn" style={{ width: '100%' }} disabled={!somme} onClick={() => { onRegle(somme); onClose() }}>C'est payé</button></div>}
    </Fenetre>
  )
}

// ─── Budget ────────────────────────────────────────────────────────────

const SP = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 }
const CAT_LABELS = { transport: 'Transport', repas: 'Repas', activites: 'Activités', hebergement: 'Hébergement', courses: 'Courses', autre: 'Autre' }
// Au centime près dans les listes, pour s'y retrouver avec ses factures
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
  const [devise, setDevise] = useState(initial ? initial.devise || 'EUR' : OPTIONS.monnaies ? deviseDuJour(trip, depart) || derniereDevise(notees) : 'EUR')
  // Tant que la personne n'a rien choisi, la monnaie suit l'étape du jour
  const monnaieChoisie = useRef(!!initial)
  useEffect(() => {
    if (monnaieChoisie.current || !OPTIONS.monnaies) return
    const d = deviseDuJour(trip, { id: form.dayId, date: form.date })
    if (d) setDevise(d)
  }, [form.dayId, form.date])
  const t = useTaux(devise, form.date, initial?.taux), { vaut, autre } = t

  // La photo du ticket remplit le formulaire, puis la personne vérifie
  const [lecture, setLecture] = useState(null) // 'cours', { ok, note } ou { erreur }
  const photographie = async file => {
    if (!file) return
    setLecture('cours')
    try {
      const lu = await lisTicket(file, { debut: days[0]?.date, fin: days.at(-1)?.date }), mien = touches.current
      const d = lu.devise || devise, jour = days.find(x => x.date === lu.date)
      if (d !== 'EUR' && !OPTIONS.monnaies) throw new Error(`Ce ticket est de ${enDevise(lu.montant, d)}. Écris le montant en euros.`)
      monnaieChoisie.current = true; setDevise(d)
      // Les personnes citées sur le ticket : proposées si elles sont toutes reconnues, sinon seulement signalées
      const qui = lesquels({ ...lu, pour: 'common' }, voyageurs, currentVoyageurId), inconnus = qui.noms.filter(n => !n.vid), relies = !inconnus.length && qui.gens.length > 0 && !mien.has('participants')
      const personnes = inconnus.length ? `Au nom de ${inconnus.map(n => n.nom).join(', ')} : vérifie « Pour qui ».` : relies ? `Pour ${qui.gens.map(g => voyageurs.find(v => v.id === g).name).join(', ')}, d'après le ticket.` : qui.personnes ? `Pour ${qui.personnes} personnes d'après le ticket : vérifie « Pour qui ».` : ''
      setForm(f => ({
        ...f, amount: lu.montant, parts: null, byNights: false, label: mien.has('label') && f.label.trim() ? f.label : lu.titre, category: mien.has('category') ? f.category : lu.categorie,
        ...(jour && !mien.has('dayId') && { dayId: jour.id, date: jour.date, activityId: '', ...(!mien.has('participants') && { participants: present(jour.date) }) }),
        ...(relies && { type: 'common', participants: qui.gens, parts: qui.parts && Object.fromEntries(Object.entries(qui.parts).map(([k, v]) => [k, String(v)])) }), ...(!mien.has('payerId') && lu.payeur && { payerId: qui.payeur }),
      }))
      const double = notees.some(e => !e.settled && (e.devise || 'EUR') === d && Math.abs((e.devise ? e.montantDevise : e.amount) - lu.montant) < 0.01 && (!lu.date || !e.date || e.date === lu.date))
      setLecture({ ok: true, personnes, note: double ? 'Une dépense du même montant est déjà notée : vérifie que ce n\'est pas le même ticket.' : lu.date && !jour ? `Le ticket est du ${jourMois(lu.date)}, en dehors du séjour. Choisis la journée.` : '' })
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
    if (autre && t.etat === 'cherche') return avertir('Je cherche encore le taux, une seconde.')
    if (autre && !(vaut > 0)) { t.setOuvert(true); return avertir(`Il manque le taux : combien vaut 1 € en ${signe(devise)} ?`) }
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
    <Fond onClose={onClose}>
      <div className="modal" style={{ maxWidth:480 }}>
        <h2 style={{ marginBottom:SP.lg }}>{isEditing ? 'Modifier la dépense' : 'Nouvelle dépense'}</h2>
        {!isEditing && OPTIONS.ticket && (
          <div className="form-group">
            <label className="q9-fichiers q9-photo-ticket" aria-busy={lecture === 'cours'}>
              <span><Icon name="ai" />{lecture === 'cours' ? 'Je lis le ticket…' : lecture?.ok ? 'Prendre un autre ticket' : 'Prendre le ticket en photo'}</span>
              <input name="q9-file" type="file" accept="image/*,application/pdf" disabled={lecture === 'cours'} onChange={e => { photographie(e.target.files[0]); e.target.value = '' }} />
            </label>
            <p className="q9-note-ticket" role="status">{lecture?.ok ? <><b>C'est rempli. Vérifie avant d'ajouter.</b> {lecture.note} {lecture.personnes}</> : lecture?.erreur || (lecture !== 'cours' && 'L\'IA remplit la dépense, tu vérifies. La photo n\'est pas gardée.')}</p>
          </div>
        )}
        <div className="form-group"><label>Description *</label><input name="q9-label" value={form.label} onChange={e=>set('label',e.target.value)} placeholder="ex: Déjeuner au refuge…" autoFocus={isEditing || !OPTIONS.ticket} /></div>
        <div className={OPTIONS.monnaies ? 'q9-somme' : ''}>
          <div className="form-group"><label htmlFor="dep-montant">Montant ({signe(devise)}) *</label><input id="dep-montant" type="number" inputMode="decimal" min="0" step="0.01" value={form.type === 'common' && form.parts ? sommeParts(form.parts) : form.amount} readOnly={form.type === 'common' && !!form.parts} onChange={e=>set('amount',e.target.value)} placeholder="0" /></div>
          {OPTIONS.monnaies && <div className="form-group"><label htmlFor="dep-devise">Monnaie</label>
            <ChoixMonnaie id="dep-devise" value={devise} onChange={d => { monnaieChoisie.current = true; setDevise(d); t.setOuvert(false) }} />
          </div>}
        </div>
        <LigneTaux t={t} total={total} />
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
              : `= ${prix(Math.round(enE / form.participants.length * 100) / 100)} / personne`}</div>}
          </div>
        </>)}
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={submit}>{isEditing ? 'Enregistrer' : 'Ajouter'}</button>
        </div>
      </div>
    </Fond>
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

export function Budget({ uid, trip, voyageurs, activeVoyageurId, onUpdate, onProgramme, ouvre, onOuvert }) {
  const [showAdd, setShowAdd] = useState(!!ouvre)
  useEffect(() => { if (ouvre) { setShowAdd(true); onOuvert?.() } }, [ouvre])
  const [editing, setEditing] = useState(null) // dépense en cours de modification
  const [paie, setPaie] = useState(null) // la dette à rembourser, ou 'moi' pour mes coordonnées
  const [partie, setPartie] = useState(null) // la dette payée en plusieurs fois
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
  const verse = d => somme(rendus.filter(e => e.payerId === d.from.id && e.participants?.length === 1 && e.participants[0] === d.to.id))
  const regler = (d, n = d.amount) => ajouter({ id: 'exp_settle_' + Date.now(), label: `${d.from.name} a remboursé ${d.to.name}`, amount: n, category: 'autre', type: 'common', payerId: d.from.id, participants: [d.to.id], dayId: '', date: '', settled: true, createdAt: Date.now() })

  // Un petit mot tout prêt pour récupérer son argent
  const relance = async d => {
    const text = `Salut ${d.from.name} ! Pour « ${trip.name} », il reste ${prix(d.amount)} à me rembourser. Tu peux me les envoyer quand tu as un moment ? Merci !`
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
              <input name="q9-ton-budget-euros" key={budget} type="number" inputMode="decimal" min="0" aria-label="Ton budget en euros" defaultValue={budget || ''} placeholder="ton budget" onBlur={e => { const n = parseFloat(e.target.value) || 0; if (n !== budget) onUpdate({ monBudget: n }) }} /> €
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

      {OPTIONS.monnaies && <MonnaiesSurPlace trip={trip} onChange={onProgramme} />}

      <section id="remboursements" className={OPTIONS.prevu ? 'q9-bleu' : undefined}>
        <div className="q9-in q9-duo q9-haut">
          <div>
            <h2>Qui doit combien</h2>
            <p>Chacun paie pour ce qu'il partage, selon les jours où il est là.</p>
            <ul className="q9-soldes">{gens.filter(v => !v.parti || Math.abs(balances[v.id]) > 0.05).map(v => <li key={v.id}><span>{OPTIONS.avatars && <Visage v={v} taille={34} />}{v.name}{v.parti && ' (parti)'}</span><b>{balances[v.id] > 0.05 ? `reçoit ${prix(balances[v.id])}` : balances[v.id] < -0.05 ? `doit ${prix(-balances[v.id])}` : 'à jour'}</b></li>)}</ul>
            <div className="q9-actions">
            {OPTIONS.rembourser && uid && voyageurs.length > 1 && <button className="q9-lien" onClick={() => setPaie('moi')}>Comment me rembourser</button>}
            {OPTIONS.ticketSejour && communes.length > 0 && <button className="q9-btn" onClick={() => setTicket(true)}>Imprimer le ticket du séjour</button>}
            </div>
          </div>
          <div>
            {debts.length === 0 ? <p className="q9-vide-liste">Tout le monde est quitte.</p> : (
              <ul className="q9-lignes">
                {debts.map(d => <li key={d.from.id + d.to.id}><b>{d.from.name} rembourse {d.to.name}</b><b>{prix(d.amount)}</b>{verse(d) > 0 && <span>Déjà versé : {prix(verse(d))}</span>}<span className="q9-outils">{OPTIONS.rembourser && uid && d.from.id === activeVoyageurId && d.to.uid && <button className="q9-btn q9-jaune" onClick={() => setPaie(d)}>Rembourser</button>}<button className="q9-lien" onClick={() => regler(d)}>C'est réglé</button><button className="q9-lien" onClick={() => setPartie(d)}>Payé en partie</button>{OPTIONS.relance && d.to.id === activeVoyageurId && !d.from.parti && <button className="q9-lien" onClick={() => relance(d)}>Lui rappeler</button>}</span></li>)}
              </ul>
            )}
            {rendus.length > 0 && (
              <details className="q9-rendus"><summary>Déjà remboursé ({rendus.length})</summary>
                <ul>{rendus.map(e => <li key={e.id}><span>{e.label}, {prix(e.amount)}</span><button className="q9-lien" onClick={() => supprimer(e)}>Annuler</button></li>)}</ul>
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
            <input name="q9-rechercher-une-depense" className="q9-champ" type="search" aria-label="Rechercher une dépense" placeholder="Rechercher" value={cherche} onChange={e => setCherche(e.target.value)} />
          </div>
          {!communes.length && !perso.length ? <Vide dessin="ticket" titre="Personne n'a rien payé" bouton="Ajouter une dépense" onClick={() => setShowAdd(true)}>C'est le moment d'offrir un café au groupe.</Vide> : liste.length === 0 ? <p className="q9-vide-liste">{cherche ? 'Aucune dépense ne correspond.' : 'Aucune dépense pour le moment.'}</p> : (
            <ul className="q9-lignes">
              {liste.map(e => (
                <li key={e.id} data-ligne={e.id}>
                  <b>{e.label}</b><b>{prix(e.amount)}</b>
                  <span>{e.type === 'common' ? `Payé par ${nom(e.payerId)}, ta part ${prix(Math.round((sharesOf(e, voyageurs, trip).find(p => p.id === activeVoyageurId)?.amount || 0) * 100) / 100)}` : 'Pour toi seul'}, {CAT_LABELS[e.category] || 'Autre'}{e.devise && e.montantDevise ? `, ${enDevise(e.montantDevise, e.devise)} payés` : ''}{e.date ? `, ${jourCourt(e.date)}` : ''}</span>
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
      {paie === 'moi' && <MonPaiement uid={uid} trip={trip} onClose={() => setPaie(null)} />}
      {paie?.to && <Payer trip={trip} dette={paie} onRegle={n => regler(paie, n)} onClose={() => setPaie(null)} />}
      {partie && <ReglePartie dette={partie} onRegle={n => regler(partie, n)} onClose={() => setPartie(null)} />}
      {showAdd && <AddExpenseForm trip={trip} voyageurs={voyageurs} days={days} notees={[...toutes, ...perso]} onAdd={ajouter} onClose={() => setShowAdd(false)} currentVoyageurId={activeVoyageurId} />}
      {editing && <AddExpenseForm trip={trip} voyageurs={voyageurs} days={days} initial={editing} onAdd={modifier} onClose={() => setEditing(null)} currentVoyageurId={activeVoyageurId} />}
    </>
  )
}

// ─── GlobalBudget ──────────────────────────────────────────────────────

export function GlobalBudget({ trips, uid, onOpen }) {
  const lignes = trips.map(trip => ({
    trip,
    total: monCout(trip, trip.voyageurs?.find(v => v.uid && v.uid === uid)?.id).total,
    budget: +(trip.monBudget ?? trip.budget) || 0,
  })).sort((a, b) => (b.trip.startDate || '').localeCompare(a.trip.startDate || ''))
  const somme = k => lignes.reduce((s, l) => s + l[k], 0), prevu = somme('budget')

  if (!lignes.length) return <p className="q9-vide-liste">Pas encore de séjour. Tes dépenses de chaque séjour s'additionneront ici.</p>
  return <>
    <dl className="q9-chiffres">
      <div><dd>{euros(somme('total'))}</dd><dt>Ce que tu dépenses</dt></div>
      <div><dd>{prevu > 0 ? euros(prevu) : 'Aucun'}</dd><dt>Ton budget prévu</dt></div>
    </dl>
    <ul className="q9-budgets">
      {lignes.map(({ trip, total, budget }) => (
        <li key={trip.id}>
          <button onClick={() => onOpen(trip.id)} aria-label={`${trip.name} : voir le budget`}>
            <span><b>{trip.name}</b>{trip.startDate && <small>{periode(trip.startDate, trip.endDate)}</small>}</span>
            <strong>{euros(total)}</strong>
            {budget > 0 && <>
              <span className="q9-jauge"><i style={{ width: Math.min(100, (total / budget) * 100) + '%' }} /></span>
              <small className="reste">{total > budget ? `${euros(total - budget)} de plus que prévu` : `Il te reste ${euros(budget - total)} sur ${euros(budget)}`}</small>
            </>}
          </button>
        </li>
      ))}
    </ul>
  </>
}
