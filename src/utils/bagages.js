// Les bagages d'un voyageur : [{ id, type: 'valise' | 'sac', nom }]. Sans choix fait, une valise et un sac à dos.
// Une affaire reste dans la liste `valise` ou `sac` ; `bag` dit dans lequel elle est. `SOL` : par terre, son bagage a été enlevé.
export const SOL = 'sol'
const DEPART = [{ id: 'valise', type: 'valise' }, { id: 'sac', type: 'sac' }]
const LISTES = ['valise', 'sac']

export const bagagesDe = mien => (mien?.bagages?.length ? mien.bagages : DEPART)
export const nomDuBagage = (l, b) => {
  const memes = l.filter(x => x.type === b.type), base = b.type === 'valise' ? 'Valise' : 'Sac à dos'
  return b.nom || (memes.length > 1 ? `${base} ${memes.indexOf(b) + 1}` : base)
}
// Une affaire sans bagage connu (ajoutée par l'IA, la météo ou un document) va dans le premier du bon type, sinon dans le premier tout court
const placeDe = (l, i, liste) => (i.bag === SOL ? SOL : (l.find(b => b.id === i.bag) || l.find(b => b.type === liste) || l[0]).id)
export const contenu = (mien, id) => { const l = bagagesDe(mien); return LISTES.flatMap(k => (mien?.[k] || []).filter(i => placeDe(l, i, k) === id)) }
export const surAffaire = (mien, id, fn) => ({ ...mien, ...Object.fromEntries(LISTES.map(k => [k, (mien[k] || []).flatMap(i => (i.id === id ? fn(i) ?? [] : i))])) })

// Range des affaires dans un bagage. Ce qui était prêt avant de tomber l'est de nouveau.
export function range(mien, ids, vers) {
  const but = bagagesDe(mien).find(b => b.id === vers), pris = [], reste = {}
  for (const k of LISTES) reste[k] = (mien[k] || []).filter(i => !ids.includes(i.id) || (pris.push(i), false))
  if (!but) return mien
  const poses = pris.map(({ pret, ...i }) => ({ qty: 1, category: 'autre', ...i, bag: vers, done: i.bag === SOL ? !!pret : !!i.done }))
  return { ...mien, ...reste, [but.type]: [...reste[but.type], ...poses] }
}
// Un bagage de plus. Chaque affaire garde sa place : rien ne passe tout seul dans le nouveau.
export function avecBagage(mien, b) {
  const l = bagagesDe(mien)
  return { ...mien, bagages: [...l, b], ...Object.fromEntries(LISTES.map(k => [k, (mien[k] || []).map(i => ({ ...i, bag: placeDe(l, i, k) }))])) }
}
export function sansBagage(mien, id) {
  const l = bagagesDe(mien), tombent = contenu(mien, id).map(i => i.id)
  const pose = i => (tombent.includes(i.id) ? { ...i, bag: SOL, pret: !!i.done, done: false } : { ...i, bag: placeDe(l, i, 'valise') })
  return { ...mien, bagages: l.filter(b => b.id !== id), valise: (mien.valise || []).map(pose), sac: (mien.sac || []).map(i => (tombent.includes(i.id) ? pose(i) : { ...i, bag: placeDe(l, i, 'sac') })) }
}
// « Annuler » : le bagage revient, avec ce qui est encore par terre. Ce qui a été rangé ailleurs entre-temps y reste.
export const remet = (mien, b, rang, ids) => {
  const l = bagagesDe(mien), rend = l => (l || []).map(({ pret, ...i }) => (i.bag === SOL && ids.includes(i.id) ? { ...i, bag: b.id, done: !!pret } : { ...i, ...(pret !== undefined && { pret }) }))
  return l.some(x => x.id === b.id) ? mien : { ...mien, bagages: [...l.slice(0, rang), b, ...l.slice(rang)], valise: rend(mien.valise), sac: rend(mien.sac) }
}

// ─── Où j'en suis ──────────────────────────────────────────────────────

export const sansValise = mien => !bagagesDe(mien).some(b => b.type === 'valise')
// Ce qui doit être prêt le jour du départ : la valise, et ce qui est par terre. Quand on part sans valise, c'est le sac à dos.
export const aEmporter = mien => [...(mien?.valise || []), ...(mien?.sac || []).filter(i => sansValise(mien) || i.bag === SOL)]

// « Ta valise est prête », « Tes sacs à dos sont à finir »… `de` : le prénom, pour les bagages d'un autre
const SUJETS = { valise: ['Ta valise', 'La valise de'], valises: ['Tes valises', 'Les valises de'], sac: ['Ton sac à dos', 'Le sac à dos de'], sacs: ['Tes sacs à dos', 'Les sacs à dos de'] }
const ETATS = {
  valise: { vide: 'est vide', finir: 'est à finir', presque: 'est presque prête', prete: 'est prête' }, valises: { vide: 'sont vides', finir: 'sont à finir', presque: 'sont presque prêtes', prete: 'sont prêtes' },
  sac: { vide: 'est vide', finir: 'est à finir', presque: 'est presque prêt', prete: 'est prêt' }, sacs: { vide: 'sont vides', finir: 'sont à finir', presque: 'sont presque prêts', prete: 'sont prêts' },
}
const DANS = { valise: 'dans ta valise', valises: 'dans tes valises', sac: 'dans ton sac à dos', sacs: 'dans tes sacs à dos' }
const FINIR = { valise: 'ta valise à finir', valises: 'tes valises à finir', sac: 'ton sac à dos à finir', sacs: 'tes sacs à dos à finir' }
const sorte = mien => { const l = bagagesDe(mien), type = sansValise(mien) ? 'sac' : 'valise'; return l.filter(b => b.type === type).length > 1 ? `${type}s` : type }
export const ditBagages = (mien, etat, de) => { const k = sorte(mien); return `${de ? `${SUJETS[k][1]} ${de}` : SUJETS[k][0]} ${ETATS[k][etat]}` }
export const dansMesBagages = mien => DANS[sorte(mien)]
export const bagagesAFinir = mien => FINIR[sorte(mien)]
