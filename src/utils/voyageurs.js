// Quelqu'un ne vient plus, ou quitte le séjour : la liste, les comptes et les tâches doivent suivre.
import { sharesOf } from './budget'

const cents = n => Math.round(n * 100) / 100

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
  const listes = Object.fromEntries(['days', 'destinations', 'taches', 'partage', 'resas', 'repas', 'voitures', 'corvees'].filter(k => t[k]).map(k => [k, change(t[k])]))
  return {
    ...listes,
    ...(listes.taches && { taches: listes.taches.map(x => (x.faitPar ? { ...x, faitPar: cles(x.faitPar) } : x)) }),
    voyageurs: t.voyageurs.filter(v => v.id !== mien).map(v => (v.id === sien ? { ...v, uid: moi.uid, email: moi.email || v.email || null } : v)),
    voyageurData: { ...reste, [sien]: { ...affaires, ...b, ...joint } },
    expenses: (t.expenses || []).map(change).map(e => ({ ...e, ...(e.participants && { participants: [...new Set(e.participants)] }), ...(e.parts && { parts: cles(e.parts) }) })),
    ...(t.dispos && { dispos: { ...change(t.dispos), oui: cles(t.dispos.oui) } }),
    ...(t.sondages && { sondages: t.sondages.map(q => ({ ...change(q), votes: cles(q.votes) })) }),
    ...(t.message && { message: { ...change(t.message), lu: cles(t.message.lu) } }),
  }
}
