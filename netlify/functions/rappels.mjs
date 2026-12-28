import { getStore } from '@netlify/blobs'
import { compteService, ouvre } from '../lib/base.mjs'
import { courrierPret, facteur, envoieRappels } from '../lib/courrier.mjs'

// Deux passages en fin d'après-midi : le second rattrape ce que le premier n'a pas eu le temps d'envoyer.
export const config = { schedule: '0,20 16 * * *' } // heure UTC : 17 h à Paris l'hiver, 18 h l'été

export default async function handler() {
  const compte = compteService()
  if (!compte || !courrierPret()) return console.log('Rappels : adresse ou compte de service pas encore branché.')
  const store = getStore({ name: 'rappels', consistency: 'strong' })
  const marque = { pose: async cle => (await store.setJSON(cle, { le: Date.now() }, { onlyIfNew: true })).modified, retire: cle => store.delete(cle) }
  const poste = facteur()
  try { console.log('Rappels :', JSON.stringify(await envoieRappels({ base: await ouvre(compte), facteur: poste, marque, fin: Date.now() + 22000 }))) } finally { poste.ferme() }
}
