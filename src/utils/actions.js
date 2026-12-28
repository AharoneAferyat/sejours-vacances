import { OPTIONS } from '../options'
import { getDaysBetween, formatDate, genId, same, cap, ecart, jourMois } from './base'
import { avertir, annulable, demander } from './dire'
import { isThere, signe } from './sejour'
import { enEuros } from './comptes'

// Les journées d'un séjour, avec ou sans étapes

// ─── jours ──────────────────────────────────────────────────────────────

export const etapesDe = trip => (trip.destinations?.length ? trip.destinations : [trip])
export const bornes = trip => {
  const l = etapesDe(trip)
  return { startDate: l.map(e => e.startDate).filter(Boolean).sort()[0], endDate: l.map(e => e.endDate).filter(Boolean).sort().at(-1) }
}

// Des étapes dans l'ordre, et les dates de tout le séjour
export const rangeEtapes = l => {
  const destinations = [...l].sort((a, b) => (a.startDate || '9999').localeCompare(b.startDate || '9999'))
  return { destinations, ...bornes({ destinations }) }
}

// Applique fn à chaque liste de journées et renvoie seulement ce qui change
export const surJours = (t, fn) => (t.destinations?.length ? { destinations: t.destinations.map(e => ({ ...e, days: fn(e.days || []) })) } : { days: fn(t.days || []) })

// Range une activité à sa place dans la journée, selon son heure
export function insere(activites, a) {
  const l = (activites || []).filter(x => x.id !== a.id), i = a.startTime ? l.findIndex(x => x.startTime && x.startTime > a.startTime) : -1
  return i < 0 ? [...l, a] : [...l.slice(0, i), a, ...l.slice(i)]
}

const contenant = (t, dayId) => (t.destinations?.length ? t.destinations.find(e => e.days?.some(d => d.id === dayId)) : t)

// Le premier ou le dernier jour peut disparaître. Au milieu, on ne peut que vider : le séjour ne saute pas une date.
export function estAuBord(t, dayId) {
  const l = [...(contenant(t, dayId)?.days || [])].sort((a, b) => a.date.localeCompare(b.date))
  return l.length > 1 && (l[0].id === dayId || l.at(-1).id === dayId)
}
export function enleveJour(t, dayId) {
  if (!estAuBord(t, dayId)) return surJours(t, l => l.map(d => (d.id === dayId ? { ...d, activities: [], validated: false } : d)))
  const e = contenant(t, dayId), days = e.days.filter(d => d.id !== dayId), dates = days.map(d => d.date).sort()
  const court = { days, startDate: dates[0], endDate: dates.at(-1) }
  return t.destinations?.length ? rangeEtapes(t.destinations.map(x => (x === e ? { ...e, ...court } : x))) : court
}

// Déplace une activité. Hors des dates, le séjour (sans étape) s'allonge jusque-là.
export function deplace(t, dayId, actId, date) {
  const act = contenant(t, dayId)?.days.find(d => d.id === dayId)?.activities.find(a => a.id === actId)
  if (!act) return {}
  let suite = {}, base = t
  if (!t.destinations?.length && !(t.days || []).some(d => d.date === date)) {
    const startDate = date < t.startDate ? date : t.startDate, endDate = date > t.endDate ? date : t.endDate
    suite = { startDate, endDate }
    base = { ...t, days: getDaysBetween(startDate, endDate).map(j => t.days.find(d => d.date === j) || { id: genId('day'), date: j, label: formatDate(j), type: 'rando', validated: false, activities: [] }) }
  }
  let pose = false // une date peut être dans deux étapes : l'activité ne va que dans une
  return { ...suite, ...surJours(base, l => l.map(d => {
    const sans = (d.activities || []).filter(a => a.id !== actId)
    if (d.date === date && !pose) { pose = true; return { ...d, activities: insere(sans, act) } }
    return sans.length === (d.activities || []).length ? d : { ...d, activities: sans }
  })) }
}

