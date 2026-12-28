import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { retiens, getTodayStr, same, merge3 } from '../utils/base'
import { eteint } from '../utils/appareil'
import { avertir, brancheRetour } from '../utils/dire'
import { LANGUE } from '../langue'
import { OPTIONS } from '../options'
import { refusRobots } from '../utils/robots'
import { monChangement } from '../ecrans/Elements'
import { aDeplacer, avecPrive, MOI, separe, retire, verrouille, PROGRAMME } from '../utils/sejour'
import { onAuthChange, accountInfo, refreshAccount, savePrive, tripContent, createTrip, saveTrip, subscribeToPrive, loadUser, migrateOldTrips, saveUser, subscribeToTrips, subscribeToInvitations, signOutUser, deleteTripCloud, quitteSejour, inviteEmail, envoieInvitation, removeMember } from '../firebase'

// ─── useStore ───────────────────────────────────────────────────────────

const ADMIN_UIDS = ['lecSvR1xE5Ni17pngVfODqJ0XBs1']
const DEFAULT_VOYAGEUR_NAME = 'Moi'
// Le séjour à ouvrir tout seul : en cours ou à venir, puis sans date, puis le dernier passé. Jamais un séjour archivé.
// Archiver ne range le séjour que chez soi : archives = { séjour: true | false }. `t.archived` vient des anciennes versions.
const range = (t, archives) => archives?.[t.id] ?? !!t.archived
const aOuvrir = (trips, archives) => {
  const l = trips.filter(t => !range(t, archives)).sort((a, b) => (a.startDate || '9999').localeCompare(b.startDate || '9999'))
  return (l.find(t => (t.endDate || '') >= getTodayStr()) || l.find(t => !t.endDate) || l.at(-1))?.id || null
}

const EMPTY = { trips: [], activeTripId: null, archives: {} }

function makeVoyageurData() {
  return { valise: [], sac: [] }
}

function formatLabel(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  const wd = d.toLocaleDateString('fr-FR', { weekday: 'short' })
  const mo = d.toLocaleDateString('fr-FR', { month: 'short' })
  return `${wd.charAt(0).toUpperCase()+wd.slice(1)} ${d.getDate()} ${mo}`
}

function fixTrips(trips) {
  return trips.map(t => {
    const voyageurs = t.voyageurs || [{ id: 'v0', name: DEFAULT_VOYAGEUR_NAME }]
    const voyageurData = { ...(t.voyageurData || {}) }
    voyageurs.forEach(v => {
      if (!voyageurData[v.id]) voyageurData[v.id] = makeVoyageurData()
    })
    let days = t.days || []
    if (t.startDate && t.endDate) {
      const validDates = new Set()
      const s = new Date(t.startDate + 'T00:00:00')
      const e = new Date(t.endDate + 'T00:00:00')
      for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
        const y = d.getFullYear(), m = String(d.getMonth()+1).padStart(2,'0'), day = String(d.getDate()).padStart(2,'0')
        validDates.add(`${y}-${m}-${day}`)
      }
      const kept = days.filter(d => validDates.has(d.date))
      const keptDates = new Set(kept.map(d => d.date))
      const added = [...validDates].filter(d => !keptDates.has(d)).map(date => ({
        id: 'day_' + date.replace(/-/g,''), date, label: formatLabel(date),
        type: date === t.startDate || date === t.endDate ? 'voyage' : 'rando',
        validated: false, activities: []
      }))
      days = [...kept, ...added].sort((a, b) => a.date.localeCompare(b.date))
      days = days.map(d => ({ ...d, label: formatLabel(d.date) }))
    }
    return { ...t, days, voyageurs, voyageurData }
  })
}

export const fixTrip = t => fixTrips([t])[0]

// Ce qui n'a pas pu partir faute de réseau reste sur l'appareil, même si la page est fermée
const CLE = 'q9_attente'
function attente(uid, liste) {
  try { liste ? localStorage.setItem(CLE, JSON.stringify({ uid, liste })) : localStorage.removeItem(CLE) } catch (e) { console.warn('En attente :', e.message) }
}
function enAttente(uid) {
  try { const a = JSON.parse(localStorage.getItem(CLE) || 'null'); return a?.uid === uid ? a.liste : [] } catch { return [] }
}

