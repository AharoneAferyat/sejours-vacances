import { useRef, useState, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { calme } from '../utils/appareil'
import { simplifie } from '../utils/base'
import '../styles/bagage.css'

// « Couteau » et « 1 couteau », « Lunch box » et « Boîte type lunch box » : la même affaire, écrite autrement.
// Ils ne changent pas l'affaire

// ─── doublons ───────────────────────────────────────────────────────────

const VIDES = new Set('the an of for with and or some your my small big large pair pairs good de du des d la le les l un une en et ou pour contre a au aux avec type genre style petit petite petits petites grand grande grands grandes gros grosse bon bonne bonnes bons paire paires boite boites personnel personnelle personnels personnelles eventuellement si possible votre vos ton ta tes son sa ses mon ma mes'.split(' '))
// Une précision sur le modèle, jamais une autre affaire
const PRECISIONS = new Set('ecran total indice spf ips fps categorie cat protection minimum min maximum max haute bonne qualite obligatoire conseille conseillee recommande recommandee'.split(' '))
// Ceux-ci en font une autre affaire, même si le reste est pareil
const AUTRES = new Set('spare extra short long emergency rechange secours longue longues court courte courtes long longs supplementaire'.split(' '))

const mots = t => {
  const l = simplifie(t).replace(/\bt(?:ee)?[ -]?shirts?\b/g, 'tshirt').replace(/(\d+)\s*(?:litres?|l)\b/g, '$1l')
    .replace(/\b(?:gourdes? ou )?bouteilles? d eau\b|\bgourdes? ou bouteilles?(?: en)?(?: plastique)?\b/g, 'gourde').replace(/\bbaume a levres\b/g, 'stick a levres').replace(/\blampe frontale\b/g, 'frontale').replace(/\b(?:water|drinks?) bottles?\b/g, 'bottle').replace(/\b(?:head ?torch|head ?lamp)(e?s)?\b/g, 'headtorch').match(/[a-z0-9]+/g) || []
  const utiles = l.filter(m => !VIDES.has(m) && !/^\d+$/.test(m)).map(m => (m.length > 3 ? m.replace(/[sx]$/, '') : m))
  return [...new Set(utiles.filter((m, i) => !i || !PRECISIONS.has(m)))]
}
// L'affaire elle-même, et ce qui est ajouté derrière : « (protection des affaires) », « pour les salades »
const decoupe = t => {
  const s = simplifie(t), plus = [...s.matchAll(/\(([^)]*)\)/g)].map(m => m[1]), sans = s.replace(/\([^)]*\)/g, ' '), [nom, ...pour] = sans.split(/\s+(?:pour|contre|for|against)\s+/)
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

// Les affaires dessinées, dans une case de 80 sur 80 : le bas de l'objet est à 0, son milieu aussi.

// ─── objets ────────────────────────────────────────────────────────────

const N = '#1d1838', R = '#d13f1f', RC = '#ea6a45', RF = '#a82f14', B = '#2f7fc4', BF = '#1c5f98', BC = '#bfe0f3', J = '#ffc552', JF = '#e09f22', W = '#fff', V = '#3d8a68', VF = '#2a6a4f'

