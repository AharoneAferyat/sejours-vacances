import { cents, same } from './base'

// ─── presence ───────────────────────────────────────────────────────────

// Qui est là, et quand. Un voyageur sans `days` ni `destinationIds` est là tout le séjour.
//  - days : dates choisies une par une (AAAA-MM-JJ)
//  - destinationIds : étapes choisies (séjours à plusieurs étapes)

export const daysOf = trip => (trip?.destinations?.length ? trip.destinations.flatMap(d => d.days || []) : trip?.days || [])
export const tripDates = trip => [...new Set(daysOf(trip).map(d => d.date).filter(Boolean))].sort()

export function datesOf(voyageur, trip) {
  const all = tripDates(trip)
  if (voyageur.days) return all.filter(d => voyageur.days.includes(d))
  if (voyageur.destinationIds && trip.destinations?.length) {
    const his = tripDates({ destinations: trip.destinations.filter(d => voyageur.destinationIds.includes(d.id)) })
    return all.filter(d => his.includes(d))
  }
  return all
}

// Sans date, une dépense ou une activité concerne tout le monde
export const isThere = (voyageur, date, trip) => !date || !tripDates(trip).includes(date) || datesOf(voyageur, trip).includes(date)
export const isPartial = (voyageur, trip) => datesOf(voyageur, trip).length < tripDates(trip).length

// Pour partager un logement : une nuit par jour de présence, sauf celui du départ
export const nights = (voyageur, trip) => Math.max(1, datesOf(voyageur, trip).length - 1)

// L'organisateur peut changer si le premier supprime son compte
export const isOrganizer = (voyageur, trip) => (trip.ownerUid && voyageur.uid ? voyageur.uid === trip.ownerUid : !trip.voyageurs?.some(v => v.uid && v.uid === trip.ownerUid) && voyageur === trip.voyageurs?.[0])

const short = date => new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })
export const dayLabel = short
export function presenceText(dates) {
  if (!dates.length) return ''
  const follow = dates.every((d, i) => !i || Math.round((new Date(d + 'T12:00:00') - new Date(dates[i - 1] + 'T12:00:00')) / 86400000) === 1)
  return follow && dates.length > 2 ? `du ${short(dates[0])} au ${short(dates.at(-1))}` : dates.map(short).join(', ')
}

// ─── rendezvous ─────────────────────────────────────────────────────────

// Un rendez-vous par jour d'arrivée : trip.rdv = { 'AAAA-MM-JJ': { heure, lieu } }.
// Tous ceux qui arrivent ce jour-là le voient, même avant d'avoir accepté l'invitation.
export const rdvDu = (trip, date) => { const r = trip?.rdv?.[date]; return r && (r.heure || r.lieu) ? r : null }
export const texteRdv = r => [r.heure, r.lieu].filter(Boolean).join(', ')

// Les jours où quelqu'un arrive, et qui
export function arrivees(trip, ...enPlus) {
  const l = new Map(), ajoute = (d, nom) => d && l.set(d, [...(l.get(d) || []), nom].filter(Boolean))
  const tous = tripDates(trip)
  for (const v of trip.voyageurs || []) ajoute(datesOf(v, trip)[0], v.name)
  for (const m of trip.invitedEmails || []) ajoute((trip.invitedDays || []).find(i => i.email === m)?.days?.find(d => tous.includes(d)) || tous[0], m.split('@')[0])
  enPlus.forEach(d => ajoute(d))
  return [...l].sort((a, b) => a[0].localeCompare(b[0]))
}

// Pour les messages à partager
export const lesRdv = trip => tripDates(trip).filter(d => rdvDu(trip, d)).map(d => ({ date: d, texte: `${dayLabel(d)} : ${texteRdv(rdvDu(trip, d))}` }))

// ─── resas ──────────────────────────────────────────────────────────────

