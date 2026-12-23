import { avertir, brancheRetour } from '../utils/dire'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { genId, getTodayStr } from '../utils'
import { merge3, same } from '../utils/merge'
import { aDeplacer, avecPrive, MOI, separe } from '../utils/prive'
import {
  onAuthChange, accountInfo, signOutUser, refreshAccount, loadUser, saveUser, migrateOldTrips,
  subscribeToTrips, createTrip, saveTrip, deleteTripCloud, leaveTrip, removeMember, inviteEmail, tripContent,
  subscribeToInvitations, envoieInvitation, subscribeToPrive, savePrive,
} from '../firebase'

const ADMIN_UIDS = ['lecSvR1xE5Ni17pngVfODqJ0XBs1']
const DEFAULT_VOYAGEUR_NAME = 'Moi'
// Le séjour à ouvrir tout seul : en cours ou à venir, puis sans date, puis le dernier passé. Jamais un séjour archivé.
const aOuvrir = trips => {
  const l = trips.filter(t => !t.archived).sort((a, b) => (a.startDate || '9999').localeCompare(b.startDate || '9999'))
  return (l.find(t => (t.endDate || '') >= getTodayStr()) || l.find(t => !t.endDate) || l.at(-1))?.id || null
}

const EMPTY = { trips: [], activeTripId: null, notes: [] }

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

