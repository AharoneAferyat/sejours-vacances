import { connecte, json, underDailyLimit, compteService, ouvre } from '../lib/base.mjs'
import { coordonnees } from '../lib/groupe.mjs'

const PAR_JOUR = 60

// Donne le lien de paiement ou l'IBAN d'un voyageur, seulement à quelqu'un qui lui doit de l'argent dans ce séjour
export default connecte(async (req, uid) => {
  const compte = compteService()
  if (!compte) return json({ error: 'PAS_PRET' }, 503)
  const { sejour, vers } = await req.json().catch(() => ({}))
  if (!/^[\w-]{1,120}$/.test(sejour || '') || !/^[\w-]{1,120}$/.test(vers || '')) return json({ error: 'Invalid body' }, 400)
  if (!await underDailyLimit('paiement', uid, PAR_JOUR)) return json({ error: 'LIMITE' }, 429)
  const r = await coordonnees(await ouvre(compte), sejour, uid, vers)
  return r ? json(r, 200, { 'Cache-Control': 'no-store' }) : json({ error: 'INTERDIT' }, 403)
})
