import { json, underDailyLimit } from '../lib/limits.mjs'
import { compteService, ouvre } from '../lib/google.mjs'
import { LIEN, pagePour } from '../lib/famille.mjs'

const PAR_JOUR = 300

// La page à lire pour la famille : sans compte, avec le lien secret donné par un voyageur
export default async function handler(req, context) {
  if (req.method !== 'GET') return json({ error: 'Method Not Allowed' }, 405)
  const compte = compteService()
  if (!compte) return json({ error: 'PAS_PRET' }, 503)
  const lien = LIEN.exec(new URL(req.url).searchParams.get('lien') || '')
  if (!lien) return json({ error: 'INCONNU' }, 404)
  // Une limite par adresse de connexion : on ne peut pas essayer des clés au hasard
  if (!await underDailyLimit('famille', (context?.ip || 'inconnue').replace(/[^\w.]/g, '_'), PAR_JOUR)) return json({ error: 'LIMITE' }, 429)
  const page = pagePour(await (await ouvre(compte)).lit(`trips/${lien[1]}`), lien[2], new Date().toISOString().slice(0, 10))
  return page ? json(page, 200, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }) : json({ error: 'INCONNU' }, 404)
}
