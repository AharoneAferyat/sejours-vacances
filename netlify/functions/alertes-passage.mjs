import { getStore } from '@netlify/blobs'
import { compteService, ouvre } from '../lib/base.mjs'
import { cles, envoieAlertes, fuseaux } from '../lib/alertes.mjs'

export const config = { schedule: '*/15 * * * *' }

export default async function handler() {
  const compte = compteService(), store = getStore({ name: 'alertes', consistency: 'strong' })
  if (!compte || !(await store.get('actif'))) return // personne n'a encore allumé les alertes
  const marque = { pose: async cle => (await store.setJSON(`envoi/${cle}`, { le: Date.now() }, { onlyIfNew: true })).modified }
  const memoire = { lit: () => store.get('programmes', { type: 'json' }), ecrit: v => store.setJSON('programmes', v) }
  const bilan = await envoieAlertes({ base: await ouvre(compte), paire: await cles(store), marque, memoire, zoneDe: fuseaux(store), fin: Date.now() + 22000 })
  if (bilan.vus) console.log('Alertes :', JSON.stringify(bilan))
}
