import { useState, useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { lisTexte, retiens } from './base'
import { saveUser, auth, oublieAppareil } from '../firebase'
import { toutCharge } from './plusTard'
import { OPTIONS } from '../options'

// Les alertes sur le téléphone : chaque appareil s'inscrit à part, dans users/{uid}.alertes

// ─── alertesTel ─────────────────────────────────────────────────────────

const CLE = 'q9_alertes'
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const installee = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
export const estIphone = iphone
const possible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

let serveur
export const alertesPretes = () => (serveur ||= fetch('/.netlify/functions/alertes').then(r => r.json()).then(r => (r.pret ? r.cle : '')).catch(() => { serveur = null; return '' }))

const lit = () => lisTexte(CLE), pose = v => retiens(CLE, v)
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
  try { await range(uid, await inscrit(cle)); pose(uid) } catch (e) { console.warn('Alertes :', e.message); return 'erreur' }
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
    pose('')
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

// « Installer Wagon 9 » : Chrome et Edge prêtent leur bouton, ailleurs on explique

// ─── installation ───────────────────────────────────────────────────────

let offre = null
const suivis = new Set()
const change = o => { offre = o; suivis.forEach(f => f(o)) }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); change(e) })
window.addEventListener('appinstalled', () => change(null))

export function useInstallation() {
  const [o, setO] = useState(offre)
  useEffect(() => { suivis.add(setO); setO(offre); return () => { suivis.delete(setO) } }, [])
  const installe = async () => { offre.prompt(); if ((await offre.userChoice).outcome === 'accepted') change(null) }
  return { faite: installee(), installe: o ? installe : null, appareil: estIphone() ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'ordinateur' }
}

// ─── horsLigne ──────────────────────────────────────────────────────────

// Le choix de la langue retarde le site : la page a parfois fini de charger avant
const apres = f => { if (document.readyState === 'complete') f(); else window.addEventListener('load', () => f()) }

// Installe la copie du site sur l'appareil, pour l'ouvrir sans réseau
export function installe() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return apres(toutCharge)
  const garde = async () => {
    await toutCharge() // les écrans à part doivent aussi s'ouvrir sans réseau
    try {
      await navigator.serviceWorker.register('/sw.js')
      const { active } = await navigator.serviceWorker.ready
      await document.fonts?.ready
      active?.postMessage({ garder: performance.getEntriesByType('resource').map(r => r.name).filter(n => /\/assets\/|fonts\.(googleapis|gstatic)\.com/.test(n)) })
    } catch (e) { console.warn('Copie hors connexion :', e.message) }
  }
  apres(garde)
}

export function useEnLigne() {
  const [la, setLa] = useState(navigator.onLine)
  useEffect(() => {
    const f = () => setLa(navigator.onLine)
    window.addEventListener('online', f); window.addEventListener('offline', f)
    return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f) }
  }, [])
  return la
}

// « Grands caractères » : tout le texte grandit, la mise en page reste la même.
// Chaque taille de texte est multipliée par `--texte` au moment de la construction du site (voir vite.config.js).

// ─── grand ──────────────────────────────────────────────────────────────

const CLE_GRAND = 'q9_grand'
export const estGrand = () => lisTexte(CLE_GRAND) === '1'
export function poseGrand(on) {
  retiens(CLE_GRAND, on && '1')
  document.documentElement.classList.toggle('q9-grand', on)
}
document.documentElement.classList.toggle('q9-grand', estGrand())

// ─── passage ────────────────────────────────────────────────────────────

const doux = OPTIONS.passages && 'startViewTransition' in document
document.documentElement.classList.toggle('q9-doux', doux)
document.documentElement.classList.toggle('q9-defile', OPTIONS.passages)

const menu = () => document.querySelector('.q9-voie')?.getBoundingClientRect()
let avant // où était le menu juste avant le passage

export const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Change d'écran en douceur : l'ancien part pendant que le nouveau arrive.
// `sens` : 'avant' ou 'retour' (les pages suivent le train), 'fondu' (l'une s'efface dans l'autre).
// Si le navigateur ne sait pas le faire, la nouvelle page glisse seulement à l'arrivée (`q9-glisse` dans appli.css).
export function passe(change, sens = 'fondu') {
  if (!doux || document.hidden || calme()) return change()
  const page = document.documentElement
  page.dataset.passage = sens
  page.toggleAttribute('data-gare', document.querySelector('.q9-appli .q9-hero')?.getBoundingClientRect().bottom > 160)
  avant = menu()
  const p = document.startViewTransition(() => flushSync(change))
  page.passage = p
  p.ready.catch(() => {}) // passage coupé par le suivant
  p.finished.finally(() => { if (page.passage === p) { delete page.dataset.passage; delete page.dataset.gare } })
}

// Le navigateur n'écoute pas la page pendant un passage. Un appui rapide sur un menu l'abrège, puis compte comme les autres.
// Seulement les menus : ailleurs, la page a bougé sous le doigt.
if (doux) window.addEventListener('click', e => {
  const page = document.documentElement
  if (!page.dataset.passage || e.target !== page) return
  const x = e.clientX, y = e.clientY, vu = avant
  page.passage.skipTransition()
  page.passage.updateCallbackDone.then(() => {
    const la = h => document.elementFromPoint(x, h)?.closest('.q9-voie button, .q9-barre button, .q9-exemple button')
    // Le menu n'est pas à la même hauteur sur chaque écran : un appui sur son ancienne place compte aussi
    const bouton = la(y) || (vu && y >= vu.top && y <= vu.bottom && menu() && la(y + menu().top - vu.top))
    if (bouton) bouton.click()
  })
}, true)