export function useStore() {
  const [user, setUser] = useState(null) // { uid, email, name, emailVerified }
  const [authLoading, setAuthLoading] = useState(true)
  const [state, setState] = useState(EMPTY)
  const [visage, setVisage] = useState(null) // le mien, gardé dans mon compte
  const [habitudes, setHabitudes] = useState([]) // ma liste habituelle de bagages, gardée dans mon compte
  const [dataLoaded, setDataLoaded] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [invitations, setInvitations] = useState([])

  const current = useRef(EMPTY)      // l'état affiché, toujours à jour
  const received = useRef(new Map()) // la dernière version reçue de chaque séjour
  const enVol = useRef(new Map())    // séjours en cours d'envoi : { heure, envoye, revenu }
  const saving = useRef(null)
  const timer = useRef(null)

  const uid = user?.uid || null
  const isAdmin = ADMIN_UIDS.includes(uid)

  const apply = useCallback(next => { current.current = next; setState(next) }, [])

  // ─── COMPTE ───────────────────────────────────────────────────────────────
  useEffect(() => onAuthChange(u => {
    // Retenu pour ne pas montrer la page d'accueil publique aux habitués pendant la connexion
    retiens('q9_connecte', u && '1')
    setUser(u ? { uid: u.uid, email: u.email || '', name: u.displayName || '', emailVerified: u.emailVerified, ...accountInfo(u) } : null)
    setAuthLoading(false)
  }), [])

  // De retour sur le site après avoir cliqué sur le lien de confirmation
  useEffect(() => {
    if (!uid || user.emailVerified) return
    window.addEventListener('focus', refreshAccount)
    return () => window.removeEventListener('focus', refreshAccount)
  }, [uid, user?.emailVerified])

  const [prives, setPrives] = useState({}) // ma partie privée de chaque séjour, une fois lue
  const privesRef = useRef({})
  const [verrou, setVerrou] = useState(null) // false : les règles Firebase de la v7 ne sont pas publiées
  const rangePrive = useCallback((id, p) => {
    if (same(privesRef.current[id], p)) return
    privesRef.current = { ...privesRef.current, [id]: p }; setPrives(privesRef.current)
  }, [])
  const ecritPrive = useCallback((id, p) => {
    const avant = privesRef.current[id] || {}, change = Object.fromEntries(Object.entries(p).filter(([k, v]) => k !== 'updatedAt' && v !== undefined && !same(v, avant[k])))
    if (!Object.keys(change).length) return
    rangePrive(id, { ...avant, ...change })
    savePrive(id, uid, change).catch(e => { console.warn('Partie privée :', e.code); avertir("Ce changement n'a pas pu être enregistré dans ta partie privée. Réessaie.") })
  }, [uid, rangePrive])

  // ─── ENREGISTREMENT ───────────────────────────────────────────────────────
  const save = useCallback(async () => {
    if (!uid || saving.current) return
    const changed = current.current.trips.filter(t => !received.current.has(t.id) || !same(tripContent(received.current.get(t.id)), tripContent(t)))
    if (!changed.length) return setSaveError(false)
    setSyncing(true)
    saving.current = Promise.all(changed.map(t => {
      const base = received.current.get(t.id)
      if (!base) return createTrip(uid, t)
      const vol = { heure: Date.now(), envoye: tripContent(t), revenu: false }
      enVol.current.set(t.id, vol)
      return saveTrip(t.id, base, t, fixTrip, vol.heure).then(enregistre => {
        if (!enregistre || vol.revenu) return
        // Ce qui a bougé pendant l'envoi (une annulation, une case décochée) se compare à ce qu'on vient d'envoyer
        received.current.set(t.id, { ...(received.current.get(t.id) || base), ...enregistre, id: t.id })
        const s = current.current
        apply({ ...s, trips: s.trips.map(x => (x.id === t.id ? { ...x, ...merge3(vol.envoye, tripContent(x), enregistre) } : x)) })
      }).catch(e => {
        // Le programme a été verrouillé pendant ce changement (ou avant, sans réseau) : on garde le reste, qui repart tout seul
        const la = received.current.get(t.id)
        if (e.code !== 'permission-denied' || !verrouille(la, uid) || same(...[la, t].map(x => PROGRAMME.map(k => x[k] ?? null)))) throw e
        const s = current.current
        apply({ ...s, trips: s.trips.map(x => (x.id === t.id ? { ...x, ...Object.fromEntries(PROGRAMME.map(k => [k, la[k]])) } : x)) })
        avertir(`Le programme de « ${la.name} » est verrouillé : ton changement n'a pas été gardé.`)
      }).finally(() => enVol.current.delete(t.id))
    }))
    const garde = changed.map(t => ({ id: t.id, base: received.current.has(t.id) ? tripContent(received.current.get(t.id)) : null, local: tripContent(t) }))
    attente(uid, garde)
    let ok = true
    try { await saving.current } catch (e) { ok = false; console.warn('Enregistrement :', e.code || e) }
    if (ok) attente(uid, null)
    saving.current = null
    setSyncing(false)
    setSaveError(!ok)
    clearTimeout(timer.current)
    timer.current = setTimeout(save, ok ? 700 : 8000) // reprend ce qui a changé entre-temps, ou réessaie
  }, [uid, apply])

  const update = useCallback(updater => {
    const avant = current.current.trips
    apply(typeof updater === 'function' ? updater(current.current) : { ...current.current, ...updater })
    if (OPTIONS.nouveautes) monChangement(avant, current.current.trips)
    clearTimeout(timer.current)
    timer.current = setTimeout(save, 700)
  }, [apply, save])

  // « Annuler » : remet ce que l'action a enlevé, sans toucher à ce que les autres ont changé depuis
  useEffect(() => brancheRetour(action => {
    const { trips: avant, archives } = current.current, privesAvant = privesRef.current
    action()
    const apres = current.current.trips, privesApres = privesRef.current
    const touchesPrives = Object.keys(privesApres).filter(id => privesAvant[id] && !same(privesAvant[id], privesApres[id]))
    const touches = avant.filter(t => { const n = apres.find(x => x.id === t.id); return n && n !== t && !same(tripContent(n), tripContent(t)) })
    const rangement = archives !== current.current.archives
    if (!touches.length && !touchesPrives.length && !rangement) return null
    return () => { touchesPrives.forEach(id => ecritPrive(id, merge3(privesApres[id], privesAvant[id], privesRef.current[id]))); update(s => {
      const trips = s.trips.map(t => {
        const a = touches.find(x => x.id === t.id)
        return a ? { ...t, ...merge3(tripContent(apres.find(x => x.id === t.id)), tripContent(a), tripContent(t)) } : t
      })
      const l = rangement ? archives : s.archives
      return { ...s, trips, archives: l, activeTripId: garde(trips, s.activeTripId, l) }
    }) }
  }), [update, ecritPrive])

  // ─── PARTIE PRIVÉE ────────────────────────────────────────────────────────
  // Une écoute par séjour. Refusée tant que le séjour vient d'être créé ou que les règles ne sont pas publiées : on réessaie.
  const suivis = state.trips.map(t => t.id).sort().join()
  useEffect(() => {
    if (!uid || !suivis) return
    const arrets = suivis.split(',').map(id => {
      let stop = () => {}, minuteur, essais = 0
      const ecoute = () => {
        stop = subscribeToPrive(id, uid, p => {
          setVerrou(true)
          // Un champ ne disparaît jamais de cette fiche : s'il manque, c'est une réponse partie avant mon dernier envoi
          rangePrive(id, { ...privesRef.current[id], ...p })
        }, () => {
          if (++essais > 2 && received.current.has(id)) setVerrou(v => v ?? false)
          if (essais < 7) minuteur = setTimeout(ecoute, Math.min(30000, 1500 * essais))
        })
      }
      ecoute()
      return () => { clearTimeout(minuteur); stop() }
    })
    return () => arrets.forEach(f => f())
  }, [uid, suivis])

  // Mes dépenses et billets rangés avec le séjour (avant la v7, ou juste après sa création) partent dans ma partie privée
  useEffect(() => {
    for (const t of state.trips) if (prives[t.id] && received.current.has(t.id) && aDeplacer(t, uid)) { const v = avecPrive(t, prives[t.id], uid); updateTrip(t.id, { resas: v.resas, infoBlocks: v.infoBlocks, ...(v.courses && { courses: v.courses }), voyageurData: v.voyageurData }) }
  }, [state.trips, prives, uid])

  // Ne pas perdre la dernière modification en quittant la page
  useEffect(() => {
    const leaving = () => { if (document.visibilityState === 'hidden') save() }
    document.addEventListener('visibilitychange', leaving)
    window.addEventListener('online', save)
    return () => { document.removeEventListener('visibilitychange', leaving); window.removeEventListener('online', save) }
  }, [save])

  const quittes = useRef(new Set()) // séjours que j'ai supprimés ou quittés moi-même
  // Un séjour archivé ne reste affiché que si on vient de l'ouvrir soi-même
  const rouvert = useRef(null)
  const garde = (trips, id, archives = current.current.archives) => (trips.some(t => t.id === id && (!range(t, archives) || rouvert.current === id)) ? id : aOuvrir(trips, archives))

  // ─── CHARGEMENT ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return
    let stop = () => {}, cancelled = false
    received.current = new Map()
    rouvert.current = null
    privesRef.current = {}; setPrives({}); setVerrou(null)
    apply(EMPTY)
    setDataLoaded(false)
    setLoadError(false)

    const start = async () => {
      // Sans réseau, on continue avec la copie gardée sur l'appareil
      const mine = await loadUser(uid).catch(e => { if (e.code !== 'unavailable') throw e; return null })
      // Une alerte touchée ouvre le bon séjour
      let activeTripId = new URLSearchParams(window.location.search).get('sejour') || mine?.activeTripId || null
      if (mine?.trips?.length && !mine.migratedAt) activeTripId = await migrateOldTrips(uid, user.email, mine)
      if (mine || navigator.onLine) saveUser(uid, { email: user.email, name: user.name, photo: user.photo, provider: user.provider, langue: LANGUE, lastLoginAt: user.lastLoginAt, ...(mine?.createdAt ? {} : { createdAt: user.accountCreatedAt || Date.now() }) }).catch(e => console.warn('Compte :', e.code))
      if (cancelled) return
      apply({ ...EMPTY, activeTripId, archives: mine?.archives || {} }); setVisage(mine?.avatar || null); setHabitudes(mine?.habitudes || [])

      let reprise = enAttente(uid)
      stop = subscribeToTrips(uid, docs => {
        const s = current.current
        // Les changements faits sans réseau lors d'une visite précédente reviennent, puis partent
        const repris = reprise.filter(a => docs.some(d => d.id === a.id) || !a.base)
        if (repris.length) {
          reprise = reprise.filter(a => !repris.includes(a))
          s.trips = [...s.trips, ...repris.filter(a => !s.trips.some(t => t.id === a.id)).map(a => fixTrip({ ...a.local, id: a.id, ...(!a.base && { ownerUid: uid, memberUids: [uid], invitedEmails: [] }) }))]
          repris.forEach(a => { if (a.base) received.current.set(a.id, fixTrip({ ...a.base, id: a.id })) })
          clearTimeout(timer.current); timer.current = setTimeout(save, 700)
        }
        const incoming = docs.map(d => {
          const fresh = fixTrip(d)
          const mineNow = s.trips.find(t => t.id === d.id)
          // Notre propre envoi qui revient avant la fin de l'enregistrement : la base est ce qu'on a envoyé
          const vol = enVol.current.get(d.id)
          if (vol && d.updatedAt >= vol.heure) vol.revenu = true
          const base = vol?.revenu ? vol.envoye : received.current.get(d.id)
          const merged = mineNow ? { ...fresh, ...merge3(tripContent(base), tripContent(mineNow), tripContent(fresh)) } : fresh
          return { ...merged, activeVoyageurId: mineNow?.activeVoyageurId || fresh.voyageurs.find(v => v.uid === uid)?.id || fresh.voyageurs[0]?.id }
        })
        // Supprimé par son organisateur, ou j'en ai été retiré : on le dit, au lieu de le laisser disparaître sans un mot
        const perdus = s.trips.filter(t => received.current.has(t.id) && !quittes.current.has(t.id) && !docs.some(d => d.id === t.id))
        if (perdus.length) avertir(`${perdus.map(t => `« ${t.name} »`).join(', ')} : tu n'y as plus accès. L'organisateur l'a supprimé, ou t'en a retiré.`)
        // Un séjour tout juste créé ici n'est pas encore dans la liste reçue
        const notSentYet = s.trips.filter(t => !received.current.has(t.id) && !docs.some(d => d.id === t.id))
        received.current = new Map(docs.map(d => [d.id, fixTrip(d)]))
        const trips = [...incoming, ...notSentYet].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))
        apply({ ...s, trips, activeTripId: garde(trips, s.activeTripId) })
        setDataLoaded(true)
      }, e => { console.warn('Séjours :', e.code); setLoadError(refusRobots(e) ? 'robots' : e.code || 'inconnue') })
    }
    start().catch(e => { console.warn('Chargement :', e.code || e); if (!cancelled) setLoadError(refusRobots(e) ? 'robots' : e.code || 'inconnue') })
    return () => { cancelled = true; stop(); clearTimeout(timer.current) }
  }, [uid])

  // Invitations reçues : seulement si l'e-mail est confirmé
  useEffect(() => {
    setInvitations([])
    if (!uid || !user.emailVerified || !user.email) return
    return subscribeToInvitations(user.email, uid, setInvitations)
  }, [uid, user?.emailVerified, user?.email])

  // Le séjour ouvert et les séjours archivés restent personnels
  useEffect(() => {
    if (!uid || !dataLoaded) return
    const id = setTimeout(() => saveUser(uid, { activeTripId: state.activeTripId, ...(Object.keys(state.archives).length && { archives: state.archives }) }).catch(() => {}), 1200)
    return () => clearTimeout(id)
  }, [uid, dataLoaded, state.activeTripId, state.archives])

  const signOut = useCallback(async () => {
    await save()
    if (uid) await eteint(uid)
    await signOutUser()
    apply(EMPTY)
    setDataLoaded(false)
  }, [save, apply, uid])

  // ─── TRIPS ─────────────────────────────────────────────────────────────────
  const addTrip = useCallback((trip, modele, invitedEmails = []) => {
    const vid = 'v_' + Date.now()
    // Ce qui est « pour moi » dans le planning porte mon voyageur
    const aMoi = days => (days || []).map(d => ({ ...d, activities: (d.activities || []).map(a => (a.pour === MOI ? { ...a, pour: vid } : a)) }))
    const { monBudget, ...commun } = trip
    const fullTrip = {
      ...commun, days: aMoi(trip.days), ...(trip.destinations && { destinations: trip.destinations.map(d => ({ ...d, days: aMoi(d.days) })) }), expenses: (trip.expenses || []).map(e => ({ ...e, payerId: e.payerId || vid })),
      ownerUid: uid, memberUids: [uid], invitedEmails,
      voyageurs: [{ id: vid, name: user?.name?.split(' ')[0] || DEFAULT_VOYAGEUR_NAME, email: user?.email || null, uid }],
      activeVoyageurId: vid,
      resas: (trip.resas || []).map(r => (r.vid === MOI ? { ...r, vid } : r)),
      voyageurData: { [vid]: modele ? { valise: modele.valise, sac: modele.sac, ...(modele.bagages && { bagages: modele.bagages }), depenses: modele.depenses || [] } : makeVoyageurData() },
    }
    update(s => ({ ...s, trips: [...s.trips, fullTrip], activeTripId: fullTrip.id }))
  }, [update, uid, user])

  const updateTrip = useCallback((tripId, changes) => {
    // La modification est faite sur le séjour tel qu'on le voit, puis séparée
    const t0 = current.current.trips.find(t => t.id === tripId)
    if (!t0) return
    const p = privesRef.current[tripId], voulu = typeof changes === 'function' ? changes(avecPrive(t0, p, uid)) : changes
    const { commun: { archived, ...commun }, prive } = separe(voulu, t0, p, uid)
    if (archived) rouvert.current = null // archiver un séjour le referme
    if (prive) ecritPrive(tripId, { ...p, ...prive })
    update(s => {
      const trips = s.trips.map(t => t.id === tripId ? { ...t, ...commun } : t), archives = archived === undefined ? s.archives : { ...s.archives, [tripId]: archived }
      return { ...s, trips, archives, activeTripId: garde(trips, s.activeTripId, archives) }
    })
  }, [update, uid, ecritPrive])

  // L'organisateur supprime le séjour ; un invité le quitte seulement
  const deleteTrip = useCallback(async tripId => {
    const trip = current.current.trips.find(t => t.id === tripId)
    quittes.current.add(tripId)
    try {
      if (received.current.has(tripId)) await (trip.ownerUid === uid ? deleteTripCloud(tripId, uid) : quitteSejour(tripId, uid))
    } catch (e) { quittes.current.delete(tripId); console.warn('Suppression :', e.code); return avertir("Le séjour n'a pas pu être supprimé. Vérifie ta connexion et réessaie.") }
    received.current.delete(tripId)
    const remaining = current.current.trips.filter(t => t.id !== tripId)
    apply({ ...current.current, trips: remaining, activeTripId: garde(remaining, current.current.activeTripId) })
  }, [uid, apply])

  const setActiveTrip = useCallback((tripId) => {
    rouvert.current = tripId
    apply({ ...current.current, activeTripId: tripId })
  }, [apply])

  // ─── VOYAGEURS ─────────────────────────────────────────────────────────────
  // Avec un e-mail, la personne reçoit aussi l'invitation dans son compte
  const inviteToTrip = useCallback(async (tripId, email, days, mot) => {
    const e = email.trim().toLowerCase()
    try { await inviteEmail(tripId, e, days); return await envoieInvitation(tripId, e, mot) } catch (err) { console.warn('Invitation :', err.code); return false }
  }, [])

  const setActiveVoyageur = useCallback((tripId, vid) => {
    update(s => ({ ...s, trips: s.trips.map(t => t.id === tripId ? { ...t, activeVoyageurId: vid } : t) }))
  }, [update])

  // ─── COMPUTED ──────────────────────────────────────────────────────────────
  const trips = useMemo(() => state.trips.map(t => ({ ...avecPrive(t, prives[t.id], uid), archived: range(t, state.archives) })), [state.trips, state.archives, prives, uid])
  const activeTrip = trips.find(t => t.id === state.activeTripId) || null
  const tripVoyageurs = activeTrip?.voyageurs || []

  const activeVoyageurId = tripVoyageurs.some(v => v.id === activeTrip?.activeVoyageurId) ? activeTrip.activeVoyageurId : tripVoyageurs[0]?.id


  return {
    ...state, trips, verrou,
    uid, user, userEmail: user?.email || '', userDisplayName: user?.name || '',
    authLoading, dataLoaded, loadError, syncing, saveError, invitations,
    isAdmin, signOut,
    activeTrip, tripVoyageurs, activeVoyageurId,
    avatar: visage, setAvatar: a => { setVisage(a); saveUser(uid, { avatar: a }).catch(e => console.warn('Visage :', e.code)) },
    habitudes, poseHabitudes: l => {
      const avant = habitudes
      setHabitudes(l)
      saveUser(uid, { habitudes: l }).catch(e => { console.warn('Liste habituelle :', e.code); setHabitudes(avant); avertir(e.code === 'permission-denied' ? "Ta liste n'a pas été gardée : ça demande les dernières règles Firebase. L'administrateur du site doit les publier." : "Ta liste n'a pas pu être enregistrée. Réessaie.") })
    },
    addTrip, updateTrip, deleteTrip, setActiveTrip,
    inviteToTrip, setActiveVoyageur,
  }
}