const DESSINS = {
  gourde: <><path d="M-16 -56H16V-8Q16 0 8 0H-8Q-16 0 -16 -8Z" fill={B} /><path d="M4 -56H16V-8Q16 0 8 0H4Z" fill={BF} /><rect x="-11" y="-72" width="22" height="17" rx="4" fill={J} /><path d="M-16 -36H16" stroke={BC} strokeWidth="5" /></>,
  bonnet: <><circle cy="-66" r="11" fill={B} /><path d="M-32 -16C-32 -72 32 -72 32 -16Z" fill={R} /><path d="M-14 -52L0 -38L14 -52" fill="none" stroke={J} strokeWidth="5" /><rect x="-36" y="-20" width="72" height="20" rx="8" fill={RF} /></>,
  chapeau: <><path d="M-22 -18C-22 -58 22 -58 22 -18Z" fill={J} /><path d="M-23 -26H23V-14H-23Z" fill={N} /><ellipse cy="-9" rx="40" ry="9" fill={JF} /></>,
  gants: <><path d="M-34 0V-34C-34 -62 -8 -62 -8 -36L-4 -44C2 -50 8 -42 4 -34L-6 -16V0Z" fill={B} /><rect x="-37" y="-13" width="34" height="13" rx="4" fill={W} /><path d="M6 0V-30C6 -58 34 -58 34 -30V0Z" fill={BF} /><rect x="3" y="-13" width="34" height="13" rx="4" fill={BC} /></>,
  veste: <><path d="M-22 -72H22L38 -44L28 -34L24 -40V0H-24V-40L-28 -34L-38 -44Z" fill={V} /><path d="M0 -68V0" stroke={VF} strokeWidth="5" /><path d="M-13 -72L0 -56L13 -72" fill="none" stroke={W} strokeWidth="5" /><path d="M-18 -20H-8M8 -20H18" stroke={VF} strokeWidth="5" /></>,
  pull: <><path d="M-20 -70H20L38 -44L28 -34L24 -40V0H-24V-40L-28 -34L-38 -44Z" fill={RC} /><path d="M-24 -30H24M-24 -18H24" stroke={W} strokeWidth="5" /><path d="M-11 -70Q0 -58 11 -70" fill="none" stroke={RF} strokeWidth="5" /></>,
  tshirt: <><path d="M-18 -66H18L38 -48L28 -36L22 -42V0H-22V-42L-28 -36L-38 -48Z" fill={W} stroke={N} strokeWidth="3" /><path d="M-11 -65Q0 -52 11 -65" fill="none" stroke={N} strokeWidth="3" /><circle cy="-26" r="10" fill={J} /></>,
  pantalon: <><path d="M-24 -74H24L30 0H6L0 -46L-6 0H-30Z" fill={BF} /><path d="M-24 -74H24V-64H-24Z" fill={N} /></>,
  chaussures: <><path d="M-36 0V-46H-12L-6 -26L24 -18Q36 -14 36 0Z" fill={RF} /><path d="M-38 -7H38V0H-38Z" fill={N} /><path d="M-14 -38L-4 -40M-10 -28L2 -30" stroke={J} strokeWidth="5" /></>,
  chaussettes: <><path d="M-26 -66H-4V-28L14 -12Q18 0 6 0H-8Q-26 -8 -26 -24Z" fill={J} /><path d="M-26 -66H-4V-54H-26ZM-26 -44H-4V-36H-26Z" fill={R} /></>,
  trousse: <><path d="M-16 -46V-58H16V-46" fill="none" stroke={N} strokeWidth="6" /><rect x="-36" y="-48" width="72" height="48" rx="10" fill={BC} /><path d="M-36 -34H36" stroke={N} strokeWidth="4" /><path d="M0 -26V-8M-9 -17H9" stroke={R} strokeWidth="6" /></>,
  creme: <><path d="M-18 -62H18L14 -14H-14Z" fill={J} /><rect x="-12" y="-14" width="24" height="14" rx="3" fill={N} /><circle cy="-40" r="9" fill={R} /></>,
  maillot: <><path d="M-34 -50H34L28 -6L4 -4L0 -22L-4 -4L-28 -6Z" fill={R} /><path d="M-34 -50H34V-38H-34Z" fill={W} /><circle cx="-16" cy="-24" r="4" fill={J} /><circle cx="17" cy="-26" r="4" fill={J} /></>,
  serviette: <><path d="M-34 -40H34V0H-34Z" fill={BC} /><path d="M-34 -40H34V-22H-34Z" fill={W} /><path d="M-34 -31H34M-34 -10H34" stroke={B} strokeWidth="5" /></>,
  livre: <><path d="M-24 -66H24V0H-24Z" fill={VF} /><path d="M-24 -66H-14V0H-24Z" fill={N} /><path d="M-4 -48H16M-4 -36H10" stroke={W} strokeWidth="5" /></>,
  appareil: <><path d="M-14 -52H14L18 -42H-18Z" fill={N} /><rect x="-36" y="-44" width="72" height="44" rx="8" fill={N} /><circle cy="-21" r="16" fill={BC} /><circle cy="-21" r="8" fill={BF} /><circle cx="25" cy="-34" r="4" fill={J} /></>,
  chargeur: <><rect x="-18" y="-44" width="36" height="32" rx="7" fill={W} stroke={N} strokeWidth="3" /><path d="M-8 -44V-58M8 -44V-58" stroke={N} strokeWidth="6" /><path d="M0 -12C0 6 30 4 30 -14V-26" fill="none" stroke={N} strokeWidth="4" /><path d="M3 -38L-6 -27H6L-3 -17" fill="none" stroke={R} strokeWidth="4" /></>,
  papiers: <><path d="M-24 -64H24V0H-24Z" fill={RF} /><circle cy="-36" r="13" fill="none" stroke={J} strokeWidth="4" /><path d="M-13 -36H13M-12 -12H12" stroke={J} strokeWidth="4" /></>,
  lunettes: <><path d="M-36 -34H36" stroke={N} strokeWidth="6" /><path d="M-34 -34H-4V-22Q-4 -8 -19 -8T-34 -22ZM4 -34H34V-22Q34 -8 19 -8T4 -22Z" fill={N} /><path d="M-28 -28L-20 -16M12 -28L20 -16" stroke={BC} strokeWidth="4" /></>,
  lampe: <><path d="M-36 -40Q0 -56 36 -40V-26Q0 -40 -36 -26Z" fill={B} /><rect x="-17" y="-48" width="34" height="30" rx="8" fill={N} /><circle cy="-33" r="10" fill={J} /></>,
  carte: <><path d="M-34 -58L-12 -50L12 -58L34 -50V-4L12 -12L-12 -4L-34 -12Z" fill={W} stroke={N} strokeWidth="3" /><path d="M-12 -50V-4M12 -58V-12" stroke={N} strokeWidth="2" /><path d="M-26 -22Q-10 -40 4 -26T26 -36" fill="none" stroke={R} strokeWidth="4" strokeDasharray="6 5" /></>,
  parapluie: <><path d="M-38 -34C-34 -84 34 -84 38 -34Q28 -44 19 -34Q10 -44 0 -34Q-10 -44 -19 -34Q-28 -44 -38 -34Z" fill={R} /><path d="M0 -36V-8Q0 0 9 0T17 -8" fill="none" stroke={N} strokeWidth="5" /></>,
  duvet: <><rect x="-40" y="-40" width="80" height="40" rx="20" fill={V} /><circle cx="-20" cy="-20" r="13" fill={W} /><circle cx="-20" cy="-20" r="6" fill={V} /><path d="M8 -40V0M26 -40V0" stroke={N} strokeWidth="6" /></>,
  batons: <><path d="M-12 0L-8 -78M12 0L8 -78" stroke={N} strokeWidth="5" /><path d="M-9 -78L-10 -58M9 -78L10 -58" stroke={R} strokeWidth="9" strokeLinecap="round" /><path d="M-18 -10H-6M6 -10H18" stroke={J} strokeWidth="5" /></>,
  encas: <><path d="M0 -46C-16 -58 -34 -46 -32 -26C-30 -8 -16 4 0 -3C16 4 30 -8 32 -26C34 -46 16 -58 0 -46Z" fill={R} /><path d="M0 -44Q0 -60 10 -66" fill="none" stroke={N} strokeWidth="5" /><path d="M4 -56Q18 -70 28 -58Q16 -48 4 -56Z" fill={V} /></>,
  secours: <><rect x="-34" y="-50" width="68" height="50" rx="9" fill={R} /><path d="M-12 -50V-60H12V-50" fill="none" stroke={RF} strokeWidth="6" /><circle cy="-25" r="17" fill={W} /><path d="M0 -36V-14M-11 -25H11" stroke={R} strokeWidth="7" /></>,
  billet: <><path d="M-38 -44H38V-30A8 8 0 0 0 38 -14V0H-38V-14A8 8 0 0 0 -38 -30Z" fill={W} stroke={N} strokeWidth="3" /><path d="M-38 -44H38V-34H-38Z" fill={R} /><path d="M-24 -20H8M-24 -10H0" stroke={N} strokeWidth="4" /></>,
  couteau: <><path d="M-6 -78Q14 -62 8 -34H-6Z" fill="#d9dde6" /><rect x="-9" y="-36" width="18" height="36" rx="7" fill={R} /><path d="M0 -26V-10" stroke={W} strokeWidth="4" /></>,
  jeu: <><path d="M-30 -54L4 -62L14 -10L-20 -2Z" fill={W} stroke={N} strokeWidth="3" /><path d="M-4 -58H32V0H-4Z" fill={W} stroke={N} strokeWidth="3" /><path d="M14 -20C2 -28 4 -40 14 -34C24 -40 26 -28 14 -20Z" fill={R} /></>,
}
// Le premier mot reconnu gagne : du plus précis au plus vague
const MOTS = [
  ['secours', /secours|pharmacie|pansement|medicament|doliprane|first.?aid|medic|pharmac|plaster|paracetamol|painkiller/], ['gourde', /gourde|bouteille|thermos|camelbak|poche a eau|bottle|flask/], ['lampe', /frontale|lampe|torch|head.?lamp|flashlight|lantern/], ['batons', /baton|\bpoles?\b|walking stick/],
  ['duvet', /duvet|sac de couchage|couchage|matelas|tapis de sol|plaid|sleeping bag|mattress|blanket/], ['bonnet', /bonnet|cagoule|beanie|woolly hat|warm hat|balaclava/], ['chapeau', /chapeau|casquette|\bbob\b|\bcap\b|\bhat\b/], ['gants', /\bgant|moufle|glove|mitten/], ['lunettes', /lunette|masque de ski|^masque|glasses|goggles/],
  ['chaussettes', /chaussette|collant|\bsocks?\b|tights/], ['chaussures', /chaussure|basket|botte|sandale|tong|chausson|crampon|shoe|\bboots?\b|trainers|sneaker|sandal|flip.?flop|slippers/], ['maillot', /maillot|bikini|swim|trunks/], ['parapluie', /parapluie|umbrella/], ['veste', /veste|manteau|coupe.?vent|k.?way|doudoune|anorak|imper|blouson|parka|jacket|\bcoat|raincoat|waterproof|wind(proof|breaker)/],
  ['pull', /pull|polaire|sweat|gilet|sous.?couche|jumper|sweater|hoodie|fleece|base.?layer|cardigan/], ['pantalon', /pantalon|jean|short|legging|jogging|pyjama|trouser|(?<!under)pants/], ['tshirt', /t.?shirt|chemise|debardeur|sous.?vetement|culotte|calecon|slip|tenue|robe|jupe|shirt|underwear|underpants|\bbra\b|dress|skirt|\btops?\b|clothes/], ['serviette', /serviette|drap|towel/],
  ['creme', /creme|solaire|stick|baume|gel|shampo|sun.?(cream|screen)|lotion|lip balm/], ['trousse', /trousse|toilette|brosse|dentifrice|savon|rasoir|wash.?bag|toiletr|tooth|\bsoap|razor|deodorant/], ['chargeur', /charge|batterie|cable|prise|adaptateur|telephone|ecouteur|batter|\bplug|adapt|phone|earbuds|power ?bank/], ['appareil', /photo|camera|gopro|jumelle|binocular/],
  ['papiers', /passeport|identite|papier|permis|carte vitale|carte bancaire|\bcb\b|passport|\bid\b|identity|driving licence|documents|bank card|insurance/], ['billet', /billet|reservation|forfait|ticket|argent|monnaie|booking|\bpass\b|money|\bcash/], ['jeu', /jeu|cartes a jouer|\buno\b|\bgames?\b|playing cards/], ['carte', /carte|plan|gps|trace|guide|boussole|\bmaps?\b|compass/], ['livre', /livre|roman|carnet|magazine|liseuse|\bbooks?\b|notebook|novel|kindle/],
  ['couteau', /couteau|opinel|couvert|knife|cutlery/], ['encas', /en.?cas|gouter|snack|pique|sandwich|fruit|barre|biscuit|nourriture|repas|lunch|picnic|\bfood|biscuit|apple|cereal/],
]
export const objetDe = texte => MOTS.find(([, r]) => r.test(simplifie(texte)))?.[0] || ''
export const chiffre = texte => [...simplifie(texte)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)

