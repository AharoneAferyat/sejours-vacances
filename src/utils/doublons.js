// « Couteau » et « 1 couteau », « Lunch box » et « Boîte type lunch box » : la même affaire, écrite autrement.
const simple = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/['’]/g, ' ')
// Ils ne changent pas l'affaire
const VIDES = new Set('the an of for with and or some your my small big large pair pairs good de du des d la le les l un une en et ou pour contre a au aux avec type genre style petit petite petits petites grand grande grands grandes gros grosse bon bonne bonnes bons paire paires boite boites personnel personnelle personnels personnelles eventuellement si possible votre vos ton ta tes son sa ses mon ma mes'.split(' '))
// Une précision sur le modèle, jamais une autre affaire
const PRECISIONS = new Set('ecran total indice spf ips fps categorie cat protection minimum min maximum max haute bonne qualite obligatoire conseille conseillee recommande recommandee'.split(' '))
// Ceux-ci en font une autre affaire, même si le reste est pareil
const AUTRES = new Set('spare extra short long emergency rechange secours longue longues court courte courtes long longs supplementaire'.split(' '))

const mots = t => {
  const l = simple(t).replace(/\bt(?:ee)?[ -]?shirts?\b/g, 'tshirt').replace(/(\d+)\s*(?:litres?|l)\b/g, '$1l')
    .replace(/\b(?:gourdes? ou )?bouteilles? d eau\b|\bgourdes? ou bouteilles?(?: en)?(?: plastique)?\b/g, 'gourde').replace(/\bbaume a levres\b/g, 'stick a levres').replace(/\blampe frontale\b/g, 'frontale').replace(/\b(?:water|drinks?) bottles?\b/g, 'bottle').replace(/\b(?:head ?torch|head ?lamp)(e?s)?\b/g, 'headtorch').match(/[a-z0-9]+/g) || []
  const utiles = l.filter(m => !VIDES.has(m) && !/^\d+$/.test(m)).map(m => (m.length > 3 ? m.replace(/[sx]$/, '') : m))
  return [...new Set(utiles.filter((m, i) => !i || !PRECISIONS.has(m)))]
}
// L'affaire elle-même, et ce qui est ajouté derrière : « (protection des affaires) », « pour les salades »
const decoupe = t => {
  const s = simple(t), plus = [...s.matchAll(/\(([^)]*)\)/g)].map(m => m[1]), sans = s.replace(/\([^)]*\)/g, ' '), [nom, ...pour] = sans.split(/\s+(?:pour|contre|for|against)\s+/)
  return { tout: mots(sans + ' ' + plus.join(' ')), nom: mots(nom), plus: mots([...plus, ...pour].join(' ')) }
}
const memes = (a, b) => a.length > 0 && a.length === b.length && a.every(m => b.includes(m))

// Sans aucun doute la même chose : on n'en garde qu'une sans demander
export function pareil(x, y) {
  const a = decoupe(x), b = decoupe(y)
  // Un nom d'un seul mot ne suffit pas quand il y a une précision : « Gants (ski) » n'est pas « Gants »
  return memes(a.tout, b.tout) || (memes(a.nom, b.nom) && a.nom.length > 1 && (!a.plus.length || !b.plus.length))
}
// Probablement la même chose : on demande
export function proche(x, y) {
  if (pareil(x, y)) return true
  const a = decoupe(x), b = decoupe(y), [court, long] = a.nom.length <= b.nom.length ? [a, b] : [b, a]
  if (!court.nom.length || court.nom[0] !== long.nom[0]) return false
  const enPlus = [...long.tout.filter(m => !court.tout.includes(m)), ...court.tout.filter(m => !long.tout.includes(m))]
  if (enPlus.some(m => AUTRES.has(m))) return false
  return (court.nom.length > 1 && court.nom.every(m => long.nom.includes(m))) || (memes(a.nom, b.nom) && (!a.plus.length || !b.plus.length))
}

// Une seule de chaque. `connues` : ce qui est déjà noté ailleurs. `texte` : comment lire le nom.
export function sansDoublon(liste, connues = [], texte = x => x) {
  const gardees = []
  for (const x of liste || []) if (!connues.some(c => pareil(c, texte(x))) && !gardees.some(g => pareil(texte(g), texte(x)))) gardees.push(x)
  return gardees
}

const nombre = t => +(/^\s*(\d+)/.exec(t || '')?.[1] || 1)

// Les paires à réunir dans la valise et le sac d'une personne : [{ a, b }], chacun { item, liste }. Celles déjà refusées n'y sont plus.
export function paires({ valise = [], sac = [] }) {
  const tout = [...valise.map(item => ({ item, liste: 'valise' })), ...sac.filter(i => !i.shared).map(item => ({ item, liste: 'sac' }))], pris = new Set(), l = []
  tout.forEach((a, i) => tout.slice(i + 1).forEach(b => {
    if (pris.has(a.item.id) || pris.has(b.item.id) || a.item.distinct?.includes(b.item.id) || b.item.distinct?.includes(a.item.id) || !proche(a.item.text, b.item.text)) return
    pris.add(b.item.id); l.push({ a, b })
  }))
  return l
}

// N'en garder qu'une : la première, sauf si l'autre en demande davantage. Cochée si l'une des deux l'était.
export function reunitAffaires(affaires, choix) {
  let { valise = [], sac = [] } = affaires
  for (const { a, b } of choix) {
    const listes = { valise, sac }, x = listes[a.liste].find(i => i.id === a.item.id), y = listes[b.liste].find(i => i.id === b.item.id)
    if (!x || !y) continue
    const garde = { ...x, text: nombre(y.text) > nombre(x.text) ? y.text : x.text, done: !!(x.done || y.done), ...((x.qty || y.qty) && { qty: Math.max(x.qty || 1, y.qty || 1) }), ...((x.essential || y.essential) && { essential: true }) }
    listes[b.liste] = listes[b.liste].filter(i => i.id !== y.id)
    listes[a.liste] = listes[a.liste].map(i => (i.id === x.id ? garde : i));
    ({ valise, sac } = listes)
  }
  return { ...affaires, valise, sac }
}