// Billets et réservations : trip.resas = [{ id, type, titre, ref, date, heure, lieu, lien, note, vid, place, ligne, avance, codes }].
// `vid` vide = pour le groupe. `prive` = dans ma partie privée. `codes` = QR codes redessinés (utils/codes.js). `avance` = minutes avant l'heure.
export const TYPES_RESA = [['transport', 'Transport'], ['logement', 'Logement'], ['activite', 'Activité'], ['autre', 'Autre']]
export const rangeResas = l => [...l].sort((a, b) => ((a.date || '9999') + (a.heure || '99')).localeCompare((b.date || '9999') + (b.heure || '99')))
export const resasDu = (trip, date, moi) => rangeResas((trip.resas || []).filter(r => r.date === date && (!r.vid || !moi || r.vid === moi)))
// L'heure à laquelle se présenter, si le billet le dit
export const avantHeure = r => {
  const n = parseInt(r.avance, 10)
  if (!r.heure || !n) return ''
  const [h, m] = r.heure.split(':').map(Number), t = (h * 60 + m - n + 1440) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

// ─── taches ─────────────────────────────────────────────────────────────

// À faire avant de partir : trip.taches = [{ id, texte, vid, pour, fait, faitPar }]
// `vid` : un voyageur, 'chacun' (tout le monde doit le faire) ou '' (personne encore). `pour` : date limite.
export const estFaite = (t, moi) => (t.vid === 'chacun' ? !!t.faitPar?.[moi] : !!t.fait)
export const pourMoi = (t, moi) => t.vid === moi || t.vid === 'chacun'
export const resteAFaire = (trip, moi) => (trip?.taches || []).filter(t => (pourMoi(t, moi) || !t.vid) && !estFaite(t, moi))
// Les pressées d'abord, celles sans date ensuite, les finies à la fin
export const rangeTaches = (l, moi) => [...l].sort((a, b) => estFaite(a, moi) - estFaite(b, moi) || (a.pour || '9999').localeCompare(b.pour || '9999'))

// ─── budget ─────────────────────────────────────────────────────────────

// Part de chacun : égale, selon les nuits passées sur place (logement), ou montants choisis (`parts`: { voyageur: euros })
export function sharesOf(exp, voyageurs, trip) {
  if (exp.parts) return Object.entries(exp.parts).filter(([, n]) => n > 0).map(([id, amount]) => ({ id, amount }))
  const chosen = exp.participants?.length ? exp.participants : voyageurs.filter(v => isThere(v, exp.date, trip)).map(v => v.id)
  const ids = chosen.length ? chosen : voyageurs.map(v => v.id)
  const weight = id => { const v = voyageurs.find(x => x.id === id); return exp.byNights && v ? nights(v, trip) : 1 }
  const total = ids.reduce((s, id) => s + weight(id), 0)
  return ids.map(id => ({ id, amount: (parseFloat(exp.amount) || 0) * weight(id) / total }))
}

// Qui rembourse qui, au centime près. Quelqu'un qui est parti avec des dépenses en cours compte encore.
export function calcBalances(expenses, presents, trip) {
  const voyageurs = [...presents, ...(trip?.anciens || []).filter(a => !presents.some(v => v.id === a.id)).map(a => ({ ...a, parti: true }))]
  const paid = {}, owes = {}
  voyageurs.forEach(v => { paid[v.id] = 0; owes[v.id] = 0 })
  expenses.filter(e => e.type === 'common').forEach(exp => {
    const amount = parseFloat(exp.amount) || 0
    paid[exp.payerId] = (paid[exp.payerId] || 0) + amount
    sharesOf(exp, presents, trip).forEach(p => { owes[p.id] = (owes[p.id] || 0) + p.amount })
  })
  const balances = {}
  voyageurs.forEach(v => { balances[v.id] = Math.round(((paid[v.id]||0) - (owes[v.id]||0)) * 100) / 100 })
  const debts = []
  const pos = voyageurs.filter(v => balances[v.id] > 0.05).map(v => ({ ...v, bal: balances[v.id] }))
  const neg = voyageurs.filter(v => balances[v.id] < -0.05).map(v => ({ ...v, bal: -balances[v.id] }))
  let i=0, j=0
  while (i<pos.length && j<neg.length) {
    const amount = Math.round(Math.min(pos[i].bal, neg[j].bal) * 100) / 100
    if (amount > 0) debts.push({ from: neg[j], to: pos[i], amount })
    pos[i].bal -= amount; neg[j].bal -= amount
    if (pos[i].bal < 0.05) i++
    if (neg[j].bal < 0.05) j++
  }
  return { paid, owes, balances, debts }
}

// Quelqu'un ne vient plus, ou quitte le séjour : la liste, les comptes et les tâches doivent suivre.

// ─── verrou ─────────────────────────────────────────────────────────────

// Ce qu'un invité ne change pas quand l'organisateur garde la main, ou quand le séjour est clos. Même liste dans firestore.rules.
export const PROGRAMME = ['name', 'subtitle', 'destination', 'destinations', 'days', 'startDate', 'endDate', 'accommodation', 'accommodationPhone', 'headerPhoto', 'decor', 'color', 'lat', 'lon', 'rdv', 'resas', 'infoBlocks']
export const verrouille = (t, uid) => !!t && t.ownerUid !== uid && (!!t.closed || t.droits === 'lecture')

// ─── changements ────────────────────────────────────────────────────────

// Ce qui compte pour être à l'heure : les dates, les rendez-vous, les billets du groupe et les activités. Le serveur
// en garde une copie et la compare à chaque passage (netlify/lib/alertes.mjs), pour prévenir quand quelque chose bouge.
const court = (t, n = 90) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim().slice(0, n) : '')
export function horaires(t) {
  const h = {}, pose = (id, genre, titre, date, heure, lieu, vid) => { if (id && date) h[id] = { genre, titre: court(titre), date, heure: court(heure, 5), lieu: court(lieu), ...(vid && { vid }) } }
  if (t.startDate && t.endDate) h.dates = { genre: 'dates', date: t.startDate, fin: t.endDate }
  for (const date of Object.keys(t.rdv || {})) { const r = rdvDu(t, date); if (r) pose(`rdv-${date}`, 'rdv', '', date, r.heure, r.lieu) }
  for (const r of t.resas || []) if (r.type === 'transport' && !r.prive) pose(r.id, 'voyage', r.titre, r.date, r.heure, r.lieu, r.vid)
  for (const d of daysOf(t)) for (const a of d.activities || []) if (!a.skipped) pose(a.id, a.type === 'voyage' ? 'voyage' : 'activite', a.title, d.date, a.startTime, a.lieu, a.pour)
  return h
}
// [{ id, avant, apres }] : il manque `avant` pour un ajout, `apres` pour ce qui est annulé. Un titre corrigé ne compte pas.
export const ecarts = (avant, apres) => [...new Set([...Object.keys(avant), ...Object.keys(apres)])]
  .filter(id => !same(...[avant, apres].map(h => h[id] && ['date', 'fin', 'heure', 'lieu'].map(k => h[id][k] || '')))).map(id => ({ id, avant: avant[id], apres: apres[id] }))