// Une affaire inconnue : une pochette, une boîte ou un baluchon, toujours le même pour le même nom
const TEINTES = [[B, BF], [RC, RF], [V, VF], [BC, B]]
function Paquet({ n }) {
  const [a, b] = TEINTES[n % 4]
  return [
    <><rect x="-32" y="-42" width="64" height="42" rx="8" fill={a} /><path d="M-32 -30H32" stroke={N} strokeWidth="4" /><rect x="16" y="-35" width="7" height="15" rx="3" fill={W} /></>,
    <><path d="M-30 -46H30V0H-30Z" fill={a} /><path d="M-34 -56H34V-40H-34Z" fill={b} /><path d="M0 -56V0" stroke={W} strokeWidth="6" /></>,
    <><path d="M-9 -48C-46 -40 -40 0 -14 0H14C40 0 46 -40 9 -48L18 -64H-18Z" fill={a} /><path d="M-13 -48H13" stroke={N} strokeWidth="6" strokeLinecap="round" /></>,
  ][n % 3]
}
export const Objet = ({ texte }) => { const o = objetDe(texte); return o ? DESSINS[o] : <Paquet n={chiffre(texte)} /> }

// ─── Bagage ────────────────────────────────────────────────────────────

// La valise et le sac à dos dessinés : ce qui est coché est dedans, et chaque affaire entre ou sort devant toi.
const ENTREES = ['saut', 'parachute', 'rebond', 'toupie', 'lancer'], SORTIES = ['bond', 'fusee', 'ballon', 'ressort']
const DUREE = { entre: 1500, sort: 1700, pose: 2300, jette: 1300, passe: 1900 }

