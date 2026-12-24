import { createRemoteJWKSet, jwtVerify } from 'jose'
import { getStore } from '@netlify/blobs'

// Nombre de demandes à l'IA par personne et par jour, toutes fonctions confondues
export const DAILY_LIMIT = 30

const PROJECT = 'sejours-vacances'
const KEYS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'))

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

// Vérifie que la demande vient d'une personne connectée à Wagon 9. Renvoie son identifiant, ou null.
export async function connectedUser(req, keys = KEYS) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /i, '')
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT, algorithms: ['RS256'],
    })
    return payload.sub || null
  } catch { return null }
}

// Compte les demandes de chacun, jour par jour. Renvoie false quand la limite est atteinte.
export async function underDailyLimit(name, uid, limit, store = getStore({ name: 'limites', consistency: 'strong' })) {
  const key = `${name}/${new Date().toISOString().slice(0, 10)}/${uid}`
  // Deux demandes en même temps : on recommence si le compteur a bougé entre la lecture et l'écriture
  for (let attempt = 0; attempt < 5; attempt++) {
    const entry = await store.getWithMetadata(key, { type: 'json' })
    const count = entry?.data?.count || 0
    if (count >= limit) return false
    const { modified } = await store.setJSON(key, { count: count + 1 }, entry ? { onlyIfMatch: entry.etag } : { onlyIfNew: true })
    if (modified) return true
  }
  return false
}
