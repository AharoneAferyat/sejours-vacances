import { getStore } from '@netlify/blobs'
import { json } from './limits.mjs'
import { askGemini, cause, POUR_CHERCHER, POUR_LIRE } from './gemini.mjs'
import { enLangue } from './langue.mjs'
import { lisPage } from './page.mjs'
import { promptTicket, trierTicket } from './ticket.mjs'
import { promptTraduction, trierTraduction } from './traduction.mjs'
import { promptAjout, promptSejour, trierAjout, trierSejour } from './sejour.mjs'

// L'IA peut mettre plus longtemps que ce que Netlify accepte pour une réponse directe (erreur 504).
// La demande est donc posée de côté, traitée par `ia-background`, et le site vient chercher le résultat avec `ia-suite`.
const travaux = () => getStore({ name: 'travaux-ia', consistency: 'strong' })
const PERIME = 60 * 60 * 1000
// L'heure au début du nom permet d'effacer les demandes abandonnées sans les lire
export const ID_TRAVAIL = /^\d{13}-[0-9a-f-]{36}$/

async function menage(store) {
  const { blobs } = await store.list()
  await Promise.all(blobs.filter(b => Date.now() - Number(b.key.split('/')[1]?.slice(0, 13)) > PERIME).map(b => store.delete(b.key)))
}

// Range la demande et lance le travail. Les fichiers restent au plus le temps du traitement.
export async function lance(req, uid, demande, store = travaux()) {
  const id = `${Date.now()}-${crypto.randomUUID()}`
  await store.setJSON(`demande/${id}`, demande)
  await store.setJSON(`etat/${id}`, { uid, etat: 'attente' })
  await Promise.allSettled([
    fetch(new URL('/.netlify/functions/ia-background', req.url), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }),
    menage(store),
  ])
  return json({ travail: id }, 202)
}

// La réponse de l'IA, triée, prête pour le site
export async function reponse({ type, prompt, source, fichiers = [], debut, sejour, langue }, temps) {
  if (type === 'recherche') {
    const { data, errors } = await askGemini({ models: POUR_CHERCHER, prompt: enLangue(prompt, langue), maxTokens: 8000, ...temps })
    return data ? { ok: true, data } : { error: cause(errors), attempts: errors }
  }
  if (type === 'ticket') {
    // Un ticket est court : les modèles rapides suffisent, et laissent les précis aux billets
    const { data, errors } = await askGemini({ models: POUR_CHERCHER, prompt: enLangue(promptTicket(source), langue), fichiers, maxTokens: 2000, ...temps })
    if (!data) return { error: cause(errors), attempts: errors }
    const ticket = trierTicket(data[0])
    return ticket ? { ok: true, ticket } : { error: 'PAS_UN_TICKET' }
  }
  if (type === 'traduction') {
    const { data, errors } = await askGemini({ models: POUR_CHERCHER, prompt: enLangue(promptTraduction(langue), langue), fichiers, maxTokens: 12000, ...temps })
    if (!data) return { error: cause(errors), attempts: errors }
    const traduction = trierTraduction(data[0])
    return traduction ? { ok: true, traduction } : { error: 'PAS_DE_TEXTE' }
  }
  const demande = (s, limites) => askGemini({
    models: POUR_LIRE, prompt: enLangue(sejour ? promptAjout({ ...s, sejour }) : promptSejour({ ...s, debut }), langue),
    fichiers, lirePage: s.liens.length > 0, maxTokens: 16000, ...temps, ...limites,
  })
  let { data, errors } = await demande(source, temps?.limite && source.liens.length ? { limite: Math.min(temps.limite, 110000) } : {})
  let pagesFermees = []
  // Google n'a pas pu ouvrir la page : on lit son texte nous-mêmes, sinon on garde les documents et le texte donnés
  if (!data && cause(errors) === 'PAGE') {
    const pages = await Promise.all(source.liens.map(async l => ({ l, t: await lisPage(l) })))
    pagesFermees = pages.filter(p => !p.t).map(p => p.l)
    const texte = [source.texte, ...pages.filter(p => p.t).map(p => `Page ${p.l}\n${p.t}`)].filter(Boolean).join('\n\n').slice(0, 60000)
    if (!texte && !fichiers.length) return { error: 'PAGE', attempts: errors }
    const deux = await demande({ ...source, liens: [], texte }, temps?.limite ? { limite: Math.min(temps.limite, 80000) } : {})
    data = deux.data; errors = deux.errors
  }
  if (!data) return { error: cause(errors), attempts: errors }
  const fini = r => ({ ok: true, ...r, ...(pagesFermees.length && { pagesFermees }) })
  if (sejour) {
    const ajout = trierAjout(data[0], sejour.activites.length)
    return ajout ? fini({ ajout }) : { error: 'RIEN' }
  }
  const lu = trierSejour(data[0])
  return lu ? fini({ sejour: lu }) : { error: 'PAS_UN_SEJOUR' }
}

// Traite une demande une seule fois, même si Netlify relance la fonction
export async function traite(id, temps, store = travaux()) {
  if (!ID_TRAVAIL.test(id || '')) return
  const suivi = await store.getWithMetadata(`etat/${id}`, { type: 'json' })
  if (suivi?.data?.etat !== 'attente') return
  const { modified } = await store.setJSON(`etat/${id}`, { ...suivi.data, etat: 'cours' }, { onlyIfMatch: suivi.etag })
  if (!modified) return
  let resultat
  try {
    resultat = await reponse(await store.get(`demande/${id}`, { type: 'json' }), temps)
  } catch (e) {
    console.log('[travail]', e.message)
    resultat = { error: 'OCCUPE' }
  }
  await store.setJSON(`etat/${id}`, { uid: suivi.data.uid, etat: 'fini', resultat })
  await store.delete(`demande/${id}`)
}

// Où en est la demande. Le résultat est effacé dès qu'il est remis.
export async function suite(id, uid, store = travaux()) {
  const suivi = ID_TRAVAIL.test(id || '') ? await store.get(`etat/${id}`, { type: 'json' }) : null
  if (!suivi || suivi.uid !== uid) return { error: 'PERDU' }
  if (suivi.etat !== 'fini') return { etat: suivi.etat }
  await store.delete(`etat/${id}`)
  return suivi.resultat
}