// Valise : huit places, au fond puis devant. Sac : certaines affaires s'accrochent dehors, le reste entre par le haut.
const PLACES = [[98, 276, 1.15], [168, 274, 1.15], [236, 275, 1.15], [304, 276, 1.15], [80, 304, 1], [160, 306, 1], [240, 305, 1], [320, 304, 1]]
const DEHORS = { gourde: [331, 398, 1.45], duvet: [200, 102, 1.7], batons: [66, 404, 2.3], lampe: [200, 196, 1.1], carte: [200, 330, 1.15], lunettes: [200, 150, 1.25] }
const FOND = [200, 300, 1.05]
const PIED = { valise: [52, 424, 1], sac: [40, 420, 1] }

const dedans = l => l.filter(i => i.done && !i.consumed)

function placer(type, items, avant = {}) {
  const places = {}, pris = new Set()
  const garde = (id, p) => { places[id] = p; pris.add(p) }
  dedans(items).forEach(i => { if (avant[i.id] !== undefined && !pris.has(avant[i.id])) garde(i.id, avant[i.id]) })
  dedans(items).forEach(i => {
    if (places[i.id] !== undefined) return
    if (type === 'sac') { const o = objetDe(i.text); if (DEHORS[o] && !pris.has(o)) garde(i.id, o) } else {
      const p = PLACES.findIndex((_, n) => !pris.has(n))
      if (p >= 0) garde(i.id, p)
    }
  })
  return places
}
const lieu = (type, p) => (type === 'sac' ? DEHORS[p] : PLACES[p]) || FOND

