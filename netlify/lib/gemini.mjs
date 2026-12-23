// Appels à Gemini, communs à la recherche d'activités et à la création d'un séjour depuis une page.
// Google arrête ses modèles régulièrement : liste à jour sur https://ai.google.dev/gemini-api/docs/deprecations
// Vérifié le 22/12/2026. Si un modèle est arrêté, saturé ou épuisé pour la journée, on passe au suivant.
const PRECIS = { model: 'gemini-helium', reflexion: 'low' }
const RAPIDE = { model: 'gemini-3.5-flash-lite' }
const SECOURS = { model: 'gemini-3.8-flash', reflexion: 'low' }
// Nom que Google fait pointer lui-même vers son dernier modèle Flash
const DERNIER = { model: 'gemini-flash-latest' }
const SECOURS_2 = { model: 'gemini-3.6-flash', reflexion: 'low' }
const RAPIDE_2 = { model: 'gemini-3.1-flash-lite' }
// Offre gratuite relevée le 23/12/2026, par jour : 20 demandes pour Helium, 3.8 et 3.6 Flash, 500 pour chaque Flash-Lite.
// Les modèles précis sont donc gardés pour lire les pages et les billets.
export const POUR_CHERCHER = [RAPIDE, RAPIDE_2, PRECIS, DERNIER]
export const POUR_LIRE = [PRECIS, SECOURS, SECOURS_2, RAPIDE, RAPIDE_2, DERNIER]

export const geminiKeys = () => [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_2, process.env.GEMINI_API_KEY_3].filter(Boolean)

export function extractAndParseJSON(raw) {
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

async function tryModel({ model, reflexion }, key, { prompt, fichiers, lirePage, maxTokens, attente }) {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(attente),
      body: JSON.stringify({
        contents: [{ parts: [...fichiers.map(f => ({ inline_data: { mime_type: f.type, data: f.data } })), { text: prompt }] }],
        // Google ouvre lui-même la page dont l'adresse est dans la demande
        ...(lirePage ? { tools: [{ url_context: {} }] } : {}),
        generationConfig: { maxOutputTokens: maxTokens, ...(reflexion ? { thinkingConfig: { thinkingLevel: reflexion } } : {}) },
      }),
    })
    const raw = await res.text()
    console.log(`[${model}] status=${res.status} len=${raw.length}`)
    // Problèmes de clé : changer de modèle n'y ferait rien, il faut intervenir dans Google AI Studio
    if (/VERIFICATION_REQUIRED/i.test(raw) && !res.ok) return { error: 'VERIFICATION' }
    if (res.status === 401 || res.status === 403 || (res.status === 400 && /api.?key/i.test(raw))) { console.log(`[${model}] ${raw.slice(0, 400)}`); return { error: 'CLE' } }
    if (res.status === 429) return { error: 'quota' }
    if (res.status === 503) return { error: 'overloaded' }
    if (res.status === 404) return { error: 'not_found' }
    if (!res.ok) { console.log(`[${model}] ${raw.slice(0, 400)}`); return { error: `HTTP ${res.status}` } }

    if (lirePage) {
      // Sans preuve que la page a été lue, la réponse serait inventée
      const c = JSON.parse(raw).candidates?.[0] || {}
      const pages = (c.url_context_metadata || c.urlContextMetadata || {})
      const lues = (pages.url_metadata || pages.urlMetadata || []).map(p => p.url_retrieval_status || p.urlRetrievalStatus)
      if (!lues.length || !lues.every(x => /SUCCESS$/.test(x))) { console.log(`[${model}] page : ${lues.join(', ') || 'pas ouverte'}`); return { error: 'page_illisible' } }
    }
    const parsed = extractAndParseJSON(raw)
    if (!parsed?.length) { console.log(`[${model}] réponse illisible`); return { error: 'parse_failed' } }
    return { parsed }
  } catch (e) {
    return { error: e.name === 'TimeoutError' ? 'timeout' : e.message }
  }
}

// Essaie les modèles puis les clés jusqu'à une bonne réponse. Netlify coupe tout à 60 s : on s'arrête avant.
export async function askGemini({ models, keys = geminiKeys(), prompt, fichiers = [], lirePage = false, maxTokens = 4000, attente = 22000, limite = 52000 }) {
  const debut = Date.now(), errors = []
  const refusees = new Set()
  for (const m of models) {
    for (const key of keys) {
      if (refusees.has(key)) continue
      const reste = limite - (Date.now() - debut)
      if (reste < 4000) return { errors }
      const result = await tryModel(m, key, { prompt, fichiers, lirePage, maxTokens, attente: Math.min(attente, reste) })
      if (result.parsed) return { data: result.parsed, errors }
      errors.push(`${m.model}: ${result.error}`)
      // Deux modèles n'ont pas pu ouvrir la page : insister userait le quota pour rien
      if (errors.filter(e => e.endsWith('page_illisible')).length > 1) return { errors }
      if (['CLE', 'VERIFICATION'].includes(result.error)) { refusees.add(key); continue }
      if (result.error !== 'quota' && !result.error.startsWith('HTTP')) break
    }
  }
  return { errors }
}

// La cause à montrer : d'abord ce qui demande une action, sinon une panne passagère
export function cause(errors) {
  const a = fin => errors.some(e => e.endsWith(': ' + fin))
  return a('page_illisible') ? 'PAGE' : a('VERIFICATION') ? 'VERIFICATION' : a('CLE') ? 'CLE' : errors.length && errors.every(e => e.endsWith(': quota')) ? 'QUOTA' : a('timeout') ? 'LENT' : 'OCCUPE'
}
