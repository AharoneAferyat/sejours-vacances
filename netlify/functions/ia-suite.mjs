import { connectedUser, json } from '../lib/limits.mjs'
import { suite, traite } from '../lib/travaux.mjs'

// Le site demande où en est l'IA. Avec POST, il demande de traiter tout de suite une demande restée en attente.
export default async function handler(req) {
  const uid = await connectedUser(req)
  if (!uid) return json({ error: 'CONNEXION' }, 401)
  const id = new URL(req.url).searchParams.get('id')
  let r = await suite(id, uid)
  if (req.method === 'POST' && r.etat === 'attente') {
    await traite(id, { attente: 20000, limite: 24000 })
    r = await suite(id, uid)
  }
  return json(r)
}