// Qui a changé quoi, pour ne pas prévenir une personne de ce qu'elle vient de faire. Gardé deux jours dans trip.auteurs.
export function signe(t, changes, uid, now = Date.now()) {
  const vid = t.voyageurs?.find(v => v.uid && v.uid === uid)?.id
  if (!vid || !['rdv', 'resas', 'days', 'destinations', 'startDate', 'endDate'].some(k => k in changes)) return changes
  const l = ecarts(horaires(t), horaires({ ...t, ...changes }))
  return l.length ? { ...changes, auteurs: { ...Object.fromEntries(Object.entries(t.auteurs || {}).filter(([, a]) => now - a.le < 2 * 86400000)), ...Object.fromEntries(l.map(x => [x.id, { vid, le: now }])) } } : changes
}

// ─── voyageurs ──────────────────────────────────────────────────────────

// Ce que cette personne laisse dans les comptes du groupe
export function traces(t, vid) {
  const l = (t.expenses || []).filter(e => e.type === 'common')
  return {
    paye: cents(l.filter(e => e.payerId === vid && !e.settled).reduce((s, e) => s + (parseFloat(e.amount) || 0), 0)),
    partage: l.filter(e => !e.settled && sharesOf(e, t.voyageurs || [], t).some(p => p.id === vid)).length,
  }
}

