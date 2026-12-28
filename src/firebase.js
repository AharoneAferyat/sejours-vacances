import { initializeApp } from 'firebase/app'
import { initializeFirestore, doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, onSnapshot, collection, query, where, persistentLocalCache, persistentMultipleTabManager, terminate, clearIndexedDbPersistence, runTransaction, writeBatch, arrayUnion, arrayRemove, increment, deleteField } from 'firebase/firestore'
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onIdTokenChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, sendEmailVerification, sendPasswordResetEmail, deleteUser, reauthenticateWithPopup, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth'
import { LANGUE } from './langue'
import { merge3, same } from './utils/base'
import { retire } from './utils/sejour'
import { protege, refusRobots, BLOQUE } from './utils/robots'

const firebaseConfig = {
  apiKey: "AIzaSyDQHZKkob_S1zXDjjuWPc_SefM9Fk7rhMg",
  authDomain: "sejours-vacances.firebaseapp.com",
  projectId: "sejours-vacances",
  storageBucket: "sejours-vacances.firebasestorage.app",
  messagingSenderId: "166826082299",
  appId: "1:166826082299:web:ea7921da567d17a3c8155e"
}

const app = initializeApp(firebaseConfig)
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  // Les séjours restent lisibles sans réseau
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})
export const auth = getAuth(app)
auth.languageCode = LANGUE

const tripRef = id => doc(db, 'trips', id)
const userRef = uid => doc(db, 'users', uid)
const cleanEmail = e => (e || '').trim().toLowerCase()

// ─── COMPTES ───────────────────────────────────────────────────────────────

const AUTH_ERRORS = {
  'auth/email-already-in-use': 'Un compte existe déjà avec cet e-mail. Connecte-toi plutôt.',
  'auth/invalid-email': "Cet e-mail n'a pas l'air valide.",
  'auth/weak-password': 'Choisis un mot de passe d\'au moins 8 caractères.',
  'auth/password-does-not-meet-requirements': 'Choisis un mot de passe plus long.',
  'auth/invalid-credential': 'E-mail ou mot de passe incorrect. Si tu as créé ton compte avec Google, utilise le bouton Google.',
  'auth/wrong-password': 'Mot de passe incorrect.',
  'auth/user-not-found': 'E-mail ou mot de passe incorrect.',
  'auth/too-many-requests': 'Trop d\'essais. Attends quelques minutes, ou change ton mot de passe.',
  'auth/network-request-failed': 'Pas de connexion internet. Réessaie dans un instant.',
  'auth/popup-blocked': 'Ton navigateur a bloqué la fenêtre Google. Autorise-la, puis réessaie.',
  'auth/popup-closed-by-user': 'La fenêtre Google a été fermée avant la fin.',
  'auth/cancelled-popup-request': 'La fenêtre Google a été fermée avant la fin.',
  'auth/operation-not-allowed': "L'inscription par e-mail n'est pas encore activée. Utilise le bouton Google.",
  'auth/unauthorized-domain': "Cette adresse n'est pas encore autorisée pour la connexion Google.",
}
// Chaque action renvoie { user } ou { error: 'message à afficher' }
async function attempt(action) {
  try { return { user: await action() } } catch (e) {
    console.error('Compte :', e.code || e)
    return { error: AUTH_ERRORS[e.code] || 'Ça n\'a pas marché. Réessaie dans un instant.' }
  }
}

export const signInWithGoogle = () => attempt(async () => (await signInWithPopup(auth, new GoogleAuthProvider())).user)

