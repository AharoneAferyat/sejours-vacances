import { getStore } from '@netlify/blobs'
import { connectedUser, json, underDailyLimit } from '../lib/limits.mjs'
import { compteService, ouvre } from '../lib/google.mjs'
import { cles, pousse } from '../lib/alertes.mjs'

// GET : la clé publique dont le téléphone a besoin. POST : une alerte d'essai, sur ses propres appareils seulement.
export default async function handler(req) {
  const compte = compteService()
  if (!compte) return json({ pret: false })
  const store = getStore({ name: 'alertes', consistency: 'strong' }), paire = await cles(store)
  if (req.method === 'GET') return json({ pret: true, cle: paire.publicKey })
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405)
  const uid = await connectedUser(req)
  if (!uid) return json({ error: 'CONNEXION' }, 401)
  if (!(await underDailyLimit('alertes-essai', uid, 20))) return json({ envoye: false, limite: true })
  const base = await ouvre(compte), user = await base.lit(`users/${uid}`)
  await store.set('actif', '1') // à partir de là, le passage de chaque quart d'heure se met au travail
  const envoye = await pousse({ base, uid, user, paire, message: user?.langue === 'en' ? { titre: 'Alerts are on', texte: 'Wagon 9 will let you know before each departure.', cle: 'essai', langue: 'en' } : { titre: 'Les alertes sont branchées', texte: 'Wagon 9 te préviendra avant chaque départ.', cle: 'essai' } })
  return json({ envoye: envoye > 0 })
}