// ─── useAdmin ───────────────────────────────────────────────────────────

// Un administrateur ne lit pas les parties privées : ce qu'il note va dans le séjour, visible par le groupe
const visible = c => ({
  ...c,
  ...(c.resas && { resas: c.resas.map(({ prive, ...r }) => r) }),
  ...(c.courses && { courses: c.courses.map(({ prive, ...x }) => x) }),
  ...(c.infoBlocks && { infoBlocks: c.infoBlocks.map(({ prive, ...b }) => b) }),
})

// Mode admin : les séjours d'une autre personne, suivis en direct, et enregistrés comme les siens (sans rien écraser)
export function useAdmin(onFini) {
  const [ouvert, setOuvert] = useState(null) // { uid, email, nom, tripId }
  const [trips, setTrips] = useState([])
  const vus = useRef([]), recus = useRef(new Map()), envoi = useRef(Promise.resolve()), attente = useRef(new Map())
  const montre = l => { vus.current = l; setTrips(l) }

  const uid = ouvert?.uid
  useEffect(() => {
    if (!uid) return
    recus.current = new Map(); montre([])
    return subscribeToTrips(uid, docs => {
      const l = docs.map(d => {
        const frais = fixTrip(d), ici = vus.current.find(t => t.id === d.id)
        return ici && attente.current.get(d.id) ? { ...frais, ...merge3(tripContent(recus.current.get(d.id)), tripContent(ici), tripContent(frais)) } : frais
      }).sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))
      recus.current = new Map(docs.map(d => [d.id, fixTrip(d)]))
      montre(l)
      setOuvert(o => (o && !l.some(t => t.id === o.tripId) ? (l.length ? { ...o, tripId: l[0].id } : (onFini(), null)) : o))
    }, e => { console.warn('Mode admin :', e.code); avertir('Impossible de charger les séjours de cette personne.'); setOuvert(null) })
  }, [uid])

  const modifie = useCallback((tripId, changes) => {
    const t = vus.current.find(x => x.id === tripId)
    if (!t) return
    const { monBudget, ...voulu } = visible(typeof changes === 'function' ? changes(t) : changes)
    if (monBudget !== undefined) voulu.budget = monBudget
    montre(vus.current.map(x => (x.id === tripId ? { ...x, ...voulu } : x)))
    attente.current.set(tripId, (attente.current.get(tripId) || 0) + 1)
    envoi.current = envoi.current.then(async () => {
      const base = recus.current.get(tripId), ici = vus.current.find(x => x.id === tripId)
      if (!base || !ici) return
      const fait = await saveTrip(tripId, base, ici, fixTrip, Date.now())
      if (fait) recus.current.set(tripId, { ...recus.current.get(tripId), ...fait, id: tripId })
    }).catch(e => {
      console.warn('Mode admin :', e.code || e)
      avertir("Ce changement n'a pas été enregistré. Vérifie ta connexion et réessaie.")
      const vrai = recus.current.get(tripId)
      if (vrai) montre(vus.current.map(x => (x.id === tripId ? vrai : x)))
    }).finally(() => attente.current.set(tripId, attente.current.get(tripId) - 1))
  }, [])

  // Son séjour à lui : effacé pour tous. Celui d'un autre : il en est retiré.
  const supprime = async tripId => {
    const t = vus.current.find(x => x.id === tripId)
    try {
      if (t.ownerUid === uid) await deleteTripCloud(tripId, uid)
      else {
        const v = t.voyageurs?.find(x => x.uid === uid)
        if (v) { modifie(tripId, x => retire(x, v.id)); await envoi.current }
        await removeMember(tripId, uid, t.ownerUid)
      }
    } catch (e) { console.warn('Mode admin :', e.code); avertir("Ça n'a pas marché. Réessaie dans un instant.") }
  }

  const trip = trips.find(t => t.id === ouvert?.tripId) || null
  return { actif: !!ouvert, uid, email: ouvert?.email, nom: ouvert?.nom, trips, trip, modifie, supprime, ouvre: setOuvert, choisit: tripId => setOuvert(o => ({ ...o, tripId })), quitte: () => setOuvert(null) }
}