// Entrer dans le billet : il se détache de la page, grandit, puis sa photo s'efface devant le paysage du séjour.
// `depuis` : ce que la personne a touché. `change` : ouvre le séjour, une fois l'écran couvert.
export function entreBillet(depuis, { photo, nom }, change) {
  if (!OPTIONS.billet || !depuis?.getBoundingClientRect || !document.body.animate || document.hidden || calme()) return passe(change)
  const r = depuis.getBoundingClientRect(), L = window.innerWidth, H = window.innerHeight, l = Math.min(320, L * .8), h = l * .78
  const e = Object.assign(document.createElement('div'), { className: 'q9 q9-entree-billet', ariaHidden: 'true' })
  e.innerHTML = '<div class="q9-bande"><span>Billet de séjour</span><span>Wagon 9</span></div><img alt=""><strong></strong>'
  e.querySelector('img').src = photo; e.querySelector('strong').textContent = nom
  document.body.append(e)
  const cadre = (x, y, a, b, reste) => ({ left: `${x}px`, top: `${y}px`, width: `${a}px`, height: `${b}px`, ...reste })
  const va = e.animate([
    cadre(r.left, r.top, r.width, r.height, { opacity: 0, borderRadius: '16px', transform: 'none', easing: 'ease-out' }),
    { offset: .12, opacity: 1 },
    cadre((L - l) / 2, (H - h) / 2, l, h, { offset: .5, borderRadius: '18px', transform: 'rotate(-3deg)', easing: 'cubic-bezier(.6, 0, .2, 1)' }),
    cadre(0, 0, L, H, { opacity: 1, borderRadius: '0', transform: 'none' }),
  ], { duration: 820, fill: 'forwards' })
  // Une coupure (onglet caché, erreur) ne doit jamais laisser l'écran couvert
  let ouvert = false
  const ouvre = () => { if (ouvert) return; ouvert = true; clearTimeout(garde); e.style.pointerEvents = 'none'; try { flushSync(change); window.scrollTo(0, 0) } finally { const s = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease', fill: 'forwards' }); s.onfinish = s.oncancel = () => e.remove(); setTimeout(() => e.remove(), 900) } }
  const garde = setTimeout(ouvre, 1300)
  va.onfinish = va.oncancel = ouvre
}

// Va jusqu'à la ligne trouvée, une fois son écran affiché, et la montre un instant
export const montreBloc = id => document.getElementById(id)?.scrollIntoView({ behavior: calme() ? 'auto' : 'smooth' })
export function montreLigne(id, essais = 14) {
  const e = document.querySelector(`[data-ligne="${CSS.escape(id)}"]`)
  if (!e || !e.getClientRects().length) return essais > 0 && setTimeout(() => montreLigne(id, essais - 1), 120)
  e.scrollIntoView({ behavior: calme() ? 'auto' : 'smooth', block: 'center' })
  e.classList.add('q9-trouve')
  setTimeout(() => e.classList.remove('q9-trouve'), 3200)
}

// ─── incline ────────────────────────────────────────────────────────────

// Le billet penche vers la souris ou le doigt, comme un vrai bout de carton. À poser en `ref`.
export function useIncline() {
  const ref = useRef(null)
  useEffect(() => {
    const e = ref.current
    if (!e || !OPTIONS.incline || calme()) return
    const suit = p => {
      const r = e.getBoundingClientRect(), x = (p.clientX - r.left) / r.width - .5, y = (p.clientY - r.top) / r.height - .5
      e.classList.add('q9-tenu')
      e.style.setProperty('--ry', `${(Math.max(-.5, Math.min(.5, x)) * 14).toFixed(1)}deg`)
      e.style.setProperty('--rx', `${(Math.max(-.5, Math.min(.5, y)) * -10).toFixed(1)}deg`)
    }
    const lache = () => { e.classList.remove('q9-tenu'); e.style.removeProperty('--rx'); e.style.removeProperty('--ry') }
    // Au doigt, il se redresse quand on lève la main ou quand la page défile
    const leve = p => p.pointerType !== 'mouse' && lache()
    e.classList.add('q9-vif')
    const l = [['pointerdown', suit], ['pointermove', suit], ['pointerleave', lache], ['pointercancel', lache], ['pointerup', leve]]
    l.forEach(([n, f]) => e.addEventListener(n, f))
    return () => { l.forEach(([n, f]) => e.removeEventListener(n, f)); lache(); e.classList.remove('q9-vif') }
  }, [])
  return ref
}

// Une pluie de petits tickets, une seule fois, par-dessus la page. Elle ne gêne aucun appui.

// ─── fete ───────────────────────────────────────────────────────────────

const COULEURS = ['#ffc552', '#d13f1f', '#bfe0f3', '#8fe0b0', '#c3b1ff', '#fff']

export function pluieDeTickets(nombre = 46) {
  if (calme()) return
  document.querySelector('.q9-fete')?.remove()
  const boite = document.createElement('div'), entre = (a, b) => a + Math.random() * (b - a)
  boite.className = 'q9-fete'
  boite.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < nombre; i++) {
    const t = document.createElement('i')
    t.style.cssText = `left:${entre(0, 100)}%;color:${COULEURS[i % COULEURS.length]};--x:${entre(-90, 90)}px;--t:${entre(200, 900)}deg;--l:${entre(.75, 1.25)};animation-duration:${entre(2.4, 4)}s;animation-delay:${entre(0, .9)}s`
    boite.append(t)
  }
  document.body.append(boite)
  setTimeout(() => boite.remove(), 5200)
}