// Compare deux listes : ce qui entre, sort, s'ajoute à côté, disparaît ou change de bagage
function mouvements(avant, apres, autreAvant, autreApres) {
  const l = []
  apres.forEach(i => {
    const x = avant.find(y => y.id === i.id), la = i.done && !i.consumed
    if (!x) { if (!autreAvant.some(y => pareil(y.text, i.text)) || autreApres.some(y => pareil(y.text, i.text))) l.push({ i, sorte: la ? 'entre' : 'pose' }) } else if ((x.done && !x.consumed) !== la) l.push({ i, sorte: la ? 'entre' : 'sort' })
  })
  avant.forEach(x => {
    if (apres.some(i => i.id === x.id)) return
    const passe = autreApres.some(y => !autreAvant.some(z => z.id === y.id) && pareil(y.text, x.text))
    l.push({ i: x, sorte: passe ? 'passe' : x.done && !x.consumed ? 'sort' : 'jette' })
  })
  return l
}

function Affaire({ m, x, y, e }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className={m ? `b-${m.sorte} b-${m.style}` : undefined} style={m ? { ...(m.retard && { animationDelay: `${m.retard}ms` }), ...(m.sorte === 'passe' && { '--vx': `${358 - x}px`, '--vy': `${345 - y}px` }) } : undefined}>
        {m?.style === 'parachute' && <g className="b-toile"><path d="M-52 -118C-48 -168 48 -168 52 -118Q36 -130 18 -118Q0 -130 -18 -118Q-36 -130 -52 -118Z" fill="#d13f1f" /><path d="M-50 -118L-6 -70M50 -118L6 -70M-18 -118L-3 -70M18 -118L3 -70" stroke="#1d1838" strokeWidth="2.5" /></g>}
        {m?.style === 'ballon' && <g><path d="M0 -76V-108" stroke="#1d1838" strokeWidth="3" /><ellipse cy="-138" rx="27" ry="32" fill="#d13f1f" /><path d="M-6 -104H6L0 -110Z" fill="#a82f14" /><path d="M-14 -150Q-10 -160 -2 -161" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></g>}
        {m?.style === 'fusee' && <path className="b-flamme" d="M-15 -2Q-20 26 0 48Q20 26 15 -2Z" fill="#ea6a45" />}
        <g transform={`scale(${e})`}><Objet texte={m ? m.texte : ''} /></g>
      </g>
    </g>
  )
}
const Posee = ({ i, p, type, m }) => { const [x, y, e] = lieu(type, p); return <Affaire m={m || { texte: i.text }} x={x} y={y} e={e} /> }

