import { connectedUser, json, underDailyLimit } from '../lib/limits.mjs'
import { compteService, ouvre } from '../lib/google.mjs'
import { courrierPret, facteur } from '../lib/courrier.mjs'
import { invitation, peutInviter } from '../lib/invitation.mjs'

const PAR_JOUR = 20

// Envoie l'invitation par e-mail. Tant que l'adresse du site n'est pas branchée, répond simplement que rien n'est parti.
export default async function handler(req) {
  // Le site demande si les e-mails sont en service, pour ne proposer que ce qui marche
  if (req.method === 'GET') return json({ pret: !!compteService() && courrierPret() })
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405)
  const uid = await connectedUser(req)
  if (!uid) return json({ error: 'CONNEXION' }, 401)
  const compte = compteService()
  if (!compte || !courrierPret()) return json({ envoye: false })
  const { sejour: id, email } = await req.json().catch(() => ({}))
  if (!/^[\w-]{1,120}$/.test(id || '') || typeof email !== 'string' || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) return json({ error: 'Invalid body' }, 400)
  const sejour = await (await ouvre(compte)).lit(`trips/${id}`)
  if (!peutInviter(sejour, uid, email)) return json({ error: 'INTERDIT' }, 403)
  // Une seule fois par jour vers la même adresse, et 20 invitations par jour et par personne
  if (!(await underDailyLimit('invitation', `${id}-${encodeURIComponent(email)}`, 1)) || !(await underDailyLimit('invitations', uid, PAR_JOUR))) return json({ envoye: false })
  const poste = facteur()
  try { await poste.envoie({ to: email, ...invitation(sejour, uid, email) }); return json({ envoye: true }) }
  catch (e) { console.warn('Invitation non partie :', e.code || e.message); return json({ envoye: false }) } finally { poste.ferme() }
}
