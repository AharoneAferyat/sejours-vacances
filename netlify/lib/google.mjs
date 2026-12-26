import { importPKCS8, SignJWT } from 'jose'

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
