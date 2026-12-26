import { connectedUser, DAILY_LIMIT, json, underDailyLimit } from '../lib/limits.mjs'
import { geminiKeys } from '../lib/gemini.mjs'
import { trierContexte } from '../lib/sejour.mjs'
import { langueDe } from '../lib/langue.mjs'
import { lance } from '../lib/travaux.mjs'

const MAX_TEXTE = 40000
const MAX_LIENS = 5
const MAX_FICHIERS = 6
const MAX_OCTETS = 4_300_000 // Netlify refuse les demandes de plus de 6 Mo une fois encodées
const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

// Une adresse publique, ouverte par Google et jamais par notre serveur
function lienPublic(v) {
  try {
    const u = new URL(v)
    return ['http:', 'https:'].includes(u.protocol) && u.hostname.includes('.') && !u.username && v.length < 1500 ? u.href : null
  } catch { return null }
}

// Transforme des pages, billets ou textes en séjour, ou en ajouts à un séjour existant. Les fichiers sont effacés après lecture ; la personne relit avant d'enregistrer.
export default async function handler(req) {
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405)
  const uid = await connectedUser(req)
  if (!uid) return json({ error: 'CONNEXION' }, 401)
  if (!geminiKeys().length) return json({ error: 'SANS_CLE' }, 500)

  let body
  try { body = await req.json() } catch { return json({ error: 'Invalid body' }, 400) }
  const recus = Array.isArray(body?.liens) ? body.liens.map(String) : []
  const liens = recus.slice(0, MAX_LIENS).map(lienPublic)
  if (liens.includes(null)) return json({ error: 'LIEN' }, 400)
  const texte = typeof body?.texte === 'string' ? body.texte.trim() : ''
  if (texte.length > MAX_TEXTE) return json({ error: 'TROP_LONG' }, 413)
  const fichiers = Array.isArray(body?.fichiers) ? body.fichiers : []
  if (fichiers.length > MAX_FICHIERS || fichiers.some(f => !TYPES.includes(f?.type) || typeof f.data !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(f.data))) return json({ error: 'FICHIER' }, 400)
  if (fichiers.reduce((n, f) => n + f.data.length * 0.75, 0) > MAX_OCTETS) return json({ error: 'TROP_LOURD' }, 413)
  if (!liens.length && !texte && !fichiers.length) return json({ error: 'VIDE' }, 400)
  const jour = v => (/^20\d{2}-\d{2}-\d{2}$/.test(v) ? v : null)
  const debut = jour(body.debut)
  const sejour = body.sejour ? trierContexte(body.sejour) : null
  if (body.sejour && !sejour) return json({ error: 'Invalid body' }, 400)
  if ((body.ticket || body.traduction) && fichiers.length !== 1) return json({ error: 'FICHIER' }, 400)
  if (!(await underDailyLimit('ia', uid, DAILY_LIMIT))) return json({ error: 'LIMITE_JOUR' }, 429)

  const langue = langueDe(body.langue)
  if (body.ticket) return lance(req, uid, { type: 'ticket', source: { debut, fin: jour(body.fin) }, langue, fichiers: fichiers.map(({ type, data }) => ({ type, data })) })
  if (body.traduction) return lance(req, uid, { type: 'traduction', langue, fichiers: fichiers.map(({ type, data }) => ({ type, data })) })
  return lance(req, uid, { type: 'import', source: { liens, texte, fichiers: fichiers.length }, fichiers: fichiers.map(({ type, data }) => ({ type, data })), debut, sejour, langue })
}
