import { auth } from '../firebase'
import { LANGUE } from '../langue'
import { avertir } from './dire'
import { BAGAGES_EXEMPLE, CONTROLE_EXEMPLE, dicteeExemple, exemple, IDEES_EXEMPLE, TICKET_EXEMPLE, TRADUCTION_EXEMPLE } from './exemple'

const pause = ms => new Promise(ok => setTimeout(ok, ms))
const appelle = async (url, options = {}) => {
  const r = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser?.getIdToken()}` } })
  try { return await r.json() } catch { return { error: `SERVEUR ${r.status}` } }
}

// Envoie une demande à l'IA, puis revient voir jusqu'à ce qu'elle ait fini. Renvoie { ok, ... } ou { error }.
export async function demandeIA(fonction, demande) {
  if (exemple.actif) {
    await pause(1200)
    if (!demande.exemple) return { error: 'EXEMPLE' }
    if (demande.exemple === 'ticket') return { ok: true, ticket: TICKET_EXEMPLE }
    if (demande.exemple === 'traduction') return { ok: true, traduction: TRADUCTION_EXEMPLE }
    if (demande.exemple === 'controle') return { ok: true, data: CONTROLE_EXEMPLE }
    avertir("Exemple de réponse. Dans ton séjour, l'IA cherche d'après ta demande.")
    return { ok: true, data: demande.exemple === 'bagages' ? BAGAGES_EXEMPLE : demande.exemple === 'dictee' ? dicteeExemple() : IDEES_EXEMPLE }
  }
  let r
  try { r = await appelle(`/.netlify/functions/${fonction}`, { method: 'POST', body: JSON.stringify({ ...demande, langue: LANGUE }) }) } catch { return { error: 'RESEAU' } }
  if (!r.travail) return r
  const url = `/.netlify/functions/ia-suite?id=${r.travail}`
  const debut = Date.now()
  let rates = 0, force = false
  while (Date.now() - debut < 220000) {
    await pause(Date.now() - debut < 20000 ? 1500 : 3000)
    // Toujours en attente après 12 s : le travail de fond n'a pas démarré, on demande une réponse directe
    const direct = !force && r.etat === 'attente' && Date.now() - debut > 12000
    try { r = await appelle(url, direct ? { method: 'POST' } : {}) } catch { r = { error: 'RESEAU' } }
    if (direct) force = true
    if (r.etat) { rates = 0; continue }
    // Une coupure de réseau ou de serveur ne fait pas perdre le travail en cours
    if (/^(RESEAU|SERVEUR)/.test(r.error) && ++rates < 5) { r = {}; continue }
    return r
  }
  return { error: r.etat === 'attente' ? 'FOND' : 'LENT' }
}