export const Valise = ({ derriere, devant }) => (
  <>
    <ellipse cx="200" cy="420" rx="176" ry="13" fill="#1d1838" opacity=".16" />
    <g className="b-couvercle">
      <rect x="40" y="84" width="320" height="200" rx="26" fill="#1c5f98" /><rect x="56" y="100" width="288" height="180" rx="16" fill="#bfe0f3" />
      <path d="M56 132L344 236M344 132L56 236" stroke="#2f7fc4" strokeWidth="7" /><circle cx="200" cy="184" r="13" fill="#ffc552" />
    </g>
    <path d="M44 262H356V320H44Z" fill="#1d1838" />
    <g className="b-contenu">{derriere}</g>
    <g className="b-dessus"><path d="M40 296V226Q40 200 66 200H334Q360 200 360 226V296Z" fill="#2f7fc4" /><path d="M160 200V182Q160 170 172 170H228Q240 170 240 182V200" fill="none" stroke="#1d1838" strokeWidth="11" /></g>
    <path d="M36 288H364V386Q364 414 336 414H64Q36 414 36 386Z" fill="#2f7fc4" /><path d="M36 288H364V302H36Z" fill="#1c5f98" />
    <path d="M92 302V414M308 302V414" stroke="#1c5f98" strokeWidth="14" /><rect x="80" y="284" width="24" height="30" rx="5" fill="#ffc552" /><rect x="296" y="284" width="24" height="30" rx="5" fill="#ffc552" />
    <g transform="rotate(-7 200 358)"><rect x="152" y="332" width="96" height="52" rx="8" fill="#fff" /><path d="M164 348H206M164 362H196" stroke="#1d1838" strokeWidth="5" /><rect x="214" y="342" width="24" height="30" rx="5" fill="#ffc552" /><text x="226" y="366" textAnchor="middle" fontSize="25" fontWeight="800" fontFamily="'Big Shoulders Display', Impact, sans-serif" fill="#1d1838">9</text></g>
    {devant}
  </>
)

