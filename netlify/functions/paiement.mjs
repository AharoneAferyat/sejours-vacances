import { connectedUser, json, underDailyLimit } from '../lib/limits.mjs'
import { compteService, ouvre } from '../lib/google.mjs'
import { coordonnees } from '../lib/paiement.mjs'

const PAR_JOUR = 60

// Donne le lien de paiement ou l'IBAN d'un voyageur, seulement à quelqu'un qui lui doit de l'argent dans ce séjour
export default async function handler(req) {
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405)
  const uid = await connectedUser(req)
  if (!uid) return json({ error: 'CONNEXION' }, 401)
  const compte = compteService()
  if (!compte) return json({ error: 'PAS_PRET' }, 503)
  const { sejour, vers } = await req.json().catch(() => ({}))
  if (!/^[\w-]{1,120}$/.test(sejour || '') || !/^[\w-]{1,120}$/.test(vers || '')) return json({ error: 'Invalid body' }, 400)
  if (!await underDailyLimit('paiement', uid, PAR_JOUR)) return json({ error: 'LIMITE' }, 429)
  const r = await coordonnees(await ouvre(compte), sejour, uid, vers)
  return r ? json(r, 200, { 'Cache-Control': 'no-store' }) : json({ error: 'INTERDIT' }, 403)
}
