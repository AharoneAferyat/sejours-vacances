// Fusion à trois versions : ce que j'avais reçu (base), ce que j'ai modifié (local),
// et ce que les autres ont enregistré entre-temps (remote). Personne n'écrase personne.
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const hasIds = a => Array.isArray(a) && a.every(x => isObj(x) && x.id !== undefined)

export function same(a, b) {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]))
  if (isObj(a) && isObj(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => same(a[k], b[k]))
  return false
}

export function merge3(base, local, remote) {
  if (same(local, base) || same(local, remote)) return remote
  if (same(remote, base)) return local
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {}
    const out = {}
    for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const v = merge3(b[k], local[k], remote[k])
      if (v !== undefined) out[k] = v
    }
    return out
  }
  if (hasIds(local) && hasIds(remote)) {
    const by = list => new Map((Array.isArray(list) ? list : []).map(x => [x.id, x]))
    const B = by(base), L = by(local), R = by(remote)
    const reordered = !same([...L.keys()].filter(id => B.has(id)), [...B.keys()].filter(id => L.has(id)))
    const [first, second] = reordered ? [L, R] : [R, L]
    const out = []
    for (const id of new Set([...first.keys(), ...second.keys()])) {
      const removed = B.has(id) && (!L.has(id) || !R.has(id))
      if (!removed) out.push(L.has(id) && R.has(id) ? merge3(B.get(id), L.get(id), R.get(id)) : L.get(id) || R.get(id))
    }
    return out
  }
  return local
}