// Une dépense telle qu'elle est partagée aujourd'hui, écrite noir sur blanc : elle ne bougera plus si la liste change
function fige(e, t) {
  if (e.type !== 'common' || e.settled || e.parts) return e
  const parts = sharesOf(e, t.voyageurs || [], t)
  return e.byNights ? { ...e, byNights: false, parts: Object.fromEntries(parts.map(p => [p.id, cents(p.amount)])), participants: parts.map(p => p.id) } : { ...e, participants: parts.map(p => p.id) }
}

// La dépense sans cette personne : les autres prennent sa part
function repartage(e, t, vid) {
  const f = fige(e, t)
  if (f.type !== 'common' || f.settled) return f
  if (f.parts) {
    const { [vid]: sienne, ...reste } = f.parts, total = Object.values(reste).reduce((s, n) => s + n, 0)
    if (!sienne || !total) return f
    return { ...f, participants: Object.keys(reste), parts: Object.fromEntries(Object.entries(reste).map(([k, n]) => [k, cents(n + sienne * n / total)])) }
  }
  const reste = f.participants.filter(p => p !== vid)
  return reste.length ? { ...f, participants: reste } : f
}

// Enlève un voyageur. `garde` : sa part des dépenses déjà notées reste à lui, sinon les autres la reprennent.
// S'il compte encore dans le budget, son nom est gardé dans `anciens` pour que les remboursements restent justes.
export function retire(t, vid, garde = true) {
  const v = t.voyageurs?.find(x => x.id === vid)
  if (!v) return {}
  const { [vid]: _, ...voyageurData } = t.voyageurData || {}
  const expenses = (t.expenses || []).map(e => (traces({ ...t, expenses: [e] }, vid).partage ? (garde ? fige(e, t) : repartage(e, t, vid)) : e))
  const compte = expenses.some(e => e.payerId === vid || e.participants?.includes(vid) || e.parts?.[vid])
  return {
    voyageurs: t.voyageurs.filter(x => x.id !== vid), voyageurData, expenses,
    ...(compte && { anciens: [...(t.anciens || []).filter(a => a.id !== vid), { id: vid, name: v.name, ...(v.uid && { uid: v.uid }) }] }),
    ...(t.taches && { taches: t.taches.map(x => (x.vid === vid ? { ...x, vid: '' } : x)) }),
    ...(t.partage && { partage: t.partage.map(x => (x.vid === vid ? { ...x, vid: '' } : x)) }),
    ...(t.repas && { repas: t.repas.map(r => (r.qui?.includes(vid) ? { ...r, qui: r.qui.filter(x => x !== vid) } : r)) }),
    ...(t.voitures && { voitures: t.voitures.filter(c => c.vid !== vid).map(c => ({ ...c, passagers: (c.passagers || []).filter(p => p.vid !== vid) })) }),
    ...(t.corvees && { corvees: { ...t.corvees, tours: (t.corvees.tours || []).filter(x => x.vid !== vid) } }),
    ...(t.envies && { envies: t.envies.map(e => (e.de === vid || e.votes?.[vid] ? { ...e, de: e.de === vid ? '' : e.de, votes: Object.fromEntries(Object.entries(e.votes || {}).filter(([k]) => k !== vid)) } : e)) }),
    ...(t.dispos?.oui?.[vid] && { dispos: { ...t.dispos, oui: Object.fromEntries(Object.entries(t.dispos.oui).filter(([k]) => k !== vid)) } }),
  }
}

