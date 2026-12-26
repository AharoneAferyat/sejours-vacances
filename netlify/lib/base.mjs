import { importPKCS8, SignJWT, createRemoteJWKSet, jwtVerify } from 'jose'
import { getStore } from '@netlify/blobs'

// ─── google ────────────────────────────────────────────────────────────

// Lecture des séjours par le serveur, avec la clé de compte de service Firebase (variable FIREBASE_COMPTE sur Netlify).
export const PROJET = 'sejours-vacances'
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJET}/databases/(default)/documents`

export function compteService() {
  try { const c = JSON.parse(process.env.FIREBASE_COMPTE || ''); return c.client_email && c.private_key ? c : null } catch { return null }
}

async function jeton(compte) {
  const cle = await importPKCS8(compte.private_key, 'RS256')
  const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/identitytoolkit' })
    .setProtectedHeader({ alg: 'RS256' }).setIssuer(compte.client_email).setAudience('https://oauth2.googleapis.com/token').setIssuedAt().setExpirationTime('10m').sign(cle)
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) })
  if (!r.ok) throw new Error(`Compte de service refusé (${r.status})`)
  return (await r.json()).access_token
}

// Les valeurs de Firestore, en objets ordinaires
export const simple = v => {
  if (!v || 'nullValue' in v) return null
  if ('mapValue' in v) return champs(v.mapValue.fields)
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(simple)
  if ('integerValue' in v) return Number(v.integerValue)
  return Object.values(v)[0]
}
const champs = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, simple(v)]))
const doc = d => ({ ...champs(d.fields), id: d.name.split('/').pop() })

export async function ouvre(compte, { base = BASE, comptes = `https://identitytoolkit.googleapis.com/v1/projects/${PROJET}/accounts:lookup`, token } = {}) {
  const entetes = { Authorization: `Bearer ${token || await jeton(compte)}`, 'Content-Type': 'application/json' }
  const poste = async (url, corps) => {
    const r = await fetch(url, { method: 'POST', headers: entetes, body: JSON.stringify(corps) })
    if (!r.ok) throw new Error(`${new URL(url).pathname.split(':').pop()} : ${r.status}`)
    return r.json()
  }
  return {
    // Les séjours qui ne sont pas finis
    sejours: async (apres, avant) => (await poste(`${base}:runQuery`, { structuredQuery: {
      from: [{ collectionId: 'trips' }], where: { compositeFilter: { op: 'AND', filters: [['GREATER_THAN_OR_EQUAL', apres], ...(avant ? [['LESS_THAN_OR_EQUAL', avant]] : [])].map(([op, stringValue]) => ({ fieldFilter: { field: { fieldPath: 'endDate' }, op, value: { stringValue } } })) } }, limit: 3000,
    } })).filter(x => x.document).map(x => doc(x.document)),
    lit: async chemin => { const r = await fetch(`${base}/${chemin}`, { headers: entetes }); return r.ok ? doc(await r.json()) : null },
    // Retire un seul champ, sans toucher au reste
    efface: async (chemin, champ) => { await fetch(`${base}/${chemin}?updateMask.fieldPaths=${encodeURIComponent(champ)}&currentDocument.exists=true`, { method: 'PATCH', headers: entetes, body: JSON.stringify({ fields: {} }) }) },
    // L'adresse vient du compte, jamais du séjour : un voyageur ne peut pas faire écrire à quelqu'un d'autre
    adresses: async uids => {
      const l = new Map()
      for (let i = 0; i < uids.length; i += 100) for (const u of (await poste(comptes, { localId: uids.slice(i, i + 100) })).users || []) if (u.emailVerified && !u.disabled && u.email) l.set(u.localId, u.email)
      return l
    },
  }
}

// ─── langue ────────────────────────────────────────────────────────────

// Le site existe en français et en anglais. Ce que le serveur écrit suit la langue choisie par la personne (users/{uid}.langue).
export const langueDe = v => (v === 'en' ? 'en' : 'fr')
export const jour = (d, l) => new Date(d + 'T12:00:00Z').toLocaleDateString(l === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

// Les demandes à l'IA restent écrites en français : seule sa réponse change de langue
const ANGLAIS = `

IMPORTANT, this replaces any instruction above about the language: the person reads English. Write every text value meant to be read (titles, names of the trip, descriptions, tips, tasks, items, summaries, answers) in simple, natural British English. Keep the JSON keys exactly as given. Keep in French, exactly as listed above, every value that must be chosen from a list (type, categorie, difficulte, pour, genre, contient, joursArrivee, and so on). Keep place names, station names and references as written.`
export const enLangue = (prompt, l) => (l === 'en' ? prompt + ANGLAIS : prompt)

// ─── limits ────────────────────────────────────────────────────────────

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

// Une fonction réservée aux personnes connectées, appelée en POST : `suite` reçoit leur identifiant et ce qu'elles envoient
export const connecte = suite => async req => {
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405)
  const uid = await connectedUser(req)
  return uid ? suite(req, uid) : json({ error: 'CONNEXION' }, 401)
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
