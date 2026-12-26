import { calcBalances } from '../../src/utils/budget.js'
import { triPaiement } from '../../src/utils/paiement.js'

// Le serveur refait lui-même le calcul des dettes : une demande sans dette ne reçoit rien
export async function coordonnees(base, id, uid, vers) {
  const t = await base.lit(`trips/${id}`)
  if (!t?.memberUids?.includes(uid)) return null
  const moi = t.voyageurs?.find(v => v.uid === uid), lui = [...(t.voyageurs || []), ...(t.anciens || [])].find(v => v.id === vers)
  if (!moi || !lui?.uid || lui.uid === uid) return null
  const dette = calcBalances(t.expenses || [], t.voyageurs, t).debts.find(d => d.from.id === moi.id && d.to.id === vers)
  if (!dette) return null
  return { ...triPaiement((await base.lit(`users/${lui.uid}`))?.paiement), somme: dette.amount }
}