export const Sac = ({ derriere, dehors, haut, devant, rabat }) => (
  <>
    <ellipse cx="200" cy="420" rx="150" ry="13" fill="#1d1838" opacity=".16" />
    <path d="M150 92C150 32 250 32 250 92" fill="none" stroke="#1d1838" strokeWidth="14" />
    {haut}
    <path d="M92 170C92 116 130 96 200 96C270 96 308 116 308 170V260H92Z" fill="#a82f14" /><ellipse cx="200" cy="164" rx="98" ry="40" fill="#1d1838" />
    {derriere}
    <path d="M92 164C110 200 290 200 308 164V372C308 402 290 416 262 416H138C110 416 92 402 92 372Z" fill="#d13f1f" /><path d="M280 190Q300 180 308 164V372C308 402 290 416 262 416H236C258 340 274 260 280 190Z" fill="#a82f14" />
    {dehors.carte}
    <rect x="122" y="286" width="156" height="106" rx="18" fill="#ea6a45" /><path d="M136 312H264" stroke="#1d1838" strokeWidth="5" /><path d="M250 312V332" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
    <g ref={rabat} className="b-rabat"><path d="M84 176C84 120 130 96 200 96C270 96 316 120 316 176C316 214 270 226 200 226C130 226 84 214 84 176Z" fill="#ea6a45" /><path d="M150 196V262M250 196V262" stroke="#1d1838" strokeWidth="12" /><rect x="138" y="244" width="24" height="22" rx="4" fill="#fff" /><rect x="238" y="244" width="24" height="22" rx="4" fill="#fff" />{dehors.lunettes}{dehors.lampe}</g>
    {dehors.batons}{dehors.gourde}
    <path d="M304 350H352V388Q352 402 338 402H304Z" fill="#8f260d" /><path d="M304 350H352V360H304Z" fill="#1d1838" />
    {dehors.batons && <path d="M46 340H98V352H46Z" fill="#1d1838" />}
    {devant}
  </>
)
// Le quai montre déjà les affaires qui sautent : pas besoin d'une deuxième scène
const quaiEnVue = () => { const r = document.querySelector('.q9-quai')?.getBoundingClientRect(); return !!r && r.bottom > 160 && r.top < window.innerHeight - 160 }
// L'autre bagage, en petit, qui vient chercher ce qu'on lui passe
const Voisin = ({ type }) => (
  <g className="b-voisin"><g transform="translate(286 296) scale(.36)">{type === 'valise' ? <Sac dehors={{}} /> : <Valise />}</g></g>
)

