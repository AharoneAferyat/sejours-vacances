import { connectedUser, DAILY_LIMIT, json, underDailyLimit } from '../lib/limits.mjs'
import { askGemini, geminiKeys, POUR_CHERCHER } from '../lib/gemini.mjs'

const MAX_PROMPT = 12000

export default async function handler(req) {
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405)

  const uid = await connectedUser(req)
  if (!uid) return json({ error: 'Connecte-toi pour utiliser l\'IA.' }, 401)
  if (!geminiKeys().length) return json({ error: 'No API key configured' }, 500)

  let prompt
  try { ({ prompt } = await req.json()) } catch { return json({ error: 'Invalid body' }, 400) }
  if (typeof prompt !== 'string' || !prompt.trim()) return json({ error: 'Missing prompt' }, 400)
  if (prompt.length > MAX_PROMPT) return json({ error: 'Demande trop longue.' }, 413)
  if (!(await underDailyLimit('ia', uid, DAILY_LIMIT))) return json({ error: 'LIMITE_JOUR' }, 429)

  const { data, errors } = await askGemini({ models: POUR_CHERCHER, prompt })
  return data ? json({ ok: true, data }) : json({ error: errors.at(-1), attempts: errors }, 502)
}
