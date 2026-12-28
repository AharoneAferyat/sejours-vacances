// Pour qui est une dépense lue sur une facture ou un ticket.
// L'IA relève seulement les noms écrits et la part de chacun. Les relier aux voyageurs se fait ici, sur l'appareil :
// la liste des voyageurs n'est pas envoyée, et les noms lus ne sont pas enregistrés.
import { simplifie } from './base'

const POLITESSES = new Set('mr mrs ms mme mlle monsieur madame mademoiselle miss adulte adult enfant child passager passenger'.split(' '))
const morceaux = t => (simplifie(t).match(/[\p{L}]+/gu) || []).filter((m, i, l) => l.length === 1 || (m === 'm' ? i > 0 : !POLITESSES.has(m)))
const cents = n => Math.round(n * 100) / 100

// Le voyageur qui porte ce nom, ou '' si personne ne correspond, ou si deux personnes correspondent autant.
// « Léa » et « Léa M. » reconnaissent « MARTIN LEA », « Léa Martin » reconnaît « Léa ». « Léa Dupont » ne reconnaît pas « MARTIN LEA ».
export function quiEst(nom, voyageurs) {
  const ecrit = morceaux(nom)
  const points = voyageurs.map(v => {
    const sien = morceaux(v.name), libres = [...ecrit]
    // Les mots entiers d'abord, puis les initiales (« Léa M. », ou « L. Martin » sur la facture)
    let entiers = 0, rates = 0
    const reste = []
    for (const m of sien) { const i = libres.indexOf(m); if (i >= 0) { libres.splice(i, 1); entiers += m.length > 1 ? 1 : 0 } else reste.push(m) }
    for (const m of reste) { const i = libres.findIndex(x => (m.length === 1 || x.length === 1) && x[0] === m[0]); if (i < 0) rates++; else libres.splice(i, 1) }
    // Un nom de famille différent des deux côtés : ce n'est pas la même personne
    return entiers && !(rates && libres.length) ? entiers * 10 + (sien.length - entiers - rates) : 0
  })
  const max = Math.max(0, ...points)
  return max && points.filter(p => p === max).length === 1 ? voyageurs[points.indexOf(max)].id : ''
}

// Un nom écrit deux fois (aller et retour) ne compte qu'une fois, avec la somme de ses montants
function reunit(noms = []) {
  const l = []
  for (const n of noms) {
    const x = l.find(y => morceaux(y.nom).sort().join() === morceaux(n.nom).sort().join())
    if (x) x.montant = x.montant && n.montant ? cents(x.montant + n.montant) : null
    else l.push({ ...n })
  }
  return l
}

// La part de chacun, si elle est écrite pour tout le monde. Des petits frais en plus du détail, ou une remise, sont répartis.
// Un écart trop grand veut dire que le détail est mal lu : on ne s'en sert pas.
function parts(noms, total) {
  if (!noms.length || noms.some(n => !(n.montant > 0))) return null
  const somme = cents(noms.reduce((s, n) => s + n.montant, 0)), but = total || somme, k = but / somme
  if (k < .8 || k > 1.25) return null
  const l = noms.map(n => cents(n.montant * k))
  l[l.length - 1] = cents(l.at(-1) + but - l.reduce((s, x) => s + x, 0))
  return { l, frais: cents(but - somme) }
}

// Qui est compté, et combien chacun, d'après les noms reliés. `lu` : le total du document.
export function repartis(d) {
  const p = parts(d.noms, d.lu), relies = d.noms.map((n, i) => [n.vid, p?.l[i]]).filter(([vid]) => vid)
  return { gens: relies.map(([vid]) => vid), parts: p && relies.length ? Object.fromEntries(relies) : null, frais: p && relies.length === d.noms.length ? p.frais : 0 }
}

// Ce que le document dit sur les personnes concernées. `pour` : 'perso', 'common' (tout le monde) ou 'certains'.
export function lesquels({ noms, personnes = 0, payeur, montant, pour }, voyageurs = [], moi = '') {
  const seul = { pour, noms: [], gens: [], parts: null, payeur: moi }
  if (voyageurs.length < 2) return seul
  const pris = new Set()
  const l = reunit(noms).map(n => { const vid = quiEst(n.nom, voyageurs), libre = vid && !pris.has(vid); if (libre) pris.add(vid); return { ...n, vid: libre ? vid : '' } })
  const base = { ...seul, payeur: (payeur && quiEst(payeur, voyageurs)) || moi, lu: montant || 0 }
  // Un seul nom : souvent celui de la réservation, pour le groupe. Et un nom inconnu peut être le mien, écrit autrement.
  if (l.length === 1) return pour === 'common' || !l[0].vid || l[0].vid === moi ? base : { ...base, noms: l, pour: 'certains', ...repartis({ noms: l, lu: base.lu }), parts: null }
  if (l.length > 1) {
    const r = repartis({ noms: l, lu: base.lu })
    return { ...base, noms: l, pour: !r.parts && r.gens.length === voyageurs.length && l.length === r.gens.length ? 'common' : 'certains', ...r }
  }
  // Un nombre sans nom : on ne devine pas lesquels
  if (personnes > 1) return personnes >= voyageurs.length ? { ...base, pour: 'common' } : { ...base, pour: 'certains', personnes }
  return base
}