// Tous ceux qui comptent dans le budget : les voyageurs, et ceux partis avec des dépenses en cours
export const gensDesComptes = (t, voyageurs = t?.voyageurs || []) => [...voyageurs, ...(t?.anciens || []).filter(a => !voyageurs.some(v => v.id === a.id)).map(a => ({ ...a, parti: true }))]

// Quelqu'un m'avait ajouté à la main avant mon arrivée : les deux voyageurs n'en font plus qu'un, celui d'origine,
// pour garder ses jours, ses parts et ses affaires. Mes dépenses privées ne bougent pas : elles sont rangées à part.
export function reunit(t, mien, sien) {
  const moi = t.voyageurs?.find(v => v.id === mien), lui = t.voyageurs?.find(v => v.id === sien && !v.uid)
  if (!moi || !lui) return {}
  const change = x => (x === mien ? sien : Array.isArray(x) ? x.map(change) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, change(v)])) : x)
  // Une clé par voyageur (votes, parts, lectures) : ma réponse l'emporte, et les montants s'ajoutent
  const cles = o => { if (!o || !(mien in o)) return o; const { [mien]: m, ...r } = o; return { ...r, [sien]: typeof m === 'number' ? cents(m + (r[sien] || 0)) : m ?? r[sien] ?? null } }
  const { [mien]: a = {}, ...reste } = t.voyageurData || {}, b = reste[sien] || {}, { depenses, budget, ...affaires } = a
  const joint = Object.fromEntries(Object.entries(affaires).filter(([k, v]) => Array.isArray(v) && Array.isArray(b[k] ?? [])).map(([k, v]) => [k, [...(b[k] || []), ...v.filter(x => !(b[k] || []).some(y => (y.text || y.id) === (x.text || x.id)))]]))
  const listes = Object.fromEntries(['days', 'destinations', 'taches', 'partage', 'resas', 'repas', 'voitures', 'corvees', 'mots'].filter(k => t[k]).map(k => [k, change(t[k])]))
  return {
    ...listes,
    ...(listes.taches && { taches: listes.taches.map(x => (x.faitPar ? { ...x, faitPar: cles(x.faitPar) } : x)) }),
    voyageurs: t.voyageurs.filter(v => v.id !== mien).map(v => (v.id === sien ? { ...v, uid: moi.uid, email: moi.email || v.email || null } : v)),
    voyageurData: { ...reste, [sien]: { ...affaires, ...b, ...joint } },
    expenses: (t.expenses || []).map(change).map(e => ({ ...e, ...(e.participants && { participants: [...new Set(e.participants)] }), ...(e.parts && { parts: cles(e.parts) }) })),
    ...(t.sacs && { sacs: Object.fromEntries(Object.entries(t.sacs).map(([j, o]) => [j, cles(o)])) }),
    ...(t.dispos && { dispos: { ...change(t.dispos), oui: cles(t.dispos.oui) } }),
    ...(t.sondages && { sondages: t.sondages.map(q => ({ ...change(q), votes: cles(q.votes) })) }),
    ...(t.envies && { envies: t.envies.map(e => ({ ...change(e), votes: cles(e.votes) })) }),
    ...(t.message && { message: { ...change(t.message), lu: cles(t.message.lu) } }),
  }
}

// « C'est pour qui ? » : ce qui est pour moi est enregistré à part (trips/{id}/prives/{uid}).
// À l'écran, tout est réuni dans le séjour ; à l'enregistrement, chaque chose repart à sa place.
// privé = { depenses, resas, infos, courses, budget }. Les réservations, infos et courses privées portent `prive: true`.

// ─── prive ──────────────────────────────────────────────────────────────

export const MOI = '@moi' // un trajet pour moi dans un séjour pas encore créé : addTrip met mon voyageur
const parId = l => [...new Map(l.map(x => [x.id, x])).values()]
const voyageurDe = (t, uid) => t.voyageurs?.find(v => v.uid && v.uid === uid)?.id