const fixTrip = t => fixTrips([t])[0]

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
    try { u ? localStorage.setItem('q9_connecte', '1') : localStorage.removeItem('q9_connecte') } catch {}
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
    apply(typeof updater === 'function' ? updater(current.current) : { ...current.current, ...updater })
    clearTimeout(timer.current)
    timer.current = setTimeout(save, 700)
  }, [apply, save])

  // « Annuler » : remet ce que l'action a enlevé, sans toucher à ce que les autres ont changé depuis
  useEffect(() => brancheRetour(action => {
    const avant = current.current.trips, privesAvant = privesRef.current
    action()
    const apres = current.current.trips, privesApres = privesRef.current
    const touchesPrives = Object.keys(privesApres).filter(id => privesAvant[id] && !same(privesAvant[id], privesApres[id]))
    const touches = avant.filter(t => { const n = apres.find(x => x.id === t.id); return n && n !== t && !same(tripContent(n), tripContent(t)) })
    if (!touches.length && !touchesPrives.length) return null
    return () => { touchesPrives.forEach(id => ecritPrive(id, merge3(privesApres[id], privesAvant[id], privesRef.current[id]))); update(s => {
      const trips = s.trips.map(t => {
        const a = touches.find(x => x.id === t.id)
        return a ? { ...t, ...merge3(tripContent(apres.find(x => x.id === t.id)), tripContent(a), tripContent(t)) } : t
      })
      return { ...s, trips, activeTripId: garde(trips, s.activeTripId) }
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
    for (const t of state.trips) if (prives[t.id] && received.current.has(t.id) && aDeplacer(t, uid)) { const v = avecPrive(t, prives[t.id], uid); updateTrip(t.id, { resas: v.resas, infoBlocks: v.infoBlocks, voyageurData: v.voyageurData }) }
  }, [state.trips, prives, uid])

  // Ne pas perdre la dernière modification en quittant la page
  useEffect(() => {
    const leaving = () => { if (document.visibilityState === 'hidden') save() }
    document.addEventListener('visibilitychange', leaving)
    window.addEventListener('online', save)
    return () => { document.removeEventListener('visibilitychange', leaving); window.removeEventListener('online', save) }
  }, [save])

  // Un séjour archivé ne reste affiché que si on vient de l'ouvrir soi-même
  const rouvert = useRef(null)
  const garde = (trips, id) => (trips.some(t => t.id === id && (!t.archived || rouvert.current === id)) ? id : aOuvrir(trips))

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
      let activeTripId = mine?.activeTripId || null
      if (mine?.trips?.length && !mine.migratedAt) activeTripId = await migrateOldTrips(uid, user.email, mine)
      if (mine || navigator.onLine) saveUser(uid, { email: user.email, name: user.name, photo: user.photo, provider: user.provider, lastLoginAt: user.lastLoginAt, ...(mine?.createdAt ? {} : { createdAt: user.accountCreatedAt || Date.now() }) }).catch(e => console.warn('Compte :', e.code))
      if (cancelled) return
      apply({ ...EMPTY, activeTripId, notes: mine?.notes || [] })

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
        // Un séjour tout juste créé ici n'est pas encore dans la liste reçue
        const notSentYet = s.trips.filter(t => !received.current.has(t.id) && !docs.some(d => d.id === t.id))
        received.current = new Map(docs.map(d => [d.id, fixTrip(d)]))
        const trips = [...incoming, ...notSentYet].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))
        apply({ ...s, trips, activeTripId: garde(trips, s.activeTripId) })
        setDataLoaded(true)
      }, e => { console.warn('Séjours :', e.code); setLoadError(e.code || 'inconnue') })
    }
    start().catch(e => { console.warn('Chargement :', e.code || e); if (!cancelled) setLoadError(e.code || 'inconnue') })
    return () => { cancelled = true; stop(); clearTimeout(timer.current) }
  }, [uid])

  // Invitations reçues : seulement si l'e-mail est confirmé
  useEffect(() => {
    setInvitations([])
    if (!uid || !user.emailVerified || !user.email) return
    return subscribeToInvitations(user.email, setInvitations)
  }, [uid, user?.emailVerified, user?.email])

  // Le séjour ouvert et les notes restent personnels
  useEffect(() => {
    if (!uid || !dataLoaded) return
    const id = setTimeout(() => saveUser(uid, { activeTripId: state.activeTripId, notes: state.notes || [] }).catch(() => {}), 1200)
    return () => clearTimeout(id)
  }, [uid, dataLoaded, state.activeTripId, state.notes])

  const signOut = useCallback(async () => {
    await save()
    await signOutUser()
    apply(EMPTY)
    setDataLoaded(false)
  }, [save, apply])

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
      voyageurData: { [vid]: modele ? { valise: modele.valise, sac: modele.sac, depenses: modele.depenses || [] } : makeVoyageurData() },
    }
    update(s => ({ ...s, trips: [...s.trips, fullTrip], activeTripId: fullTrip.id }))
  }, [update, uid, user])

  const updateTrip = useCallback((tripId, changes) => {
    if (changes.archived) rouvert.current = null // archiver un séjour le referme
    // La modification est faite sur le séjour tel qu'on le voit, puis séparée
    const t0 = current.current.trips.find(t => t.id === tripId)
    if (!t0) return
    const p = privesRef.current[tripId], voulu = typeof changes === 'function' ? changes(avecPrive(t0, p, uid)) : changes
    const { commun, prive } = separe(voulu, t0, p, uid)
    if (prive) ecritPrive(tripId, { ...p, ...prive })
    update(s => {
      const trips = s.trips.map(t => t.id === tripId ? { ...t, ...commun } : t)
      return { ...s, trips, activeTripId: garde(trips, s.activeTripId) }
    })
  }, [update, uid, ecritPrive])

  // L'organisateur supprime le séjour ; un invité le quitte seulement
  const deleteTrip = useCallback(async tripId => {
    const trip = current.current.trips.find(t => t.id === tripId)
    try {
      if (received.current.has(tripId)) await (trip.ownerUid === uid ? deleteTripCloud(tripId, uid) : leaveTrip(tripId, uid))
    } catch (e) { console.warn('Suppression :', e.code); return avertir("Le séjour n'a pas pu être supprimé. Vérifie ta connexion et réessaie.") }
    received.current.delete(tripId)
    const remaining = current.current.trips.filter(t => t.id !== tripId)
    apply({ ...current.current, trips: remaining, activeTripId: garde(remaining, current.current.activeTripId) })
  }, [uid, apply])

  const setActiveTrip = useCallback((tripId) => {
    rouvert.current = tripId
    apply({ ...current.current, activeTripId: tripId })
  }, [apply])

  // ─── DAYS ──────────────────────────────────────────────────────────────────
  const addDay = useCallback((tripId, day) => {
    update(s => ({
      ...s,
      trips: s.trips.map(t => t.id === tripId
        ? { ...t, days: [...t.days, day].sort((a,b) => a.date.localeCompare(b.date)) }
        : t)
    }))
  }, [update])

  const updateDay = useCallback((tripId, dayId, changes) => {
    update(s => ({
      ...s,
      trips: s.trips.map(t => t.id === tripId
        ? { ...t, days: t.days.map(d => d.id === dayId ? { ...d, ...changes } : d) }
        : t)
    }))
  }, [update])

  const deleteDay = useCallback((tripId, dayId) => {
    update(s => ({
      ...s,
      trips: s.trips.map(t => t.id === tripId
        ? { ...t, days: t.days.filter(d => d.id !== dayId) }
        : t)
    }))
  }, [update])

  const validateDay = useCallback((tripId, dayId) => {
    update(s => ({
      ...s,
      trips: s.trips.map(t => t.id === tripId
        ? { ...t, days: t.days.map(d => d.id === dayId ? { ...d, validated: !d.validated } : d) }
        : t)
    }))
  }, [update])

  // ─── ACTIVITIES ────────────────────────────────────────────────────────────
  const addActivity = useCallback((tripId, dayId, activity) => {
    // Toujours s'assurer que l'activité a un id unique
    const actWithId = { ...activity, id: activity.id || genId('act'), notes: activity.notes || [], done: activity.done || false }
    update(s => ({
      ...s,
      trips: s.trips.map(t => t.id === tripId
        ? { ...t, days: t.days.map(d => d.id === dayId ? { ...d, activities: [...d.activities, actWithId] } : d) }
        : t)
    }))
  }, [update])

  const updateActivity = useCallback((tripId, dayId, actId, changes) => {
    update(s => ({
      ...s,
      trips: s.trips.map(t => t.id === tripId
        ? { ...t, days: t.days.map(d => d.id === dayId
            ? { ...d, activities: d.activities.map(a => a.id === actId ? { ...a, ...changes } : a) }
            : d) }
        : t)
    }))
  }, [update])

  const deleteActivity = useCallback((tripId, dayId, actId) => {
    update(s => ({
      ...s,
      trips: s.trips.map(t => t.id === tripId
        ? { ...t, days: t.days.map(d => d.id === dayId
            ? { ...d, activities: d.activities.filter(a => a.id !== actId) }
            : d) }
        : t)
    }))
  }, [update])

  const moveActivity = useCallback((tripId, fromDayId, actId, toDate) => {
    update(s => {
      const trip = s.trips.find(t => t.id === tripId)
      if (!trip) return s
      const fromDay = trip.days.find(d => d.id === fromDayId)
      const activity = fromDay?.activities.find(a => a.id === actId)
      if (!activity) return s
      let newDays = trip.days.map(d => ({
        ...d, activities: d.id === fromDayId ? d.activities.filter(a => a.id !== actId) : d.activities
      }))
      const toDay = newDays.find(d => d.date === toDate)
      if (toDay) {
        newDays = newDays.map(d => d.date === toDate ? { ...d, activities: [...d.activities, activity] } : d)
      } else {
        newDays = [...newDays, {
          id: 'day_' + Date.now(), date: toDate, label: formatLabel(toDate),
          type: activity.type, validated: false, activities: [activity]
        }].sort((a,b) => a.date.localeCompare(b.date))
      }
      return { ...s, trips: s.trips.map(t => t.id === tripId ? { ...t, days: newDays } : t) }
    })
  }, [update])

  const reorderActivities = useCallback((tripId, dayId, fromIndex, toIndex) => {
    update(s => {
      const trip = s.trips.find(t => t.id === tripId)
      if (!trip) return s
      return { ...s, trips: s.trips.map(t => {
        if (t.id !== tripId) return t
        return { ...t, days: t.days.map(d => {
          if (d.id !== dayId) return d
          const acts = [...(d.activities || [])]
          const [moved] = acts.splice(fromIndex, 1)
          acts.splice(toIndex, 0, moved)
          return { ...d, activities: acts }
        })}
      })}
    })
  }, [update])

  const validateActivity = useCallback((tripId, dayId, actId) => {
    update(s => ({
      ...s,
      trips: s.trips.map(t => t.id === tripId
        ? { ...t, days: t.days.map(d => d.id === dayId
            ? { ...d, activities: d.activities.map(a => a.id === actId ? { ...a, done: !a.done } : a) }
            : d) }
        : t)
    }))
  }, [update])

  // ─── VOYAGEURS ─────────────────────────────────────────────────────────────
  // Avec un e-mail, la personne reçoit aussi l'invitation dans son compte
  const inviteToTrip = useCallback(async (tripId, email, days) => {
    const e = email.trim().toLowerCase()
    try { await inviteEmail(tripId, e, days); return (await envoieInvitation(tripId, e)) ? 'envoye' : true } catch (err) { console.warn('Invitation :', err.code); return false }
  }, [])

  const removeVoyageur = useCallback((tripId, vid) => {
    const trip = current.current.trips.find(t => t.id === tripId)
    const gone = trip?.voyageurs.find(v => v.id === vid)
    if (gone?.uid && gone.uid !== uid && trip.ownerUid === uid) removeMember(tripId, gone.uid).catch(e => console.warn('Retrait :', e.code))
    update(s => ({ ...s, trips: s.trips.map(t => {
      if (t.id !== tripId) return t
      const vd = { ...(t.voyageurData || {}) }
      delete vd[vid]
      return { ...t, voyageurs: t.voyageurs.filter(v => v.id !== vid), voyageurData: vd }
    }) }))
  }, [update, uid])

  const setActiveVoyageur = useCallback((tripId, vid) => {
    update(s => ({ ...s, trips: s.trips.map(t => t.id === tripId ? { ...t, activeVoyageurId: vid } : t) }))
  }, [update])

  // ─── VALISE / SAC ──────────────────────────────────────────────────────────
  const toggleValiseItem = useCallback((tripId, vid, itemId) => {
    update(s => ({ ...s, trips: s.trips.map(t => {
      if (t.id !== tripId) return t
      const vd = t.voyageurData||{}
      return { ...t, voyageurData: { ...vd, [vid]: { ...vd[vid], valise: (vd[vid]?.valise||[]).map(i => i.id===itemId ? {...i,done:!i.done} : i) }}}
    })}))
  }, [update])

  const addValiseItem = useCallback((tripId, vid, text) => {
    update(s => ({ ...s, trips: s.trips.map(t => {
      if (t.id !== tripId) return t
      const vd = t.voyageurData||{}
      return { ...t, voyageurData: { ...vd, [vid]: { ...vd[vid], valise: [...(vd[vid]?.valise||[]), { id:'vi_'+Date.now(), text, done:false }] }}}
    })}))
  }, [update])

  const removeValiseItem = useCallback((tripId, vid, itemId) => {
    update(s => ({ ...s, trips: s.trips.map(t => {
      if (t.id !== tripId) return t
      const vd = t.voyageurData||{}
      return { ...t, voyageurData: { ...vd, [vid]: { ...vd[vid], valise: (vd[vid]?.valise||[]).filter(i => i.id!==itemId) }}}
    })}))
  }, [update])

  const toggleSacItem = useCallback((tripId, vid, itemId) => {
    update(s => ({ ...s, trips: s.trips.map(t => {
      if (t.id !== tripId) return t
      const vd = t.voyageurData||{}
      return { ...t, voyageurData: { ...vd, [vid]: { ...vd[vid], sac: (vd[vid]?.sac||[]).map(i => i.id===itemId ? {...i,done:!i.done} : i) }}}
    })}))
  }, [update])

  const addSacItem = useCallback((tripId, vid, text) => {
    update(s => ({ ...s, trips: s.trips.map(t => {
      if (t.id !== tripId) return t
      const vd = t.voyageurData||{}
      return { ...t, voyageurData: { ...vd, [vid]: { ...vd[vid], sac: [...(vd[vid]?.sac||[]), { id:'si_'+Date.now(), text, done:false }] }}}
    })}))
  }, [update])

  const updateValiseItemQty = useCallback((tripId, vid, itemId, qty) => {
    update(s => ({ ...s, trips: s.trips.map(t => {
      if (t.id !== tripId) return t
      const vd = t.voyageurData||{}
      return { ...t, voyageurData: { ...vd, [vid]: { ...vd[vid],
        valise: (vd[vid]?.valise||[]).map(i => i.id===itemId ? {...i, qty} : i)
      }}}
    })}))
  }, [update])

  const updateSacItemQty = useCallback((tripId, vid, itemId, qty) => {
    update(s => ({ ...s, trips: s.trips.map(t => {
      if (t.id !== tripId) return t
      const vd = t.voyageurData||{}
      return { ...t, voyageurData: { ...vd, [vid]: { ...vd[vid],
        sac: (vd[vid]?.sac||[]).map(i => i.id===itemId ? {...i, qty} : i)
      }}}
    })}))
  }, [update])

  const removeSacItem = useCallback((tripId, vid, itemId) => {
    update(s => ({ ...s, trips: s.trips.map(t => {
      if (t.id !== tripId) return t
      const vd = t.voyageurData||{}
      return { ...t, voyageurData: { ...vd, [vid]: { ...vd[vid], sac: (vd[vid]?.sac||[]).filter(i => i.id!==itemId) }}}
    })}))
  }, [update])

  // ─── NOTES ─────────────────────────────────────────────────────────────────
  const addNote = useCallback((text) => {
    update(s => ({ ...s, notes: [...(s.notes||[]), { id:'n_'+Date.now(), text, done:false }] }))
  }, [update])
  const toggleNote = useCallback((id) => {
    update(s => ({ ...s, notes: (s.notes||[]).map(n => n.id===id ? {...n,done:!n.done} : n) }))
  }, [update])
  const removeNote = useCallback((id) => {
    update(s => ({ ...s, notes: (s.notes||[]).filter(n => n.id!==id) }))
  }, [update])

  // ─── COMPUTED ──────────────────────────────────────────────────────────────
  const trips = useMemo(() => state.trips.map(t => avecPrive(t, prives[t.id], uid)), [state.trips, prives, uid])
  const activeTrip = trips.find(t => t.id === state.activeTripId) || null
  const tripVoyageurs = activeTrip?.voyageurs || []

  const activeVoyageurId = tripVoyageurs.some(v => v.id === activeTrip?.activeVoyageurId) ? activeTrip.activeVoyageurId : tripVoyageurs[0]?.id

  const voyageurData = activeTrip?.voyageurData || {}
  const currentValise = voyageurData[activeVoyageurId]?.valise || []
  const currentSac = voyageurData[activeVoyageurId]?.sac || []

  return {
    ...state, trips, verrou,
    uid, user, userEmail: user?.email || '', userDisplayName: user?.name || '',
    authLoading, dataLoaded, loadError, syncing, saveError, invitations,
    isAdmin, signOut,
    activeTrip, tripVoyageurs, activeVoyageurId,
    currentValise, currentSac,
    addTrip, updateTrip, deleteTrip, setActiveTrip,
    addDay, updateDay, deleteDay, validateDay,
    addActivity, updateActivity, deleteActivity, moveActivity, reorderActivities, validateActivity,
    removeVoyageur, inviteToTrip, setActiveVoyageur,
    updateValiseItemQty, updateSacItemQty,
    toggleValiseItem, addValiseItem, removeValiseItem,
    toggleSacItem, addSacItem, removeSacItem,
    addNote, toggleNote, removeNote,
  }
}