// Les messages sous une activité : « Je prends les billets », « Départ plutôt à 9 h ? »
// Ils sont dans trip.mots[activité], hors du programme : un invité peut écrire même si l'organisateur garde la main.
// Ceux d'avant la v9.7.3 sont dans l'activité (`notes`), et changent de place au premier nouveau message.
export const messagesDe = (a, t) => (t?.mots?.[a.id] || (Array.isArray(a.notes) ? a.notes : [])).filter(n => n?.texte)
const ecritMots = (t, act, fn) => ({ mots: { ...t.mots, [act.id]: fn(messagesDe(act, t)) } })

// ─── actions ────────────────────────────────────────────────────────────

// Tout ce qui change un séjour passe par ici, pour l'organisateur, un invité ou l'admin.
// `changes` : un objet, ou une fonction du séjour. `jours` : ceux de toutes les étapes.
export function actionsDe({ trip, trips, jours, store, admin, uid, monId, peutInviter }) {
  const enregistre = (id, changes) => (admin.actif ? admin.modifie(id, changes) : store.updateTrip(id, t => signe(t, typeof changes === 'function' ? changes(t) : changes, uid)))
  const clos = () => avertir(uid === trip.ownerUid ? 'Ce séjour est clos. Rouvre-le pour le changer.' : 'Ce séjour est clos : seul son organisateur peut le rouvrir.')
  const modifie = changes => (trip.closed ? clos() : enregistre(trip.id, changes))
  // Les comptes restent ouverts après la clôture : les remboursements arrivent souvent plus tard
  const modifieComptes = changes => enregistre(trip.id, changes)
  // Quand l'organisateur garde la main, un invité s'occupe de ses affaires, de ses comptes et des réponses au groupe
  const lecteur = OPTIONS.droits && trip?.droits === 'lecture' && !peutInviter
  const chef = trip?.voyageurs?.find(v => v.uid && v.uid === trip.ownerUid)?.name || "l'organisateur"
  const garde = () => avertir(`${cap(chef)} garde la main sur le programme. Demande-lui, ou écris au groupe.`)
  const programme = changes => (lecteur ? garde() : modifie(changes))
  const communs = l => (l || []).filter(x => !x.prive)
  const modifieInfos = changes => {
    if (!lecteur) return modifie(changes)
    const c = typeof changes === 'function' ? changes(trip) : changes
    return ['resas', 'infoBlocks'].some(k => c[k] && !same(communs(c[k]), communs(trip[k]))) ? garde() : modifie(changes)
  }
  // Un document donné à l'IA par un invité sans la main : seuls ses billets et ses dépenses sont rangés
  const rangeDocument = ranger => {
    if (!lecteur) return modifie(ranger)
    modifie(t => { const c = ranger(t); return { ...(c.voyageurData && { voyageurData: c.voyageurData }), ...(c.expenses && { expenses: c.expenses }), ...(c.resas && { resas: [...communs(t.resas), ...c.resas.filter(r => r.prive)] }) } })
    avertir(`Tes billets et tes dépenses sont rangés. ${cap(chef)} garde la main sur le programme.`)
  }
  // Un régime montré au groupe suit la personne dans tous les séjours où elle l'a déjà montré
  const regime = (vId, r) => {
    const pose = t => ({ voyageurs: t.voyageurs.map(v => { const { regime: _, ...x } = v; return v.id !== vId ? v : r ? { ...x, regime: r } : x }) })
    modifie(pose)
    const u = trip.voyageurs?.find(v => v.id === vId)?.uid
    if (u && r) trips.filter(t => t.id !== trip.id && !t.closed && t.voyageurs?.some(v => v.uid === u && v.regime)).forEach(t => enregistre(t.id, x => ({ voyageurs: x.voyageurs.map(v => (v.uid === u ? { ...v, regime: r } : v)) })))
  }
  const poseVisage = (v, avatar) => {
    const u = v.uid, pose = x => ({ voyageurs: x.voyageurs.map(y => ((u ? y.uid === u : y.id === v.id) ? { ...y, avatar } : y)) })
    if (u && u === store.uid && !admin.actif) store.setAvatar?.(avatar)
    ;(u ? trips.filter(t => t.voyageurs?.some(y => y.uid === u)) : [trip]).forEach(t => enregistre(t.id, pose))
  }
  const surJour = (dayId, fn, change = programme) => change(t => surJours(t, l => l.map(d => (d.id === dayId ? fn({ ...d, activities: d.activities || [] }) : d))))
  const surMessages = (act, fn) => modifie(t => ecritMots(t, act, fn))
  const surActivite = (dayId, actId, fn, change) => surJour(dayId, d => ({ ...d, activities: d.activities.flatMap(a => (a.id === actId ? fn(a) : [a])) }), change)

  // « Ajouter au budget » : le prix est par personne, donc le total suit ceux qui sont là ce jour-là. Une activité ne compte qu'une fois.
  const depenseDe = (act, dayId) => {
    const prix = parseFloat(act.price) || 0, day = jours.find(d => d.id === dayId)
    const gens = act.pour ? [act.pour] : (trip.voyageurs || []).filter(v => isThere(v, day?.date, trip)).map(v => v.id), perso = act._budgetType === 'perso', nb = perso ? 1 : gens.length
    const montantDevise = Math.round((act.prixDevise || 0) * nb * 100) / 100 // payé en livres ou en yens : la dépense garde la somme de là-bas
    const depense = { id: genId('exp'), label: act.title || 'Activité', amount: act.devise ? enEuros(montantDevise, act.taux) : Math.round(prix * nb * 100) / 100, ...(act.devise && { devise: act.devise, montantDevise, taux: act.taux }), category: 'activites', type: perso ? 'perso' : 'common', payerId: monId, participants: perso ? [] : gens, dayId, date: day?.date || '', createdAt: Date.now(), activityId: act.id }
    const pose = l => (l.some(e => e.activityId === act.id) ? l.map(e => (e.activityId === act.id ? { ...depense, id: e.id, payerId: e.payerId, createdAt: e.createdAt } : e)) : [...l, depense])
    modifie(t => (perso ? { voyageurData: { ...t.voyageurData, [monId]: { ...t.voyageurData?.[monId], depenses: pose(t.voyageurData?.[monId]?.depenses || []) } } } : { expenses: pose(t.expenses || []) }))
  }
  const range = ({ _addToBudget, _budgetType, addToBudget, budgetType, ...a }) => a
  const ajouteActivite = (dayId, act) => {
    const a = { ...range(act), id: act.id || genId('act'), notes: act.notes || [], done: act.done || false }
    if (act._addToBudget && parseFloat(act.price) > 0) depenseDe({ ...act, id: a.id }, dayId)
    surJour(dayId, d => ({ ...d, activities: insere(d.activities, a) }))
  }
  const changeActivite = (dayId, actId, c) => {
    if (c._addToBudget && parseFloat(c.price) > 0) depenseDe({ ...c, id: actId }, dayId)
    surJour(dayId, d => {
      const avant = d.activities.find(a => a.id === actId), apres = { ...avant, ...range(c) }
      return { ...d, activities: 'startTime' in c && c.startTime !== avant?.startTime ? insere(d.activities, apres) : d.activities.map(a => (a.id === actId ? apres : a)) }
    })
  }
  const supprimeActivite = (dayId, actId) => {
    const payee = [...(trip.expenses || []), ...(trip.voyageurData?.[monId]?.depenses || [])].some(e => e.activityId === actId)
    annulable(payee ? 'Activité supprimée. Sa dépense reste dans le budget' : 'Activité supprimée', () => surActivite(dayId, actId, () => []))
  }
  const deplaceActivite = async (dayId, actId, date) => {
    if (lecteur) return garde()
    if (!jours.some(d => d.date === date)) {
      if (trip.destinations?.length > 0) return avertir("Ce jour n'est dans aucune étape. Change d'abord les dates du séjour.")
      const avant = date < trip.startDate, n = avant ? ecart(date, trip.startDate) : ecart(trip.endDate, date)
      if (n > 30) return avertir('Cette date est trop loin du séjour.')
      if (!await demander(`Allonger le séjour ? Le ${jourMois(date)} est ${avant ? 'avant son début' : 'après sa fin'}. Le séjour ${avant ? 'commencera' : 'finira'} ce jour-là.`)) return
    }
    programme(t => deplace(t, dayId, actId, date))
  }

  const dejaLa = (email, sauf) => trip.voyageurs?.some(v => v.id !== sauf && v.email?.trim().toLowerCase() === email && (v.uid || sauf || trip.invitedEmails?.includes(email)))
  const invite = async (tripId, email, days, mot) => {
    if (trip.closed) return clos(), false
    const e = email.trim().toLowerCase()
    if (trip.voyageurs?.some(v => v.uid && v.email?.trim().toLowerCase() === e)) return 'deja'
    return peutInviter && store.inviteToTrip(tripId, e, days, mot)
  }

  const ditInvite = (e, r) => r && r !== 'deja' && avertir(r === 'envoye' ? `L'e-mail pour ${e} est parti. Dis-lui de regarder aussi dans ses spams.` : `${e} est invité. L'invitation l'attend dans son compte : préviens cette personne.`)

  return { enregistre, clos, modifie, modifieComptes, lecteur, garde, programme, modifieInfos, rangeDocument, regime, poseVisage, surJour, surMessages, surActivite, depenseDe, ajouteActivite, changeActivite, supprimeActivite, deplaceActivite, dejaLa, invite, ditInvite }
}