export const signUpWithEmail = (name, email, password) => attempt(async () => {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password)
  await updateProfile(user, { displayName: name.trim() })
  await user.getIdToken(true) // le prénom arrive dans l'appli sans recharger la page
  sendEmailVerification(user).catch(e => console.warn('E-mail de confirmation :', e.code))
  return user
})
export const signInWithEmail = (email, password) => attempt(async () => (await signInWithEmailAndPassword(auth, email.trim(), password)).user)
export const resetPassword = email => attempt(() => sendPasswordResetEmail(auth, email.trim()))
export const resendVerification = () => attempt(() => sendEmailVerification(auth.currentUser))
// En partant, on efface la copie des séjours gardée sur l'appareil : quelqu'un d'autre peut s'en servir
export async function signOutUser() {
  await signOut(auth)
  await effaceCopie()
}
async function effaceCopie() {
  try { await terminate(db); await clearIndexedDbPersistence(db) } catch (e) { console.warn('Copie locale :', e.code) }
  window.location.replace('/')
}

// Prévient à la connexion, à la déconnexion, et quand le compte change (prénom, e-mail confirmé)
export const onAuthChange = callback => onIdTokenChanged(auth, u => { if (u) protege(app); callback(u) })

// Après avoir cliqué sur le lien reçu par e-mail : met à jour le compte ouvert
export async function refreshAccount() {
  const user = auth.currentUser
  if (!user) return
  const before = user.emailVerified
  try { await user.reload(); if (auth.currentUser.emailVerified !== before) await auth.currentUser.getIdToken(true) } catch {}
}

// Ce que Google (ou l'inscription par e-mail) nous apprend sur le compte
export const accountInfo = u => ({
  photo: u.photoURL || null,
  provider: u.providerData.some(p => p.providerId === 'google.com') ? 'google' : 'email',
  accountCreatedAt: Date.parse(u.metadata.creationTime) || null,
  lastLoginAt: Date.parse(u.metadata.lastSignInTime) || null,
})

// Changer son prénom : dans le compte, puis dans la liste de chaque séjour
export async function changePrenom(uid, nom, tripIds) {
  await updateProfile(auth.currentUser, { displayName: nom })
  await auth.currentUser.getIdToken(true)
  await saveUser(uid, { name: nom })
  for (const id of tripIds) await runTransaction(db, async tx => {
    const l = (await tx.get(tripRef(id))).data()?.voyageurs || []
    if (l.some(v => v.uid === uid && v.name !== nom)) tx.update(tripRef(id), { voyageurs: l.map(v => (v.uid === uid ? { ...v, name: nom } : v)), updatedAt: Date.now() })
  })
}

export const usesPassword = () => !!auth.currentUser?.providerData.some(p => p.providerId === 'password')

// Supprime le compte, ses séjours, et le retire des séjours des autres
// `avant` : ce qu'il faut couper une fois le mot de passe vérifié (les alertes de cet appareil)
export const deleteAccount = (password, avant) => attempt(async () => {
  const user = auth.currentUser
  if (usesPassword()) await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
  else await reauthenticateWithPopup(user, new GoogleAuthProvider())
  await avant?.(user.uid)
  const mine = await getDocs(query(collection(db, 'trips'), where('memberUids', 'array-contains', user.uid)))
  for (const t of mine.docs) {
    await forgetPerson(t, user.uid)
  }
  await deleteDoc(userRef(user.uid))
  await deleteUser(user)
  await effaceCopie()
})

// ─── MES RÉGLAGES (séjour ouvert, notes) ───────────────────────────────────

export async function loadUser(uid) {
  const snap = await getDoc(userRef(uid))
  return snap.exists() ? snap.data() : null
}
export const saveUser = (uid, changes) => setDoc(userRef(uid), { ...changes, updatedAt: Date.now() }, { merge: true })
export const oublieAppareil = (uid, id) => updateDoc(userRef(uid), { [`alertes.${id}`]: deleteField() })

// ─── SÉJOURS (un document chacun, partagé entre ses membres) ───────────────

// Ces champs ont leurs propres actions, ou restent propres à chaque appareil
const NOT_CONTENT = new Set(['id', 'ownerUid', 'memberUids', 'invitedEmails', 'invitedDays', 'joinCode', 'activeVoyageurId', 'createdAt', 'updatedAt'])
export function tripContent(trip) {
  return Object.fromEntries(Object.entries(trip || {}).filter(([k, v]) => !NOT_CONTENT.has(k) && v !== undefined))
}

