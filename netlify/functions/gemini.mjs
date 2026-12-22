import { connectedUser, json, underDailyLimit } from '../lib/limits.mjs'

// Nombre de demandes à l'IA par personne et par jour
const DAILY_LIMIT = 30
const MAX_PROMPT = 12000

const MODELS = [
  { model: 'gemini-2.0-flash-lite', api: 'v1beta' },
  { model: 'gemini-2.0-flash',      api: 'v1beta' },
  { model: 'gemini-2.5-flash',      api: 'v1beta' },
]

const sleep = (ms) => new Promise(r => setTimeout(r, ms))

function extractAndParseJSON(raw) {
  // Extrait le texte de la réponse Gemini
  let data
  try { data = JSON.parse(raw) } catch { return null }
  const parts = data?.candidates?.[0]?.content?.parts || []
  let text = parts.map(p => p.text || '').join('').trim()
  
  // Nettoie les backticks markdown
  text = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim()
  
  // Trouve le début du JSON
  const arrStart = text.indexOf('[')
  const objStart = text.indexOf('{')
  let start = -1
  if (arrStart === -1) start = objStart
  else if (objStart === -1) start = arrStart
  else start = Math.min(arrStart, objStart)
  if (start === -1) return null
  
  text = text.slice(start)
  
  // Trouve la fin en comptant les brackets
  let depth = 0, end = -1, inStr = false, esc = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (esc) { esc = false; continue }
    if (c === '\\') { esc = true; continue }
    if (c === '"') { inStr = !inStr; continue }
    if (inStr) continue
    if (c === '[' || c === '{') depth++
    else if (c === ']' || c === '}') { depth--; if (depth === 0) { end = i; break } }
  }
  if (end !== -1) text = text.slice(0, end + 1)
  
  // Fixe virgules trailing
  text = text.replace(/,\s*([}\]])/g, '$1')
  
  try {
    const result = JSON.parse(text)
    return Array.isArray(result) ? result : [result]
  } catch { return null }
}

async function tryModel(model, api, key, prompt) {
  const url = `https://generativelanguage.googleapis.com/${api}/models/${model}:generateContent?key=${key}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 22000)

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 4000,
          // Désactive le thinking pour gemini-2.5 (évite de gaspiller les tokens)
          ...(model.includes('2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {})
        }
      })
    })
    clearTimeout(timer)
    const raw = await res.text()
    console.log(`[${model}] status=${res.status} len=${raw.length}`)

    if (res.status === 429) return { error: 'quota' }
    if (res.status === 503) return { error: 'overloaded' }
    if (res.status === 404) return { error: 'not_found' }
    if (!res.ok) return { error: `HTTP ${res.status}` }

    const parsed = extractAndParseJSON(raw)
    if (!parsed || parsed.length === 0) {
      console.log(`[${model}] parse failed, full raw: ${raw.slice(0, 800)}`)
      return { error: 'parse_failed' }
    }
    console.log(`[${model}] OK - ${parsed.length} items`)
    return { ok: true, parsed }
  } catch (e) {
    clearTimeout(timer)
    if (e.name === 'AbortError') return { error: 'timeout' }
    return { error: e.message }
  }
}

export default async function handler(req) {
  if (req.method !== 'POST') return json({ error: 'Method Not Allowed' }, 405)

  const uid = await connectedUser(req)
  if (!uid) return json({ error: 'Connecte-toi pour utiliser l\'IA.' }, 401)

  const keys = [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_2, process.env.GEMINI_API_KEY_3].filter(Boolean)
  if (!keys.length) return json({ error: 'No API key configured' }, 500)

  let prompt
  try { ({ prompt } = await req.json()) } catch { return json({ error: 'Invalid body' }, 400) }
  if (typeof prompt !== 'string' || !prompt.trim()) return json({ error: 'Missing prompt' }, 400)
  if (prompt.length > MAX_PROMPT) return json({ error: 'Demande trop longue.' }, 413)

  if (!(await underDailyLimit('ia', uid, DAILY_LIMIT))) return json({ error: 'LIMITE_JOUR' }, 429)

  const errors = []
  for (const { model, api } of MODELS) {
    for (const key of keys) {
      const result = await tryModel(model, api, key, prompt)
      if (result.ok) return json({ ok: true, data: result.parsed })
      errors.push(`${model}: ${result.error}`)
      if (result.error === 'not_found') break
      if (result.error === 'quota') continue
      if (['timeout', 'overloaded', 'parse_failed'].includes(result.error)) break
      await sleep(200)
    }
  }
  return json({ error: errors[errors.length - 1], attempts: errors }, 502)
}