// ─── separe ─────────────────────────────────────────────────────────────

const enMin = h => (h ? +h.slice(0, 2) * 60 + +h.slice(3) : null)
const enHeure = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

// « Cours de ski (2 séances) » ou « Deux séances de ski » : combien de moments, et le titre sans la parenthèse
const compte = titre => {
  const m = /\s*[(,:-]?\s*(?<![\p{L}\d])(\d|deux|trois|quatre|two|three|four)\s*(?:x\s*)?(séances?|sessions?|cours|sorties?|descentes?|visites?|leçons?|lessons?|classes|dives?|runs?|visits?|outings?)(?!\p{L})\s*\)?/iu.exec(titre)
  const n = m ? { deux: 2, trois: 3, quatre: 4 }[m[1].toLowerCase()] || +m[1] : 0
  if (n < 2 || n > 6) return null
  const reste = (titre.slice(0, m.index) + ' ' + titre.slice(m.index + m[0].length)).trim().replace(/^(de |d'|d’|du |en )/i, '')
  return { n, titre: (reste && reste[0].toUpperCase() + reste.slice(1)) || m[2].replace(/s$/, ''), mot: m[2].toLowerCase().replace(/s$/, '') === 'cour' ? 'cours' : m[2].toLowerCase().replace(/s$/, '') }
}
export const combien = titre => compte(titre || '')?.n || 2

// Coupe un moment en plusieurs. Les heures, la durée et la distance sont partagées ; le prix reste sur le premier.
// Marche pour une activité du séjour comme pour une activité lue par l'IA (`debut`, `titre`…).
export function separe(a, cles = { titre: 'title', debut: 'startTime', fin: 'endTime' }) {
  const c = compte(a[cles.titre] || ''), n = c?.n || 2
  const d = enMin(a[cles.debut]), f = enMin(a[cles.fin]), pas = d !== null && f !== null && f > d ? (f - d) / n : 0
  return Array.from({ length: n }, (_, i) => ({
    ...a, ...(i ? { [('price' in a) ? 'price' : 'prix']: 'price' in a ? '' : 0, ...(a.devise && { devise: '', prixDevise: 0, taux: 0 }), ...('remplace' in a ? { remplace: null } : {}), done: false } : {}),
    [cles.titre]: c ? `${c.titre}, ${c.mot} ${i + 1}` : a[cles.titre],
    [cles.debut]: pas ? enHeure(Math.round(d + pas * i)) : i ? '' : a[cles.debut] || '',
    [cles.fin]: pas ? enHeure(Math.round(d + pas * (i + 1))) : '',
    durationMin: Math.round((a.durationMin || 0) / n), dureeMin: Math.round((a.dureeMin || 0) / n),
    distanceKm: Math.round((a.distanceKm || 0) / n * 10) / 10, dplus: Math.round((a.dplus || 0) / n),
    ...('id' in a && i ? { id: genId('act') } : {}),
  }))
}