// Firebase refuse un séjour de plus de 1 Mo : où on en est, en pour cent (mesure approchée)
export const remplissage = trip => (trip ? Math.round(new Blob([JSON.stringify(tripContent(trip))]).size / 10485.76) : 0)

export function subscribeToTrips(uid, onTrips, onError) {
  return onSnapshot(query(collection(db, 'trips'), where('memberUids', 'array-contains', uid)),
    snap => onTrips(snap.docs.map(d => ({ ...d.data(), id: d.id }))), onError)
}

export const createTrip = (uid, trip) => setDoc(tripRef(trip.id), {
  ...tripContent(trip), ownerUid: uid, memberUids: [uid], invitedEmails: trip.invitedEmails || [],
  createdAt: Date.now(), updatedAt: Date.now(),
})

// N'enregistre que ce qui a changé, par-dessus la version la plus récente. Renvoie le contenu enregistré.
// `heure` marque cet envoi : on le reconnaît quand il revient par `subscribeToTrips`.
export function saveTrip(tripId, base, local, normalize, heure) {
  const b = tripContent(base), l = tripContent(local)
  return runTransaction(db, async tx => {
    const snap = await tx.get(tripRef(tripId))
    if (!snap.exists()) return
    const remote = tripContent(normalize({ ...snap.data(), id: tripId }))
    const merged = merge3(b, l, remote)
    const patch = {}
    for (const k of Object.keys(merged)) if (!same(merged[k], remote[k])) patch[k] = merged[k] ?? null
    if (Object.keys(patch).length) tx.update(tripRef(tripId), { ...patch, updatedAt: heure })
    return merged
  })
}

// ─── PARTIE PRIVÉE : trips/{id}/prives/{uid}, lisible par la personne seulement ─

const priveRef = (tripId, uid) => doc(db, 'trips', tripId, 'prives', uid)
export const subscribeToPrive = (tripId, uid, cb, onError) => onSnapshot(priveRef(tripId, uid), snap => {
  // Sans réseau et jamais lue ici : on ne sait pas ce qu'elle contient, donc on n'y écrit pas
  if (snap.exists() || !snap.metadata.fromCache) cb(snap.data() || {})
}, onError)
export const savePrive = (tripId, uid, changes) => setDoc(priveRef(tripId, uid), { ...changes, updatedAt: Date.now() }, { merge: true })
// Sans les nouvelles règles, l'effacement est refusé : il n'y a alors rien à effacer
const deletePrive = (tripId, uid) => deleteDoc(priveRef(tripId, uid)).catch(e => console.warn('Partie privée :', e.code))

export async function deleteTripCloud(tripId, uid) {
  const members = (await getDoc(tripRef(tripId))).data()?.memberUids || [uid]
  await Promise.all(members.map(m => deletePrive(tripId, m)))
  const [photos, links] = await Promise.all([
    getDocs(collection(db, 'trips', tripId, 'photos')),
    getDocs(query(collection(db, 'invites'), where('ownerUid', '==', uid))),
  ])
  const refs = [...photos.docs, ...links.docs.filter(d => d.data().tripId === tripId)].map(d => d.ref)
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db)
    refs.slice(i, i + 400).forEach(r => batch.delete(r))
    await batch.commit()
  }
  await deleteDoc(tripRef(tripId))
}

const deleteLinks = async (tripId, uid) => {
  const links = await getDocs(query(collection(db, 'invites'), where('ownerUid', '==', uid)))
  const siens = links.docs.filter(d => d.data().tripId === tripId)
  await Promise.all(siens.map(d => deleteDoc(d.ref)))
  return siens.length
}

