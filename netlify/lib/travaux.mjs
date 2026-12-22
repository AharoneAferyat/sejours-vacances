import { getStore } from '@netlify/blobs'
import { json } from './limits.mjs'
import { askGemini, cause, POUR_CHERCHER, POUR_LIRE } from './gemini.mjs'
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
export async function reponse({ type, prompt, source, fichiers = [], debut, sejour }, temps) {
  if (type === 'recherche') {
    const { data, errors } = await askGemini({ models: POUR_CHERCHER, prompt, maxTokens: 8000, ...temps })
    return data ? { ok: true, data } : { error: cause(errors), attempts: errors }
  }
  const { data, errors } = await askGemini({
    models: POUR_LIRE, prompt: sejour ? promptAjout({ ...source, sejour }) : promptSejour({ ...source, debut }),
    fichiers, lirePage: source.liens.length > 0, maxTokens: 16000, ...temps,
  })
  if (!data) return { error: cause(errors), attempts: errors }
  if (sejour) {
    const ajout = trierAjout(data[0], sejour.activites.length)
    return ajout ? { ok: true, ajout } : { error: 'RIEN' }
  }
  const lu = trierSejour(data[0])
  return lu ? { ok: true, sejour: lu } : { error: 'PAS_UN_SEJOUR' }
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
