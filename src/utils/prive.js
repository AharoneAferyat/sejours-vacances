// « C'est pour qui ? » : ce qui est pour moi est enregistré à part (trips/{id}/prives/{uid}).
// À l'écran, tout est réuni dans le séjour ; à l'enregistrement, chaque chose repart à sa place.
// privé = { depenses, resas, infos, courses, budget }. Les réservations, infos et courses privées portent `prive: true`.
import { sharesOf } from './budget'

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