// Une personne supprime son compte : le séjour continue pour les autres.
// Si elle l'organisait, le premier arrivé parmi les autres devient l'organisateur.
async function forgetPerson(snap, uid) {
  const trip = snap.data()
  const others = trip.memberUids.filter(m => m !== uid)
  if (!others.length) return deleteTripCloud(snap.id, uid)
  await updateDoc(snap.ref, { voyageurs: (trip.voyageurs || []).map(v => (v.uid === uid ? { id: v.id, name: v.name, ...(v.days && { days: v.days }) } : v)) })
  if (trip.ownerUid !== uid) return leaveTrip(snap.id, uid)
  await deletePrive(snap.id, uid)
  await deleteLinks(snap.id, uid)
  await updateDoc(snap.ref, { ownerUid: others[0], memberUids: arrayRemove(uid), updatedAt: Date.now() })
}

// Je quitte le séjour : mon nom sort de la liste, mais les comptes déjà notés restent justes
export async function quitteSejour(tripId, uid) {
  await runTransaction(db, async tx => {
    const t = (await tx.get(tripRef(tripId))).data(), moi = t.voyageurs?.find(v => v.uid === uid)
    if (moi) tx.update(tripRef(tripId), { ...retire(t, moi.id), updatedAt: Date.now() })
  })
  await leaveTrip(tripId, uid)
}

// Je confie le séjour à un autre voyageur, et je reste à bord. Mes liens d'invitation ne marchent plus.
export async function confieSejour(tripId, uid, nouveau) {
  await updateDoc(tripRef(tripId), { ownerUid: nouveau, updatedAt: Date.now() })
  await deleteLinks(tripId, uid).catch(e => console.warn('Liens :', e.code))
}

export async function leaveTrip(tripId, uid) {
  await deletePrive(tripId, uid)
  await updateDoc(tripRef(tripId), { memberUids: arrayRemove(uid), updatedAt: Date.now() })
}

// Anciennes données (tous les séjours dans le document de l'utilisateur) : un document par séjour.
// L'ancienne copie reste dans le document de l'utilisateur, au cas où.
export async function migrateOldTrips(uid, email, old) {
  for (const t of old.trips || []) {
    const id = `${t.id}_${uid.slice(0, 8)}`
    const photos = []
    const strip = days => (days || []).map(({ photos: list, ...day }) => {
      (list || []).forEach(p => photos.push({ dayId: day.id, data: typeof p === 'string' ? p : p.data, addedAt: p.addedAt || Date.now(), uid }))
      return day
    })
    const trip = { ...t, days: strip(t.days) }
    if (t.destinations) trip.destinations = t.destinations.map(d => ({ ...d, days: strip(d.days) }))
    trip.voyageurs = (t.voyageurs || []).map((v, i) => (i === 0 ? { ...v, uid } : { ...v, uid: null }))
    // Les amis déjà ajoutés avec leur e-mail retrouvent l'invitation dans leur compte
    const invitedEmails = [...new Set(trip.voyageurs.slice(1).map(v => cleanEmail(v.email)).filter(e => e && e !== cleanEmail(email)))].slice(0, 50)
    const exists = (await getDoc(tripRef(id))).exists()
    if (!exists) await createTrip(uid, { ...trip, id, invitedEmails })
    // Une reprise interrompue recommence ici sans renvoyer les photos déjà rangées
    for (const [i, p] of photos.entries()) {
      const ref = doc(db, 'trips', id, 'photos', `old_${i}`)
      if (p.data && !(await getDoc(ref)).exists()) await setDoc(ref, p)
    }
  }
  const activeTripId = old.activeTripId ? `${old.activeTripId}_${uid.slice(0, 8)}` : null
  await saveUser(uid, { migratedAt: Date.now(), activeTripId })
  return activeTripId
}

// ─── PHOTOS SOUVENIRS (rangées à part : un séjour ne doit pas dépasser 1 Mo) ─

export const subscribeToPhotos = (tripId, cb) => onSnapshot(collection(db, 'trips', tripId, 'photos'),
  snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.addedAt - b.addedAt)), e => console.warn('Photos :', e.code))
