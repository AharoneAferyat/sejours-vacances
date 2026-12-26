// Les alertes sur le téléphone : chaque appareil s'inscrit à part, dans users/{uid}.alertes
import { auth, oublieAppareil, saveUser } from '../firebase'

const CLE = 'q9_alertes'
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const installee = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
export const estIphone = iphone
const possible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

let serveur
export const alertesPretes = () => (serveur ||= fetch('/.netlify/functions/alertes').then(r => r.json()).then(r => (r.pret ? r.cle : '')).catch(() => { serveur = null; return '' }))

const lit = () => { try { return localStorage.getItem(CLE) || '' } catch { return '' } }
const note = v => { try { v ? localStorage.setItem(CLE, v) : localStorage.removeItem(CLE) } catch {} }
const inscription = async () => (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) || null
const nomDe = async endpoint => 'a' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('')
const enOctets = b64 => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))

// 'installer' (iPhone pas encore installé), 'impossible', 'bloque', 'on' ou 'off'
export async function etatAlertes(uid) {
  if (!possible()) return iphone() && !installee() ? 'installer' : 'impossible'
  if (Notification.permission === 'denied') return 'bloque'
  return Notification.permission === 'granted' && lit() === uid && await inscription() ? 'on' : 'off'
}

async function range(uid, sub) {
  const { endpoint, keys } = sub.toJSON()
  await saveUser(uid, { alertes: { [await nomDe(endpoint)]: { endpoint, keys, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, le: Date.now() } } })
}
async function inscrit(cle) {
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  const memes = sub?.options?.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))) === btoa(String.fromCharCode(...enOctets(cle)))
  if (sub && !memes) { await sub.unsubscribe(); sub = null }
  return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: enOctets(cle) })
}

export async function allume(uid) {
  const cle = await alertesPretes()
  if (!cle) return 'erreur'
  if (await Notification.requestPermission() !== 'granted') return Notification.permission === 'denied' ? 'bloque' : 'off'
  try { await range(uid, await inscrit(cle)); note(uid) } catch (e) { console.warn('Alertes :', e.message); return 'erreur' }
  return 'on'
}
export async function essaie() {
  try { return await (await fetch('/.netlify/functions/alertes', { method: 'POST', headers: { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` } })).json() } catch { return { envoye: false } }
}
// Aussi à la déconnexion : le téléphone prêté à quelqu'un d'autre ne doit plus rien recevoir
export async function eteint(uid) {
  try {
    if (!possible()) return
    const sub = await inscription()
    note('')
    if (!sub) return
    const nom = await nomDe(sub.endpoint)
    await sub.unsubscribe()
    await Promise.race([oublieAppareil(uid, nom), new Promise(f => setTimeout(f, 2500))])
  } catch (e) { console.warn('Alertes :', e.message) }
}
// À chaque ouverture : le navigateur change parfois l'adresse de l'appareil sans prévenir
export async function entretient(uid) {
  try {
    if (!possible() || lit() !== uid || Notification.permission !== 'granted') return
    const cle = await alertesPretes()
    if (cle) await range(uid, await inscrit(cle))
  } catch (e) { console.warn('Alertes :', e.message) }
}