// Le séjour tel que je le vois. Sans partie privée (règles pas publiées), rien ne change de place.
export function avecPrive(t, p, uid) {
  const vid = voyageurDe(t, uid), mien = t.voyageurData?.[vid]
  const monBudget = p?.budget ?? mien?.budget ?? t.budget ?? 0
  if (!p || !vid) return { ...t, monBudget }
  const marque = l => (l || []).map(x => ({ ...x, prive: true }))
  return {
    ...t, monBudget,
    resas: parId([...(t.resas || []), ...marque(p.resas)]), infoBlocks: parId([...(t.infoBlocks || []), ...marque(p.infos)]),
    ...((t.courses || p.courses) && { courses: parId([...(t.courses || []), ...marque(p.courses)]) }),
    voyageurData: { ...t.voyageurData, [vid]: { ...mien, depenses: parId([...(mien?.depenses || []), ...(p.depenses || [])]) } },
  }
}

// Sépare une modification : { commun, prive }. `prive` vaut null si rien n'y change.
export function separe(changes, t, p, uid) {
  const commun = { ...changes }, vid = voyageurDe(t, uid)
  if ('monBudget' in commun) {
    const budget = commun.monBudget
    delete commun.monBudget
    if (vid && !p) commun.voyageurData = { ...(commun.voyageurData || t.voyageurData), [vid]: { ...(commun.voyageurData || t.voyageurData)?.[vid], budget } }
    else if (p && budget !== (p.budget ?? t.voyageurData?.[vid]?.budget ?? t.budget ?? 0)) commun.budgetPrive = budget
  }
  if (!p || !vid) return { commun, prive: null }
  const prive = {}
  if ('budgetPrive' in commun) { prive.budget = commun.budgetPrive; delete commun.budgetPrive }
  if (commun.resas) { prive.resas = commun.resas.filter(r => r.prive); commun.resas = commun.resas.filter(r => !r.prive) }
  if (commun.infoBlocks) { prive.infos = commun.infoBlocks.filter(b => b.prive); commun.infoBlocks = commun.infoBlocks.filter(b => !b.prive) }
  if (commun.courses) { prive.courses = commun.courses.filter(c => c.prive); commun.courses = commun.courses.filter(c => !c.prive) }
  if (commun.voyageurData?.[vid]) {
    const { depenses, budget, ...mien } = commun.voyageurData[vid]
    prive.depenses = depenses || []
    if (budget !== undefined && !('budget' in prive) && p.budget === undefined) prive.budget = budget
    commun.voyageurData = { ...commun.voyageurData, [vid]: mien }
  }
  return { commun, prive: Object.keys(prive).length ? prive : null }
}

// Ce qui est encore dans la partie commune alors que c'est à moi : d'avant la v7, ou créé à l'instant
export function aDeplacer(t, uid) {
  const vid = voyageurDe(t, uid), mien = t.voyageurData?.[vid]
  return !!vid && !!(mien?.depenses?.length || mien?.budget !== undefined || t.resas?.some(r => r.prive) || t.infoBlocks?.some(b => b.prive) || t.courses?.some(c => c.prive))
}

// Un trajet ou une activité peut n'être que pour une personne : `pour` = son voyageur, vide = tout le groupe
export const meConcerne = (a, vid) => !a.pour || !vid || a.pour === vid
export const seulementMoi = (days, vid) => (days || []).map(d => (d.activities?.every(a => meConcerne(a, vid)) ? d : { ...d, activities: d.activities.filter(a => meConcerne(a, vid)) }))

// Ce que le séjour me coûte : mes dépenses à moi, et ma part de celles du groupe
export function monCout(t, vid) {
  const n = e => parseFloat(e.amount) || 0
  const perso = (t.voyageurData?.[vid]?.depenses || []).reduce((s, e) => s + n(e), 0)
  const communes = (t.expenses || []).filter(e => !e.settled)
  const part = communes.reduce((s, e) => s + (sharesOf(e, t.voyageurs || [], t).find(p => p.id === vid)?.amount || 0), 0)
  return { perso, part, total: perso + part, groupe: communes.reduce((s, e) => s + n(e), 0) }
}
