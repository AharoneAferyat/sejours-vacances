// Le visage d'un voyageur, rangé avec lui dans le séjour (voyageur.avatar) et dans son compte (users/{uid}.avatar)
export const COULEURS = { corail: ['#ff7450', '#bfe0f3', 'Corail'], jaune: ['#ffc552', '#dcd2ff', 'Jaune'], menthe: ['#6fcf97', '#ffd3c4', 'Menthe'], violet: ['#a98bf0', '#ffe6a3', 'Violet'], bleu: ['#2f78b7', '#ffd98a', 'Bleu'] } // pull, fond, nom
export const PEAUX = { soleil: ['#ffd58a', 'Jaune'], claire: ['#f6d0b1', 'Claire'], doree: ['#e0a677', 'Dorée'], brune: ['#b97a4b', 'Brune'], foncee: ['#7d4d2e', 'Foncée'] }
export const TEINTES = { noir: ['#1b1420', 'Noir'], brun: ['#6b3a20', 'Brun'], roux: ['#c4562b', 'Roux'], blond: ['#e2a03a', 'Blond'], gris: ['#c9c5d6', 'Gris'] }
export const COUPES = { court: 'Courts', long: 'Longs', chignon: 'Chignon', boucles: 'Bouclés', aucun: 'Aucun' }
export const CHAPEAUX = { bonnet: 'Bonnet', casquette: 'Casquette', paille: 'Chapeau de paille', aucun: 'Aucun' }
export const SACS = { marine: ['#1f4668', 'Bleu'], violet: ['#7b5bc4', 'Violet'], vert: ['#25764d', 'Vert'], aucun: ['', 'Aucun'] }

const CHOIX = { couleur: COULEURS, peau: PEAUX, coupe: COUPES, cheveux: TEINTES, chapeau: CHAPEAUX, sac: SACS }
const chiffre = t => [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 99991, 7)

// Tant que la personne n'a rien choisi : une tenue tirée de son prénom, toujours la même, avec une peau neutre
export function visageDe(v) {
  const n = chiffre((v?.name || '').trim().toLowerCase()), de = (l, d) => Object.keys(l)[Math.floor(n / d) % Object.keys(l).length], a = v?.avatar || {}
  const base = { couleur: de(COULEURS, 1), peau: 'soleil', coupe: de(COUPES, 5), cheveux: de(TEINTES, 25), chapeau: de(CHAPEAUX, 125), sac: de(SACS, 500) }
  const propre = Object.fromEntries(Object.entries(CHOIX).map(([k, l]) => [k, typeof a[k] === 'string' && Object.hasOwn(l, a[k]) ? a[k] : base[k]]))
  return { ...propre, barbe: a.barbe === true }
}
export const memeVisage = (a, b) => [...Object.keys(CHOIX), 'barbe'].every(k => (a?.[k] ?? null) === (b?.[k] ?? null))
