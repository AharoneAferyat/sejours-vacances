// Allergies et régimes : { choix: [ids], autre: 'texte' }. Rangés dans le compte de la personne (users/{uid}.regime),
// et copiés sur son voyageur (`voyageur.regime`) seulement si elle veut le montrer au groupe.
export const REGIMES = [
  ['viande', 'Sans viande'], ['animal', 'Sans produit animal'], ['porc', 'Sans porc'], ['mer', 'Sans poisson ni fruits de mer'],
  ['gluten', 'Sans gluten'], ['lait', 'Sans lait'], ['oeuf', 'Sans œuf'], ['arachide', 'Allergie aux arachides'], ['noix', 'Allergie aux noix'], ['alcool', 'Sans alcool'],
]
export const videRegime = r => !r?.choix?.length && !r?.autre?.trim()
export const texteRegime = r => [...REGIMES.filter(([id]) => r?.choix?.includes(id)).map(([, t]) => t.toLowerCase()), r?.autre?.trim()].filter(Boolean).join(', ')
export const propreRegime = r => ({ choix: REGIMES.map(([id]) => id).filter(id => r?.choix?.includes(id)), autre: (r?.autre || '').trim().slice(0, 120) })