export const addPhoto = (tripId, uid, dayId, data) => setDoc(doc(collection(db, 'trips', tripId, 'photos')), { dayId, data, uid, addedAt: Date.now() })
export const removePhoto = (tripId, photoId) => deleteDoc(doc(db, 'trips', tripId, 'photos', photoId))

// ─── INVITATIONS ───────────────────────────────────────────────────────────

// Par e-mail : l'invitation apparaît dans le compte de la personne
// `days` : dates de présence, ou null pour tout le séjour
export const inviteEmail = (tripId, email, days = null) => runTransaction(db, async tx => {
  const e = cleanEmail(email)
  const others = ((await tx.get(tripRef(tripId))).data().invitedDays || []).filter(i => i.email !== e)
  tx.update(tripRef(tripId), { invitedEmails: arrayUnion(e), invitedDays: days ? [...others, { email: e, days }] : others, updatedAt: Date.now() })
})
export const invitedDaysOf = (trip, email) => trip.invitedDays?.find(i => i.email === cleanEmail(email))?.days || null
// Les e-mails du site sont-ils en service ? (adresse Gmail branchée sur Netlify)
let prets = null
export const mailsPrets = () => (prets ||= fetch('/.netlify/functions/invitation').then(r => r.json()).then(r => r.pret === true).catch(() => { prets = null; return false }))

