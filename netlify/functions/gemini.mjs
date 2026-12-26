import { connecte, DAILY_LIMIT, json, underDailyLimit, langueDe } from '../lib/base.mjs'
import { geminiKeys, lance } from '../lib/ia.mjs'

const MAX_PROMPT = 32000 // une question sur un séjour emporte ses notes

export default connecte(async (req, uid) => {
  if (!geminiKeys().length) return json({ error: 'SANS_CLE' }, 500)

  let prompt, langue
  try { ({ prompt, langue } = await req.json()) } catch { return json({ error: 'Invalid body' }, 400) }
  if (typeof prompt !== 'string' || !prompt.trim()) return json({ error: 'Missing prompt' }, 400)
  if (prompt.length > MAX_PROMPT) return json({ error: 'Demande trop longue.' }, 413)
  if (!(await underDailyLimit('ia', uid, DAILY_LIMIT))) return json({ error: 'LIMITE_JOUR' }, 429)

  return lance(req, uid, { type: 'recherche', prompt, langue: langueDe(langue) })
})
