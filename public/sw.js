// Garde le site sur l'appareil pour l'ouvrir sans réseau. Les séjours, eux, sont gardés par Firestore.
// Avec du réseau, la page vient toujours du serveur : une nouvelle version s'affiche tout de suite.
const SITE = 'q9-site-1', IMAGES = 'q9-images-1'
const FIXES = ['/favicon.svg', '/icone-180.png', '/icone-192.png', '/icone-512.png', '/manifest.webmanifest']

self.addEventListener('install', e => e.waitUntil(caches.open(SITE).then(c => c.addAll(['/', ...FIXES])).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== SITE && k !== IMAGES).map(k => caches.delete(k)))).then(() => self.clients.claim())))

// Une adresse disparue renvoie la page d'accueil : ne jamais la ranger à la place d'un fichier
const bonne = (req, r) => r && (r.type === 'opaque' || (r.ok && !(req.destination !== 'document' && (r.headers.get('content-type') || '').includes('text/html'))))
async function allege(nom, max) {
  const c = await caches.open(nom), l = (await c.keys()).filter(r => !FIXES.includes(new URL(r.url).pathname) && new URL(r.url).pathname !== '/')
  await Promise.all(l.slice(0, Math.max(0, l.length - max)).map(k => c.delete(k)))
}
async function range(nom, max, req, r) {
  if (bonne(req, r)) { await (await caches.open(nom)).put(req, r); await allege(nom, max) }
}
async function gardeDabord(e, nom, max) {
  const la = await caches.match(e.request, { ignoreVary: true })
  // Une photo rangée sans droit de copie ne peut pas servir à dessiner une image : on la redemande
  if (la && !(la.type === 'opaque' && e.request.mode === 'cors')) return la
  const r = await fetch(e.request)
  e.waitUntil(range(nom, max, e.request, r.clone()))
  return r
}
async function reseauDabord(e, cle, nom, max) {
  try {
    const r = await fetch(e.request, { signal: AbortSignal.timeout(6000) })
    if (r.ok) e.waitUntil(range(nom, max, cle, r.clone()))
    return r
  } catch (x) { const la = await caches.match(cle, { ignoreVary: true }); if (la) return la; throw x }
}

self.addEventListener('fetch', e => {
  const { request: q } = e, u = new URL(q.url), ici = u.origin === self.location.origin
  if (q.method !== 'GET' || q.headers.has('range')) return
  if (q.mode === 'navigate' && ici) return e.respondWith(reseauDabord(e, new Request('/'), SITE, 40))
  if (ici && (u.pathname.startsWith('/assets/') || FIXES.includes(u.pathname))) return e.respondWith(gardeDabord(e, SITE, 40))
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') return e.respondWith(gardeDabord(e, SITE, 40))
  if (ici && u.pathname === '/api/unsplash') return e.respondWith(reseauDabord(e, q, IMAGES, 40))
  if (u.hostname === 'images.unsplash.com') return e.respondWith(gardeDabord(e, IMAGES, 40))
})

// À la première visite, la page est déjà chargée : elle envoie la liste de ses fichiers
self.addEventListener('message', e => {
  if (!Array.isArray(e.data?.garder)) return
  e.waitUntil(caches.open(SITE).then(c => Promise.all(e.data.garder.slice(0, 40).map(async x => {
    const u = new URL(x, self.location.origin)
    if (!(u.origin === self.location.origin && u.pathname.startsWith('/assets/')) && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return
    if (await c.match(u.href, { ignoreVary: true })) return
    const q = new Request(u.href), r = await fetch(q).catch(() => null)
    if (bonne(q, r)) await c.put(q, r)
  }))))
})

// Les alertes : le message arrive déjà écrit par le serveur
self.addEventListener('push', e => {
  let m = {}
  try { m = e.data.json() } catch { /* message illisible : on montre quand même quelque chose, le navigateur l'exige */ }
  e.waitUntil(self.registration.showNotification(m.titre || 'Wagon 9', { body: m.texte || 'Du nouveau dans ton séjour.', icon: '/icone-192.png', tag: m.cle, lang: m.langue || 'fr', data: { sejour: m.sejour || '' } }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const { sejour } = e.notification.data || {}, page = sejour ? `/?sejour=${encodeURIComponent(sejour)}` : '/'
  e.waitUntil((async () => {
    const [la] = await self.clients.matchAll({ type: 'window' })
    if (!la) return self.clients.openWindow(page)
    await la.focus()
    if (sejour) la.postMessage({ ouvrir: sejour }) // sans recharger : ce qui est en train d'être écrit reste
  })())
})