// Demande au site d'envoyer l'invitation par e-mail. Renvoie 'envoye', 'limite' (assez d'envois pour aujourd'hui), ou true si aucun e-mail n'est parti.
export async function envoieInvitation(tripId, email, mot = '') {
  try {
    const r = await fetch('/.netlify/functions/invitation', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser.getIdToken()}` }, body: JSON.stringify({ sejour: tripId, email: cleanEmail(email), mot, langue: LANGUE }) })
    const { envoye, limite } = await r.json()
    return envoye === true ? 'envoye' : limite ? 'limite' : true
  } catch { return true }
}
export const uninviteEmail = (tripId, email) => runTransaction(db, async tx => {
  const e = cleanEmail(email), jours = (await tx.get(tripRef(tripId))).data().invitedDays || []
  tx.update(tripRef(tripId), { invitedEmails: arrayRemove(e), ...(jours.some(i => i.email === e) && { invitedDays: jours.filter(i => i.email !== e) }), updatedAt: Date.now() })
})
// Ses liens d'invitation l'auraient laissé revenir : ils sont tous coupés d'abord
export async function removeMember(tripId, uid, ownerUid) {
  const liens = await deleteLinks(tripId, ownerUid)
  await leaveTrip(tripId, uid)
  return liens
}

export function subscribeToInvitations(email, uid, cb) {
  return onSnapshot(query(collection(db, 'trips'), where('invitedEmails', 'array-contains', cleanEmail(email))),
    snap => cb(snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(t => !t.memberUids?.includes(uid))), e => { console.warn('Invitations :', e.code); cb([]) })
}
export const declineInvitation = (tripId, email) => updateDoc(tripRef(tripId), { invitedEmails: arrayRemove(cleanEmail(email)), updatedAt: Date.now() })

// Relie le nouveau membre à son voyageur (même e-mail), ou l'ajoute à la liste
function addMyself(tripId, me, days = null) {
  return runTransaction(db, async tx => {
    const snap = await tx.get(tripRef(tripId))
    const list = snap.data().voyageurs || [], anciens = snap.data().anciens || []
    if (list.some(v => v.uid === me.uid)) return
    const revenu = anciens.find(a => a.uid === me.uid) // de retour : il retrouve ses comptes
    const mine = list.findIndex(v => !v.uid && v.email && cleanEmail(v.email) === cleanEmail(me.email))
    const voyageurs = mine >= 0
      ? list.map((v, i) => (i === mine ? { ...v, uid: me.uid, ...(days && { days }) } : v))
      : [...list, { id: revenu?.id || 'v_' + Date.now(), name: me.name, email: me.email, uid: me.uid, ...(days && { days }) }]
    tx.update(tripRef(tripId), { voyageurs, ...(revenu && mine < 0 && { anciens: anciens.filter(a => a !== revenu) }), updatedAt: Date.now() })
  })
}

export async function acceptInvitation(trip, me) {
  await updateDoc(tripRef(trip.id), { memberUids: arrayUnion(me.uid), invitedEmails: arrayRemove(cleanEmail(me.email)), updatedAt: Date.now() })
  await addMyself(trip.id, me, invitedDaysOf(trip, me.email))
}

// Par lien, code ou QR code
export async function generateShareCode(uid, tripId, tripName = '', options = {}) {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 32 signes, sans O/0 ni I/1
  const code = 'SHR-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), n => letters[n % 32]).join('')
  await setDoc(doc(db, 'invites', code), {
    ownerUid: uid, tripId, tripName, createdAt: Date.now(), usedCount: 0,
    days: options.days || null,                                           // null = tout le séjour
    maxUses: options.maxUses || null,                                     // null = illimité
    expiresAt: options.expiresIn ? Date.now() + options.expiresIn : null, // null = jamais
  })
  return code
}

export async function validateShareCode(code) {
  protege(app)
  try {
    const snap = await getDoc(doc(db, 'invites', code))
    if (!snap.exists()) return { error: "Ce code n'existe pas ou a été supprimé. Demande un nouveau lien à ton ami." }
    const data = snap.data()
    if (data.expiresAt && Date.now() > data.expiresAt) return { error: 'Cette invitation a expiré. Demande un nouveau lien à ton ami.' }
    if (data.maxUses && data.usedCount >= data.maxUses) return { error: 'Cette invitation a déjà servi le nombre de fois prévu.' }
    return { ...data, code, valid: true }
  } catch (e) { return { error: refusRobots(e) ? BLOQUE : 'Vérification impossible. Réessaie dans un instant.' } }
}

export async function joinWithShareCode(invite, me) {
  const batch = writeBatch(db)
  batch.update(tripRef(invite.tripId), { memberUids: arrayUnion(me.uid), joinCode: invite.code, updatedAt: Date.now() })
  batch.update(doc(db, 'invites', invite.code), { usedCount: increment(1) })
  await batch.commit()
  await addMyself(invite.tripId, me, invite.days)
}

export async function getShareLinks(uid, tripId) {
  const snap = await getDocs(query(collection(db, 'invites'), where('ownerUid', '==', uid)))
  return snap.docs.map(d => ({ code: d.id, ...d.data() })).filter(d => d.tripId === tripId).sort((a, b) => b.createdAt - a.createdAt)
}
export const deleteShareLink = code => deleteDoc(doc(db, 'invites', code))

// ─── ADMINISTRATION ────────────────────────────────────────────────────────

// Tous les comptes, avec les séjours où chacun est (les siens et ceux où il est invité)
export async function getAllUsersWithTrips() {
  const [users, trips] = await Promise.all([getDocs(collection(db, 'users')), getDocs(collection(db, 'trips'))])
  const all = trips.docs.map(d => ({ ...d.data(), id: d.id }))
  return {
    trips: all,
    users: users.docs.map(d => {
      const u = d.data()
      return {
        uid: d.id, email: u.email || null, name: u.name || null, photo: u.photo || null, provider: u.provider || null,
        joinedAt: u.createdAt || null, lastLoginAt: u.lastLoginAt || null, updatedAt: u.updatedAt || 0,
        trips: all.filter(t => t.memberUids?.includes(d.id)), oldTrips: u.migratedAt ? [] : u.trips || [],
      }
    }).sort((a, b) => b.updatedAt - a.updatedAt),
  }
}

export async function adminDeleteUser(uid) {
  const mine = await getDocs(query(collection(db, 'trips'), where('memberUids', 'array-contains', uid)))
  for (const t of mine.docs) await forgetPerson(t, uid)
  await deleteDoc(userRef(uid))
}
