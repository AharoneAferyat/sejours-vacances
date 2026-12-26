import { CONTENUS } from './contenus'
import { demandeIA } from './demandeIA'
import { panneIA } from './erreursIA'
import { REGIMES } from './regime'

const ERREURS = {
  RESEAU: 'Il faut du réseau pour traduire. Garde la photo et réessaie plus tard.',
  PAS_DE_TEXTE: 'Je ne vois pas de texte lisible. Reprends la photo de plus près, bien nette.',
  FICHIER: 'Ce fichier ne passe pas. Essaie avec une photo ou un PDF.', TROP_LOURD: 'Cette photo est trop lourde. Reprends-la en plus petit.',
}
export async function traduis(file) {
  const { prepareFichier } = await import('./importSejour')
  const { type, data } = await prepareFichier(file)
  const r = await demandeIA('import', { traduction: true, fichiers: [{ type, data }], exemple: 'traduction' })
  if (!r.ok) throw new Error(ERREURS[r.error] || panneIA(r.error))
  return r.traduction
}

const nu = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe')
const VIDES = new Set(['not', 'the', 'and', 'any', 'without', 'allergy', 'allergic', 'intolerant', 'never', 'too', 'much', 'all', 'with', 'raw', 'cooked', 'products', 'food', 'foods', 'free', 'pas', 'sans', 'les', 'des', 'aux', 'une', 'allergie', 'allergique', 'intolerance', 'intolerant', 'jamais', 'trop', 'peu', 'tout', 'tous', 'avec', 'cru', 'crus', 'cuit', 'cuits', 'produits', 'aliments'])
// « Pas de champignons, kiwi » donne champignon et kiwi
const mots = t => nu(t).split(/[^a-z]+/).filter(m => m.length > 2 && !VIDES.has(m)).map(m => m.replace(/[sx]$/, ''))

// Ce qui ne va pas dans un plat pour quelqu'un : comparé ici, sur l'appareil. Rien ne part vers l'IA.
export function aEviter(ligne, regime) {
  const c = ligne.contient || [], texte = nu(`${ligne.traduit} ${ligne.original} ${ligne.ingredients}`)
  // Un plat avec du porc est aussi un plat avec de la viande, même si l'IA ne l'a dit qu'une fois
  const touche = id => c.includes(id) || (id === 'viande' && c.includes('porc')) || (id === 'animal' && ['viande', 'porc', 'mer', 'lait', 'oeuf'].some(x => c.includes(x)))
  return [
    ...REGIMES.filter(([id]) => regime?.choix?.includes(id) && touche(id)).map(([id]) => CONTENUS[id]),
    ...new Set(mots(regime?.autre).filter(m => new RegExp(`\\b${m}`).test(texte))),
  ]
}