// `cle` : à qui est le bagage. Quand il change, on montre le nouveau sans rien animer.
export function Bagage({ type, items = [], autre = [], cle = '' }) {
  const vu = useRef({ cle, items, autre }), places = useRef(null), bloc = useRef(null), corps = useRef(null), rabat = useRef(null), tour = useRef(chiffre(cle) % 5), minuteries = useRef(new Set())
  if (!places.current) places.current = placer(type, items)
  const plein = items.length > 0 && items.every(i => i.done || i.consumed)
  const [bouge, setBouge] = useState([]), [visible, setVisible] = useState(true), [ferme, setFerme] = useState(plein)

  useEffect(() => {
    const oeil = new IntersectionObserver(l => setVisible(l.at(-1).intersectionRatio > .55), { threshold: [0, .55, 1], rootMargin: '-80px 0px -70px' })
    oeil.observe(bloc.current)
    const m = minuteries.current
    return () => { oeil.disconnect(); m.forEach(clearTimeout); m.clear() }
  }, [])
  // La valise se ferme quand tout est dedans, une fois la dernière affaire posée
  useEffect(() => {
    if (!plein) return setFerme(false)
    const id = setTimeout(() => setFerme(true), 1500)
    return () => clearTimeout(id)
  }, [plein])

  useLayoutEffect(() => {
    const a = vu.current, anciennes = places.current
    vu.current = { cle, items, autre }
    if (a.cle !== cle) { places.current = placer(type, items); setBouge([]); setFerme(plein); return }
    places.current = placer(type, items, anciennes)
    const l = mouvements(a.items, items, a.autre, autre)
    if (!l.length || calme()) return
    // Beaucoup d'un coup (une liste remplie par l'IA) : les premières suffisent
    const neufs = l.slice(0, 4).map(({ i, sorte }, n) => ({
      cle: `${i.id}-${Date.now()}`, id: i.id, texte: i.text, sorte, retard: n * 170,
      style: sorte === 'entre' ? ENTREES[tour.current++ % 5] : sorte === 'sort' ? SORTIES[tour.current++ % 4] : sorte,
      place: sorte === 'entre' ? places.current[i.id] : anciennes[i.id],
    }))
    setBouge(b => [...b.filter(m => !neufs.some(n => n.id === m.id)), ...neufs])
    neufs.forEach(m => {
      const apres = (t, f) => { const id = setTimeout(() => { minuteries.current.delete(id); f() }, t); minuteries.current.add(id) }
      apres(DUREE[m.sorte] + m.retard, () => setBouge(b => b.filter(x => x.cle !== m.cle)))
      if (m.sorte === 'entre') apres(m.retard + 880, () => corps.current?.animate([{ transform: 'none' }, { transform: 'scale(1.045, .94)' }, { transform: 'scale(.98, 1.03)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }))
    })
    if (type === 'sac' && neufs.some(m => ['entre', 'sort', 'passe'].includes(m.sorte) && m.place === undefined)) rabat.current?.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(-.45)', offset: .2 }, { transform: 'scaleY(-.45)', offset: .72 }, { transform: 'scaleY(1)' }], { duration: 1450, easing: 'ease-in-out' })
  }, [items, autre, cle])

  const rendu = second => {
    const la = dedans(items).filter(i => places.current[i.id] !== undefined), de = i => bouge.find(m => m.id === i.id && m.sorte === 'entre')
    const pose = i => <Posee key={i.id} i={i} p={places.current[i.id]} type={type} m={de(i)} />
    const seul = (m, x, y, e) => <Affaire key={m.cle} m={m} x={x} y={y} e={e} />
    const entrent = bouge.filter(m => m.sorte === 'entre' && m.place === undefined).map(m => seul(m, ...FOND))
    const partent = bouge.filter(m => m.sorte === 'sort' || m.sorte === 'passe').map(m => seul(m, ...lieu(type, m.place)))
    const pied = bouge.filter(m => m.sorte === 'pose' || m.sorte === 'jette').map(m => seul(m, ...PIED[type]))
    const voisin = bouge.some(m => m.sorte === 'passe') && <Voisin type={type} />
    const n = dedans(items).length, nom = type === 'valise' ? 'La valise' : 'Le sac à dos'
    return (
      <svg className={`q9-sac b-${type}${ferme && type === 'valise' && !bouge.length ? ' b-ferme' : ''}`} viewBox="0 0 400 440" {...(second ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `${nom} : ${n} affaire${n > 1 ? 's' : ''} sur ${items.length} dedans` })}>
        <g ref={second ? null : corps} className="b-corps">
          {type === 'valise'
            ? <Valise derriere={<>{[...la].sort((a, b) => places.current[a.id] - places.current[b.id]).map(pose)}{entrent}{partent}</>} devant={<>{voisin}{pied}</>} />
            : <Sac rabat={second ? null : rabat} derriere={<>{entrent}{partent.filter((_, k) => bouge.filter(m => m.sorte === 'sort' || m.sorte === 'passe')[k].place === undefined)}</>}
                haut={la.filter(i => places.current[i.id] === 'duvet').map(pose)}
                dehors={Object.fromEntries(la.filter(i => places.current[i.id] !== 'duvet').map(i => [places.current[i.id], pose(i)]))}
                devant={<>{partent.filter((_, k) => bouge.filter(m => m.sorte === 'sort' || m.sorte === 'passe')[k].place !== undefined)}{voisin}{pied}</>} />}
        </g>
      </svg>
    )
  }
  return (
    <div ref={bloc} className="q9-bagage-dessin">
      {rendu(false)}
      {/* La liste est longue : si le dessin est hors de vue, une petite copie vient jouer la scène dans un coin */}
      {/* Posée sur la page entière : dans la section, l'effet de défilement la décalerait hors de l'écran */}
      {!visible && !quaiEnVue() && bouge.length > 0 && createPortal(<div className="q9-bagage-coin" aria-hidden="true">{rendu(true)}</div>, document.body)}
    </div>
  )
}
