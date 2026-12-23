import { isThere, nights } from './presence'

// Part de chacun : égale, selon les nuits passées sur place (logement), ou montants choisis (`parts`: { voyageur: euros })
export function sharesOf(exp, voyageurs, trip) {
  if (exp.parts) return Object.entries(exp.parts).filter(([, n]) => n > 0).map(([id, amount]) => ({ id, amount }))
  const chosen = exp.participants?.length ? exp.participants : voyageurs.filter(v => isThere(v, exp.date, trip)).map(v => v.id)
  const ids = chosen.length ? chosen : voyageurs.map(v => v.id)
  const weight = id => { const v = voyageurs.find(x => x.id === id); return exp.byNights && v ? nights(v, trip) : 1 }
  const total = ids.reduce((s, id) => s + weight(id), 0)
  return ids.map(id => ({ id, amount: (parseFloat(exp.amount) || 0) * weight(id) / total }))
}

// Qui rembourse qui
export function calcBalances(expenses, voyageurs, trip) {
  const paid = {}, owes = {}
  voyageurs.forEach(v => { paid[v.id] = 0; owes[v.id] = 0 })
  expenses.filter(e => e.type === 'common').forEach(exp => {
    const amount = parseFloat(exp.amount) || 0
    paid[exp.payerId] = (paid[exp.payerId] || 0) + amount
    sharesOf(exp, voyageurs, trip).forEach(p => { owes[p.id] = (owes[p.id] || 0) + p.amount })
  })
  const balances = {}
  voyageurs.forEach(v => { balances[v.id] = Math.round(((paid[v.id]||0) - (owes[v.id]||0)) * 100) / 100 })
  const debts = []
  const pos = voyageurs.filter(v => balances[v.id] > 0.5).map(v => ({ ...v, bal: balances[v.id] }))
  const neg = voyageurs.filter(v => balances[v.id] < -0.5).map(v => ({ ...v, bal: -balances[v.id] }))
  let i=0, j=0
  while (i<pos.length && j<neg.length) {
    const amount = Math.round(Math.min(pos[i].bal, neg[j].bal))
    if (amount > 0) debts.push({ from: neg[j], to: pos[i], amount })
    pos[i].bal -= amount; neg[j].bal -= amount
    if (pos[i].bal < 0.5) i++
    if (neg[j].bal < 0.5) j++
  }
  return { paid, owes, balances, debts }
}
