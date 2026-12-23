import { annulable, avertir, demander } from './utils/dire'
import { useState, useEffect, useRef } from 'react'
import { useStore } from './hooks/useStore'
import { getTodayStr, dateToStr, genId, formatDate, displayToISO } from './utils'
import { validateShareCode, adminLoadUserData, adminUpdateTrip, adminAddActivity, adminUpdateActivity, adminDeleteActivity, adminValidateDay, invitedDaysOf } from './firebase'
import TripHeader from './components/TripHeader'
import { liensDans } from './utils/importSejour'
import { meConcerne, monCout, seulementMoi } from './utils/prive'
import PourLeGroupe from './components/PourLeGroupe'
import ImportSejour from './components/ImportSejour'
import { gareDe, useTrain } from './components/Voie'
import EmptyState from './components/EmptyState'
import Account from './components/Account'
import Invitations, { ConfirmEmail } from './components/Invitations'
import Dashboard from './components/Dashboard'
import JoinTripModal from './components/JoinTripModal'
import { datesOf, isPartial, isThere, tripDates } from './utils/presence'
import { useWeather, geocodeAddress } from './hooks/useWeather'
import DayCard from './components/DayCard'
import Valise from './components/Valise'
import SacADos from './components/SacADos'
import TripForm from './components/TripForm'
import VoyageursModal from './components/VoyageursModal'
import InfosTab from './components/InfosTab'
import Budget from './components/Budget'
import GlobalBudget from './components/GlobalBudget'
import AIRandoSearch from './components/AIRandoSearch'
import { ChampDate } from './components/Champs'
import { useEnLigne } from './utils/horsLigne'
import { rdvDu } from './utils/rendezvous'
import { rangeEtapes } from './utils/importSejour'
import { separe } from './utils/separe'
import DangerAlert from './components/DangerAlert'
import AdminPanel from './components/AdminPanel'
import FAQ from './components/FAQ'
import Landing from './components/Landing'
import Logo from './components/Logo'
import { DessinSac } from './components/Paysage'


// Ce navigateur a-t-il déjà été connecté ? (évite d'afficher la page d'accueil une seconde aux habitués)
function wasConnected() {
  try { return localStorage.getItem('q9_connecte') === '1' } catch { return false }
}

export default function App() {
  const store = useStore()
  const [tab, setTab] = useState('dashboard')
  const train = useTrain(tab, setTab)
  const [demandeIA, setDemandeIA] = useState('') // recherche écrite sur l'écran « Séjour »
  const [shareCode, setShareCode] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('share') || null
  })
  const [inviteName, setInviteName] = useState('') // nom du séjour du lien d'invitation
  const [modele, setModele] = useState(null)
  // Lien à transformer en séjour (null : fenêtre fermée). Rempli tout seul quand une page est partagée vers Quai 9 depuis un téléphone.
  const [importLien, setImportLien] = useState(() => {
    const p = new URLSearchParams(window.location.search)
    const recu = [p.get('page'), p.get('texte')].filter(Boolean).join(' ')
    if (recu) window.history.replaceState(null, '', window.location.pathname)
    return recu ? liensDans(recu)[0] || null : null
  })
  const [ajoutOuvert, setAjoutOuvert] = useState(false)
  const [tousPlanning, setTousPlanning] = useState(false) // planning : mon programme, ou celui de tout le monde
  const enLigne = useEnLigne()
  const [showTripForm, setShowTripForm] = useState(false)
  const [editingTrip, setEditingTrip] = useState(null)
  const [showVoyageurs, setShowVoyageurs] = useState(false)
  const [showAI, setShowAI] = useState(false)
  const [aiTargetDayId, setAiTargetDayId] = useState(null)
  const [scrollToDayId, setScrollToDayId] = useState(null)
  const [activeDestIdx, setActiveDestIdx] = useState(0) // multi-destination: which destination is active
  const [showAddDest, setShowAddDest] = useState(false)

  // Admin mode: manage another user's trip
  const [adminMode, setAdminMode] = useState(null)
  const [adminVid, setAdminVid] = useState(null) // { uid, email, trip, trips }
  const [adminTab, setAdminTab] = useState('planning')

  const enterAdminMode = async (user, tripData) => {
    // Load fresh data from Firebase
    const userData = await adminLoadUserData(user.uid)
    if (!userData?.trips) return avertir('Impossible de charger les données de cet utilisateur.')
    const freshTrip = userData.trips.find(t => t.id === tripData.id)
    if (!freshTrip) return avertir('Séjour introuvable.')
    setAdminMode({ uid: user.uid, email: user.email, trip: freshTrip, trips: userData.trips })
    setAdminVid(freshTrip.voyageurs?.[0]?.id || null)
    setAdminTab('planning')
    setTab('planning')
  }

  const refreshAdminTrip = async () => {
    if (!adminMode) return
    const userData = await adminLoadUserData(adminMode.uid)
    if (!userData?.trips) return
    const freshTrip = userData.trips.find(t => t.id === adminMode.trip.id)
    if (freshTrip) setAdminMode(prev => ({ ...prev, trip: freshTrip, trips: userData.trips }))
  }

  const adminUpdateTripLocal = async (changes) => {
    if (!adminMode) return
    const ok = await adminUpdateTrip(adminMode.uid, adminMode.trip.id, changes)
    if (ok) {
      setAdminMode(prev => ({ ...prev, trip: { ...prev.trip, ...changes } }))
    }
  }

  // Admin-aware wrappers
  const doAddActivity = async (tripId, dayId, act) => {
    // Handle auto-add to budget
    if (act._addToBudget && act.price && parseFloat(act.price) > 0) {
      const budgetType = act._budgetType || 'common'
      const expense = {
        id: 'exp_' + Date.now(), label: act.title || 'Activité', amount: parseFloat(act.price),
        category: 'activites', type: budgetType, payerId: vid || '', participants: [],
        dayId, date: '', createdAt: Date.now(), activityId: act.id
      }
      if (budgetType === 'common') {
        const currentExpenses = trip?.expenses || []
        if (isAdminManaging) { await adminUpdateTripLocal({ expenses: [...currentExpenses, expense] }) }
        else store.updateTrip(tripId, { expenses: [...currentExpenses, expense] })
      } else {
        const vd = trip?.voyageurData || {}; const myVd = vd[vid] || {}
        const persoExpenses = [...(myVd.depenses || []), expense]
        if (isAdminManaging) { await adminUpdateTripLocal({ voyageurData: { ...vd, [vid]: { ...myVd, depenses: persoExpenses } } }) }
        else store.updateTrip(tripId, { voyageurData: { ...vd, [vid]: { ...myVd, depenses: persoExpenses } } })
      }
    }
    const cleanAct = { ...act }; delete cleanAct._addToBudget; delete cleanAct._budgetType
    if (adminMode) { const ok = await adminAddActivity(adminMode.uid, tripId, dayId, cleanAct); if (ok) refreshAdminTrip() }
    else if (isMultiDest) { const nd = destDays.map(d => d.id === dayId ? { ...d, activities: [...(d.activities||[]), cleanAct] } : d); saveDestDays(nd) } else store.addActivity(tripId, dayId, cleanAct)
  }
  const doUpdateActivity = async (tripId, dayId, actId, ch) => {
    // Handle auto-add to budget on update
    if (ch._addToBudget && ch.price && parseFloat(ch.price) > 0) {
      const budgetType = ch._budgetType || 'common'
      const expense = {
        id: 'exp_' + Date.now(), label: ch.title || 'Activité', amount: parseFloat(ch.price),
        category: 'activites', type: budgetType, payerId: vid || '', participants: [],
        dayId, date: '', createdAt: Date.now(), activityId: actId
      }
      if (budgetType === 'common') {
        const currentExpenses = trip?.expenses || []
        if (isAdminManaging) { await adminUpdateTripLocal({ expenses: [...currentExpenses, expense] }) }
        else store.updateTrip(tripId, { expenses: [...currentExpenses, expense] })
      } else {
        const vd = trip?.voyageurData || {}; const myVd = vd[vid] || {}
        const persoExpenses = [...(myVd.depenses || []), expense]
        if (isAdminManaging) { await adminUpdateTripLocal({ voyageurData: { ...vd, [vid]: { ...myVd, depenses: persoExpenses } } }) }
        else store.updateTrip(tripId, { voyageurData: { ...vd, [vid]: { ...myVd, depenses: persoExpenses } } })
      }
    }
    const cleanCh = { ...ch }; delete cleanCh._addToBudget; delete cleanCh._budgetType
    if (adminMode) { const ok = await adminUpdateActivity(adminMode.uid, tripId, dayId, actId, cleanCh); if (ok) refreshAdminTrip() }
    else if (isMultiDest) { const nd = destDays.map(d => d.id === dayId ? { ...d, activities: (d.activities||[]).map(a => a.id === actId ? {...a,...cleanCh} : a) } : d); saveDestDays(nd) } else store.updateActivity(tripId, dayId, actId, cleanCh)
  }
  const doDeleteActivity = async (tripId, dayId, actId) => {
    if (adminMode) { const ok = await adminDeleteActivity(adminMode.uid, tripId, dayId, actId); if (ok) refreshAdminTrip() }
    else if (isMultiDest) { const nd = destDays.map(d => d.id === dayId ? { ...d, activities: (d.activities||[]).filter(a => a.id !== actId) } : d); saveDestDays(nd) } else store.deleteActivity(tripId, dayId, actId)
  }
  const doValidateDay = async (tripId, dayId) => {
    if (adminMode) { const ok = await adminValidateDay(adminMode.uid, tripId, dayId); if (ok) refreshAdminTrip() }
    else if (isMultiDest) { const nd = destDays.map(d => d.id === dayId ? { ...d, validated: !d.validated } : d); saveDestDays(nd) } else store.validateDay(tripId, dayId)
  }
  const doValidateActivity = async (tripId, dayId, actId) => {
    if (adminMode) {
      const day = adminMode.trip.days?.find(d => d.id === dayId)
      const act = day?.activities?.find(a => a.id === actId)
      if (act) { const ok = await adminUpdateActivity(adminMode.uid, tripId, dayId, actId, { done: !act.done }); if (ok) refreshAdminTrip() }
    } else if (isMultiDest) { const nd = destDays.map(d => d.id === dayId ? { ...d, activities: (d.activities||[]).map(a => a.id === actId ? {...a, done: !a.done} : a) } : d); saveDestDays(nd) } else store.validateActivity(tripId, dayId, actId)
  }

  const realTrip = store.activeTrip
  const isAdminManaging = !!adminMode

  // In admin mode, use the managed user's data entirely
  const trips = isAdminManaging ? (adminMode.trips || []) : store.trips
  const trip = isAdminManaging ? adminMode.trip : realTrip
  const today = getTodayStr()

  // Helper: get ALL days across all destinations (for stats, dashboard, budget)
  const getAllDays = (t) => {
    if (!t) return []
    if (t.destinations?.length > 0) return t.destinations.flatMap(d => d.days || [])
    return t.days || []
  }

  // Multi-destination resolution
  const isMultiDest = trip?.destinations?.length > 0
  const destinations = isMultiDest ? trip.destinations : (trip ? [{ id: 'default', name: trip.destination, startDate: trip.startDate, endDate: trip.endDate, color: trip.color, lat: trip.lat, lon: trip.lon, headerPhoto: trip.headerPhoto, accommodation: trip.accommodation, accommodationPhone: trip.accommodationPhone, days: trip.days || [] }] : [])
  const activeDest = destinations[activeDestIdx] || destinations[0] || null
  // Scoped data from active destination
  const destDays = isMultiDest ? (activeDest?.days || []) : (trip?.days || [])
  const destLat = activeDest?.lat || null
  const destLon = activeDest?.lon || null
  const destColor = activeDest?.color || trip?.color || '#0F6E56'
  const destPhoto = activeDest?.headerPhoto || trip?.headerPhoto || null
  const destName = activeDest?.name || trip?.destination || ''
  const destAccommodation = activeDest?.accommodation || trip?.accommodation || ''

  // Déconnexion ou autre compte : on repart du tableau de bord
  useEffect(() => { setTab('dashboard') }, [store.uid])
  // On ouvre l'étape du jour, sinon la principale parmi celles où je suis
  useEffect(() => {
    const l = trip?.destinations || [], moi = trip?.voyageurs?.find(v => v.uid && v.uid === store.uid), auj = getTodayStr()
    const la = l.filter(d => !moi || (d.days || []).some(j => isThere(moi, j.date, trip)))
    const e = la.find(d => d.startDate <= auj && d.endDate >= auj) || la.find(d => d.name === trip.destination) || la[0]
    setActiveDestIdx(Math.max(0, l.indexOf(e)))
  }, [trip?.id])
  // Plus de séjour ouvert (archivé, supprimé) : retour à l'accueil
  useEffect(() => { if (!trip && gareDe(tab) >= 0) setTab('dashboard') }, [!trip, tab])
  useEffect(() => { if (!trip) window.scrollTo(0, 0) }, [!trip])
  // Chaque écran s'ouvre en haut : on voit le train arriver
  useEffect(() => { window.scrollTo(0, 0); if (tab !== 'ai') setDemandeIA('') }, [tab])

  // Le lieu est trouvé tout seul à partir du nom de la destination : c'est ce qui permet la météo
  const lieu = trip && !isAdminManaging && !(destLat && destLon) ? (destName || destAccommodation).trim() : ''
  const lieuxCherches = useRef(new Set())
  useEffect(() => {
    const cle = `${trip?.id}|${activeDest?.id}|${lieu}`
    if (!lieu || lieuxCherches.current.has(cle)) return
    lieuxCherches.current.add(cle)
    geocodeAddress(lieu).then(res => {
      if (!res) return
      const pos = { lat: res.lat, lon: res.lon }
      store.updateTrip(trip.id, t => (isMultiDest
        ? { destinations: (t.destinations || []).map(d => (d.id === activeDest.id ? { ...d, ...pos } : d)) }
        : pos))
    })
  }, [trip?.id, activeDest?.id, lieu])

  const vid = isAdminManaging ? (adminVid || trip?.voyageurs?.[0]?.id || null) : store.activeVoyageurId

  // Admin: valise/sac data from managed trip
  const adminVoyageurData = isAdminManaging ? (adminMode.trip.voyageurData?.[vid] || {}) : {}
  const adminValise = adminVoyageurData.valise || []
  const adminSac = adminVoyageurData.sac || []

  const adminToggleItem = async (listKey, itemId) => {
    const vd = adminMode.trip.voyageurData || {}
    const myVd = vd[vid] || {}
    const items = (myVd[listKey] || []).map(i => i.id === itemId ? { ...i, done: !i.done } : i)
    await adminUpdateTripLocal({ voyageurData: { ...vd, [vid]: { ...myVd, [listKey]: items } } })
  }
  const adminAddItem = async (listKey, text) => {
    const vd = adminMode.trip.voyageurData || {}
    const myVd = vd[vid] || {}
    const items = [...(myVd[listKey] || []), { id: 'item_' + Date.now(), text, done: false, qty: 1 }]
    await adminUpdateTripLocal({ voyageurData: { ...vd, [vid]: { ...myVd, [listKey]: items } } })
  }
  const adminRemoveItem = async (listKey, itemId) => {
    const vd = adminMode.trip.voyageurData || {}
    const myVd = vd[vid] || {}
    const items = (myVd[listKey] || []).filter(i => i.id !== itemId)
    await adminUpdateTripLocal({ voyageurData: { ...vd, [vid]: { ...myVd, [listKey]: items } } })
  }
  const adminUpdateItemQty = async (listKey, itemId, qty) => {
    const vd = adminMode.trip.voyageurData || {}
    const myVd = vd[vid] || {}
    const items = (myVd[listKey] || []).map(i => i.id === itemId ? { ...i, qty } : i)
    await adminUpdateTripLocal({ voyageurData: { ...vd, [vid]: { ...myVd, [listKey]: items } } })
  }

  // Admin: switch active trip within the managed user's trips
  const adminSelectTrip = (tripId) => {
    if (!adminMode) return
    const t = adminMode.trips.find(tr => tr.id === tripId)
    if (t) setAdminMode(prev => ({ ...prev, trip: t }))
    setTab('planning')
  }

  // ALL hooks must be called before any conditional returns (React rules of hooks)
  const { weather: meteo, tomorrow: tomorrowWeather } = useWeather(trip?.lat, trip?.lon)

  // Arrivée par un lien d'invitation, sans être connecté : on affiche le nom du séjour
  useEffect(() => {
    if (shareCode && !store.uid && !store.authLoading) validateShareCode(shareCode).then(r => setInviteName(r.valid ? r.tripName : ''))
  }, [shareCode, store.uid, store.authLoading])

  // Code reçu d'un ami. Renvoie un message en cas d'erreur.
  const joinWithCode = async code => {
    const share = await validateShareCode(code)
    if (!share.valid) return share.error
    window.history.replaceState({}, '', `?share=${encodeURIComponent(code)}`)
    setInviteName(share.tripName)
    setShareCode(code) // affiche la création de compte, puis « Monter à bord »
    return null
  }
  const closeInvite = () => { setShareCode(null); window.history.replaceState({}, '', '/') }
  const landing = <Landing onCode={joinWithCode} invited={!!shareCode} inviteName={inviteName} onCancelInvite={closeInvite} />
  const openTrip = id => { store.setActiveTrip(id); setTab('dashboard') }

  if (store.authLoading) {
    // Première visite : on montre tout de suite la page d'accueil, sans écran d'attente
    if (!shareCode && !wasConnected()) return landing
    return (
      <div className="q9-attente"><Logo size={48} /><p>Connexion en cours…</p></div>
    )
  }

  if (!store.uid) return landing

  if (!store.dataLoaded) {
    return (
      <div className="q9-attente"><Logo size={48} />
        {store.loadError
          ? <><p>{store.loadError === 'unavailable' ? "Tes séjours n'ont pas pu être chargés. Vérifie ta connexion internet." : `Tes séjours n'ont pas pu être chargés, mais ils ne sont pas perdus. Le site a un souci (${store.loadError}).`}</p><button className="q9-btn q9-jaune" onClick={() => window.location.reload()}>Réessayer</button><button className="q9-lien" onClick={store.signOut}>Se déconnecter</button></>
          : <p>Chargement de tes séjours…</p>}
      </div>
    )
  }

  // Lien ou code d'invitation, une fois connecté
  if (shareCode) {
    return (
      <JoinTripModal shareCode={shareCode} trips={store.trips} onClose={closeInvite}
        me={{ uid: store.uid, email: store.userEmail, name: store.userDisplayName?.split(' ')[0] || store.userEmail.split('@')[0] }}
        onJoined={id => { closeInvite(); openTrip(id) }} />
    )
  }
  const me = { ...store.user, name: store.userDisplayName?.split(' ')[0] || store.userEmail.split('@')[0] }

  const tripVoyageurs = isAdminManaging ? (trip?.voyageurs || []) : store.tripVoyageurs
  // Mon voyageur : l'écran Bagages peut montrer la valise d'un autre, pas l'accueil ni mes dépenses perso
  const monId = (!isAdminManaging && tripVoyageurs.find(v => v.uid === store.uid)?.id) || vid
  const maValise = trip?.voyageurData?.[monId]?.valise || []
  const autre = monId !== vid ? tripVoyageurs.find(v => v.id === vid)?.name : ''
  const depense = trip ? monCout(trip, monId).total : 0
  const premierVide = destDays.find(d => d.date >= today && !d.activities.some(a => !a.skipped && meConcerne(a, monId)))
  const desPersos = destDays.some(d => d.activities.some(a => a.pour))
  const selectTrip = id => { if (isAdminManaging) adminSelectTrip(id); else { store.setActiveTrip(id); window.scrollTo(0, 0); if (gareDe(tab) < 0) setTab('dashboard') } }

  const handleAIResult = async (activity, targetDayId) => {
    if (!trip) return
    const dayId = targetDayId || aiTargetDayId
    if (!dayId) return

    const targetDay = destDays.find(d => d.id === dayId)
    if (targetDay) {
      const duplicate = targetDay.activities.find(a =>
        a.title.toLowerCase().includes(activity.title.toLowerCase().slice(0, 10)) ||
        activity.title.toLowerCase().includes(a.title.toLowerCase().slice(0, 10))
      )
      if (duplicate) {
        if (!await demander(`"${duplicate.title}" est déjà prévu ce jour-là. Ajouter quand même ?`)) return
      }
    }

    // Toujours générer un id propre pour éviter les bugs d'édition
    doAddActivity(trip.id, dayId, { ...activity, id: genId('act'), notes: activity.notes || [], done: activity.done || false })
    setShowAI(false)
  }

  // Multi-dest day save helper
  const saveDestDays = (newDays) => {
    if (!trip) return
    if (isMultiDest) {
      const newDests = trip.destinations.map((d, i) => i === activeDestIdx ? { ...d, days: newDays } : d)
      if (isAdminManaging) adminUpdateTripLocal({ destinations: newDests })
      else store.updateTrip(trip.id, { destinations: newDests })
    }
  }

  const normalizedTrip = trip ? {
    ...trip, budget: trip.monBudget ?? trip.budget,
    days: getAllDays(trip),
    destination: destName,
    color: destColor,
    lat: destLat, lon: destLon,
    accommodation: destAccommodation,
    headerPhoto: destPhoto,
    startDate: isMultiDest ? destinations[0]?.startDate : trip.startDate,
    endDate: isMultiDest ? destinations[destinations.length-1]?.endDate : trip.endDate,
  } : null
  // Venir pour une partie du séjour : le compte à rebours et le billet suivent mes jours
  const moiLa = trip?.voyageurs?.find(v => v.id === monId)
  return (
    <div className="q9 q9-appli">
      <TripHeader
        monId={monId} onCopie={(sejour, bagages, emails) => { store.addTrip(sejour, bagages, emails); setTab('dashboard'); window.scrollTo(0, 0) }}
        arrivee={trip && (moiLa ? datesOf(moiLa, trip) : tripDates(trip))[0]} onChange={fn => isAdminManaging ? adminUpdateTripLocal(fn(trip)) : store.updateTrip(trip.id, fn)}
        mesDates={moiLa && isPartial(moiLa, trip) ? datesOf(moiLa, trip) : null}
        tab={tab} setTab={setTab} train={train} trip={normalizedTrip} trips={trips} days={tousPlanning ? destDays : seulementMoi(destDays, monId)} depense={depense}
        valise={tab !== 'bagages' ? maValise : isAdminManaging ? adminValise : store.currentValise} valiseDe={autre}
        uid={isAdminManaging ? adminMode.uid : store.uid} userName={me.name} initiale={me.name.charAt(0).toUpperCase()}
        invitations={store.invitations.length} isAdmin={store.isAdmin} syncing={store.syncing}
        etapes={isMultiDest ? destinations : []} etape={activeDestIdx} setEtape={setActiveDestIdx} onAddEtape={() => setShowAddDest(true)}
        onSelectTrip={selectTrip} onNewTrip={() => setShowTripForm(true)} onEditTrip={t => setEditingTrip(trips.find(x => x.id === t.id))} onDeleteTrip={store.deleteTrip}
        meteo={meteo?.wc} onPoinconner={day => {
          // Le jour en cours peut être dans une autre étape que celle affichée
          if (!isMultiDest || adminMode) return doValidateDay(trip.id, day.id)
          store.updateTrip(trip.id, t => ({ destinations: t.destinations.map(e => ({ ...e, days: (e.days || []).map(d => (d.id === day.id ? { ...d, validated: !d.validated } : d)) })) }))
        }}
        onAjouter={() => setAjoutOuvert(true)} onUpdateTrip={store.updateTrip} onOpenVoyageurs={() => setShowVoyageurs(true)} onSignOut={store.signOut}
      />

      <main key={tab} className={`q9-glisse${train.retour ? ' retour' : ''}`}>
          <div className="q9-avis">
            {trip && !['admin', 'compte', 'globalbudget', 'faq'].includes(tab) && <DangerAlert weather={tomorrowWeather} destination={destName || trip.name} />}
            {!enLigne ? <p className="q9-horsligne" role="status"><b>Sans réseau.</b> Tu vois la dernière version gardée sur cet appareil. {store.saveError ? 'Tes changements partiront au retour du réseau.' : 'Tu peux continuer, tout partira au retour du réseau.'}</p>
              : store.saveError && <p className="q9-alerte" role="alert">Tes derniers changements ne sont pas encore enregistrés. On réessaie automatiquement.</p>}
            {store.isAdmin && store.verrou === false && tab === 'dashboard' && !isAdminManaging && <p className="q9-alerte" role="status"><b>À faire :</b> publie les nouvelles règles Firebase. Tant que ce n'est pas fait, les billets « pour moi » restent lisibles par le groupe.</p>}
            {tab === 'dashboard' && !isAdminManaging && <>
              <Invitations user={me} invitations={store.invitations} onAccepted={openTrip} />
              <ConfirmEmail user={me} />
            </>}
          {/* ADMIN BANNER when managing another user's trip */}
          {isAdminManaging && (
            <div style={{ background: 'linear-gradient(135deg, #2a1a3e, #1e2540)', color: '#fff', borderRadius: 12, padding: '.65rem 1rem', marginBottom: '.65rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '.4rem' }}>
              <div>
                <div style={{ fontSize: '.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.1em', opacity: .7 }}>Mode admin</div>
                <div style={{ fontSize: '.9rem', fontWeight: 600 }}>{adminMode.trip.name} <span style={{ fontWeight: 400, opacity: .7, fontSize: '.8rem' }}>— {adminMode.email}</span></div>
              </div>
              <button onClick={() => { setAdminMode(null); setTab('admin') }} style={{ background: 'rgba(255,255,255,.15)', border: '1px solid rgba(255,255,255,.25)', borderRadius: 8, padding: '6px 14px', color: '#fff', cursor: 'pointer', fontSize: '.8rem', fontFamily: 'inherit' }}>
                ← Quitter
              </button>
            </div>
          )}

          </div>

          {/* ADMIN — inline, avec header+sidebar visibles */}
          {tab === 'admin' && store.isAdmin && (
            <section className="q9-page"><div className="q9-in"><AdminPanel
              uid={store.uid}
              adminEmail={store.userEmail}
              onClose={() => setTab('dashboard')}
              onManageTrip={(user, t) => enterAdminMode(user, t)}
              inline={true}
            /></div></section>
          )}
          {tab === 'compte' && <section className="q9-page"><div className="q9-in"><Account user={me} invitations={store.invitations} trips={store.trips} onAccepted={openTrip} onSignOut={store.signOut} /></div></section>}
          {tab === 'globalbudget' && <section className="q9-page"><div className="q9-in q9-etroit"><GlobalBudget trips={trips} uid={isAdminManaging ? adminMode.uid : store.uid} inline onOpen={id => { selectTrip(id); setTab('budget') }} /></div></section>}
          {tab === 'faq' && <FAQ />}

          {/* TABLEAU DE BORD / ACCUEIL */}
          {tab === 'dashboard' && !trip && <EmptyState archives={trips.filter(t => t.archived)} onOuvrir={selectTrip} onImport={() => setImportLien('')} onCreateTrip={m => { setModele(m); setShowTripForm(true) }} />}
          {tab === 'dashboard' && trip && (
            <Dashboard
              key={trip.id} trip={{ ...normalizedTrip, days: seulementMoi(normalizedTrip.days, monId) }} uid={store.uid} monId={monId} sac={trip.voyageurData?.[monId]?.sac || []}
              onChange={fn => isAdminManaging ? adminUpdateTripLocal(fn(trip)) : store.updateTrip(trip.id, fn)}
              valise={maValise} depense={depense} lieu={destName || trip.name}
              onToggleValise={id => isAdminManaging ? adminToggleItem('valise', id) : store.toggleValiseItem(trip.id, monId, id)}
              onUpdateDay={(dayId, changes) => {
                // L'écran d'accueil ne montre que mon programme : les activités des autres restent dans la journée
                const set = days => days.map(d => d.id === dayId ? { ...d, ...changes, ...(changes.activities && { activities: d.activities.map(a => changes.activities.find(x => x.id === a.id) || a) }) } : d)
                const update = isMultiDest ? { destinations: trip.destinations.map(d => ({ ...d, days: set(d.days || []) })) } : { days: set(trip.days) }
                if (isAdminManaging) adminUpdateTripLocal(update); else store.updateTrip(trip.id, update)
              }}
              onUpdateTrip={(tripId, changes) => isAdminManaging ? adminUpdateTripLocal(changes) : store.updateTrip(tripId, changes)}
              onScrollToDay={dayId => { setActiveDestIdx(Math.max(0, destinations.findIndex(d => d.days?.some(x => x.id === dayId)))); setScrollToDayId(dayId); setTab('planning') }}
              onAskAI={texte => { setDemandeIA(texte); setTab('ai') }}
              onAjouter={() => setAjoutOuvert(true)} onInvite={store.inviteToTrip} onOpenVoyageurs={() => setShowVoyageurs(true)} setTab={setTab}
            />
          )}

        {/* PLANNING */}
        {tab === 'planning' && trip && (() => {
          // Aller au jour demandé, une fois l'écran affiché
          if (scrollToDayId) {
            setTimeout(() => {
              document.getElementById('day-' + scrollToDayId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              setScrollToDayId(null)
            }, 100)
          }
          return (
          <>
            {destDays.length === 0 && trip.options?.length > 0 && <section className="q9-bleu"><div className="q9-in"><h2>Il reste à choisir</h2><p>{trip.options.length} séjour{trip.options.length > 1 ? 's' : ''} en lice. Vote, puis l'organisateur tranche.</p><button className="q9-btn q9-jaune" onClick={() => setTab('dashboard')}>Aller voter</button></div></section>}
            {destDays.length === 0 && !trip.options?.length && <section className="q9-bleu"><div className="q9-in"><h2>Aucun jour pour le moment</h2><p>Choisis les dates du séjour pour créer les journées.</p><button className="q9-btn q9-jaune" onClick={() => setEditingTrip(trip)}>Choisir les dates</button></div></section>}
            {desPersos && tripVoyageurs.length > 1 && <div className="q9-vue"><div className="q9-in"><div className="q9-onglets" role="group" aria-label="Quel programme"><button aria-pressed={!tousPlanning} onClick={() => setTousPlanning(false)}>Mon programme</button><button aria-pressed={tousPlanning} onClick={() => setTousPlanning(true)}>Tout le monde</button></div></div></div>}
            {destDays.map((day, i) => (
              <DayCard
                key={day.id} day={day} voyageurs={trip.voyageurs || []} moi={monId} tous={tousPlanning} rdv={rdvDu(trip, day.date)} couleur={day === premierVide ? 'q9-rouge' : ['', 'q9-bleu', 'q9-soleil'][i % 3]} absent={(trip.voyageurs || []).filter(v => !isThere(v, day.date, trip)).map(v => v.name)} isToday={day.date === today}
                onValidateDay={() => doValidateDay(trip.id, day.id)}
                onDeleteDay={() => annulable('Jour supprimé', () => { if (isMultiDest) { saveDestDays(destDays.filter(d => d.id !== day.id)) } else store.deleteDay(trip.id, day.id) })}
                onAddActivity={(dayId, act) => doAddActivity(trip.id, dayId, act)}
                onUpdateActivity={(dayId, actId, ch) => doUpdateActivity(trip.id, dayId, actId, ch)}
                onDeleteActivity={(dayId, actId) => annulable('Activité supprimée', () => { doDeleteActivity(trip.id, dayId, actId) })}
                onSplitActivity={(dayId, act) => {
                  const coupe = days => days.map(d => (d.id === dayId ? { ...d, activities: d.activities.flatMap(a => (a.id === act.id ? separe(a) : [a])) } : d))
                  if (isMultiDest) saveDestDays(coupe(destDays)); else if (isAdminManaging) adminUpdateTripLocal({ days: coupe(trip.days) }); else store.updateTrip(trip.id, t => ({ days: coupe(t.days) }))
                }}
                onMoveActivity={(dayId, actId, date) => {
                  if (!isMultiDest) return store.moveActivity(trip.id, dayId, actId, date)
                  const act = destDays.find(d => d.id === dayId)?.activities.find(a => a.id === actId), vers = trip.destinations.flatMap(d => d.days || []).find(d => d.date === date)
                  if (!act || !vers) return avertir("Ce jour n'est dans aucune étape. Change d'abord les dates du séjour.")
                  const update = { destinations: trip.destinations.map(e => ({ ...e, days: (e.days || []).map(d => ({ ...d, activities: [...(d.activities || []).filter(a => a.id !== actId), ...(d.id === vers.id ? [act] : [])] })) })) }
                  isAdminManaging ? adminUpdateTripLocal(update) : store.updateTrip(trip.id, update)
                }}
                onReorderActivities={(dayId, from, to) => { if (isMultiDest) { const nd = destDays.map(d => { if (d.id !== dayId) return d; const acts = [...(d.activities||[])]; const [m] = acts.splice(from,1); acts.splice(to,0,m); return {...d,activities:acts} }); saveDestDays(nd) } else store.reorderActivities(trip.id, dayId, from, to) }}
                onValidateActivity={(dayId, actId) => doValidateActivity(trip.id, dayId, actId)}
                onAISearch={(dayId) => { setAiTargetDayId(dayId); setShowAI(true) }}
              />
            ))}
          </>
          )
        })()}

        {/* INFOS */}
        {tab === 'infos' && trip && (
            <InfosTab moi={monId} onChange={fn => isAdminManaging ? adminUpdateTripLocal(fn(trip)) : store.updateTrip(trip.id, fn)} onAjouter={() => setAjoutOuvert(true)} onEditTrip={() => setEditingTrip(trip)} trip={{...trip, destination: destName, accommodation: destAccommodation, accommodationPhone: activeDest?.accommodationPhone || trip.accommodationPhone, startDate: activeDest?.startDate || trip.startDate, endDate: activeDest?.endDate || trip.endDate, lat: destLat, lon: destLon, days: destDays}} onUpdateTrip={(changes) => isAdminManaging ? adminUpdateTripLocal(changes) : store.updateTrip(trip.id, changes)} />
        )}

        {/* BUDGET */}
        {tab === 'budget' && trip && (
            <Budget trip={normalizedTrip} voyageurs={trip.voyageurs || []} activeVoyageurId={monId} onUpdate={(changes) => isAdminManaging ? adminUpdateTripLocal(changes) : store.updateTrip(trip.id, changes)} />
        )}

        {/* BAGAGES */}
        {tab === 'bagages' && trip && <>
          <section className="q9-soleil"><div className="q9-in q9-duo q9-haut">
            <div>
              <h2>La valise</h2>
              <p>Une valise par voyageur. Coche ce qui est dedans.</p>
              {tripVoyageurs.length > 1 && (
                <div className="q9-onglets" role="group" aria-label="La valise de">
                  {tripVoyageurs.map(v => <button key={v.id} aria-pressed={v.id === vid} onClick={() => isAdminManaging ? setAdminVid(v.id) : store.setActiveVoyageur(trip.id, v.id)}>{v.name}</button>)}
                </div>
              )}
              <DessinSac />
            </div>
            <div className="q9-carte">
            <Valise
              items={isAdminManaging ? adminValise : store.currentValise}
              voyageurs={tripVoyageurs}
              activeVoyageurId={vid}
              suggestions={destDays.flatMap(d => (d.activities||[]).flatMap(a => a.gear || [])).filter((g,i,a) => a.indexOf(g) === i)}
              onToggle={id => isAdminManaging ? adminToggleItem("valise", id) : store.toggleValiseItem(trip?.id, vid, id)}
              onAdd={(text, cat, flags) => {
                const item = { id: 'vi_' + Date.now(), text, done: false, qty: 1, category: cat || 'autre', essential: flags?.essential || false, consumable: flags?.consumable || false }
                if (isAdminManaging) {
                  const vd = adminMode.trip.voyageurData || {}; const myVd = vd[vid] || {}
                  adminUpdateTripLocal({ voyageurData: { ...vd, [vid]: { ...myVd, valise: [...(myVd.valise || []), item] } } })
                } else store.updateTrip(trip.id, t => ({ voyageurData: { ...t.voyageurData, [vid]: { ...t.voyageurData?.[vid], valise: [...(t.voyageurData?.[vid]?.valise || []), item] } } }))
              }}
              onRemove={id => isAdminManaging ? adminRemoveItem("valise", id) : store.removeValiseItem(trip?.id, vid, id)}
              onUpdateQty={(id, qty) => isAdminManaging ? adminUpdateItemQty("valise", id, qty) : store.updateValiseItemQty(trip?.id, vid, id, qty)}
              onMoveToSac={item => isAdminManaging ? adminAddItem("sac", item.text) : store.addSacItem(trip?.id, vid, item.text)}
              onConsume={itemId => {
                const vd = isAdminManaging ? (adminMode.trip.voyageurData || {}) : (trip?.voyageurData || {})
                const myVd = vd[vid] || {}
                const updated = (myVd.valise || []).map(i => i.id === itemId ? { ...i, consumed: !i.consumed } : i)
                if (isAdminManaging) adminUpdateTripLocal({ voyageurData: { ...vd, [vid]: { ...myVd, valise: updated } } })
                else store.updateTrip(trip.id, { voyageurData: { ...vd, [vid]: { ...myVd, valise: updated } } })
              }}
            />
            </div>
          </div></section>
          <PourLeGroupe key={trip.id} objets={trip.partage || []} voyageurs={tripVoyageurs} moi={monId}
            onChange={fn => { const f = t => ({ partage: fn(t.partage || []) }); isAdminManaging ? adminUpdateTripLocal(f(trip)) : store.updateTrip(trip.id, f) }} />
          <section><div className="q9-in q9-duo q9-haut">
            <div><h2>Le sac à dos</h2><p>Une base pour tous les jours, et le matériel de chaque sortie.</p></div>
            <div className="q9-carte cadre">
            <SacADos
              baseItems={isAdminManaging ? adminSac : store.currentSac}
              days={destDays}
              voyageurs={tripVoyageurs}
              activeVoyageurId={vid}
              onToggle={id => isAdminManaging ? adminToggleItem("sac", id) : store.toggleSacItem(trip?.id, vid, id)}
              onAdd={text => isAdminManaging ? adminAddItem("sac", text) : store.addSacItem(trip?.id, vid, text)}
              onRemove={id => isAdminManaging ? adminRemoveItem("sac", id) : store.removeSacItem(trip?.id, vid, id)}
              onUpdateQty={(id, qty) => isAdminManaging ? adminUpdateItemQty("sac", id, qty) : store.updateSacItemQty(trip?.id, vid, id, qty)}
              onMoveToValise={item => {
                const newItem = { id: 'vi_' + Date.now(), text: item.text, done: false, qty: item.qty || 1, category: item.category || 'autre', essential: item.essential || false, consumable: item.consumable || false }
                if (isAdminManaging) {
                  const vd = adminMode.trip.voyageurData || {}; const myVd = vd[vid] || {}
                  adminUpdateTripLocal({ voyageurData: { ...vd, [vid]: { ...myVd, valise: [...(myVd.valise || []), newItem] } } })
                } else store.updateTrip(trip.id, { voyageurData: { ...(trip.voyageurData||{}), [vid]: { ...(trip.voyageurData?.[vid]||{}), valise: [...(trip.voyageurData?.[vid]?.valise || []), newItem] } } })
              }}
              onUpdate={(dayId, changes) => {
                if (isAdminManaging) { adminUpdateTripLocal({ days: (isMultiDest ? destDays : trip.days).map(d => d.id === dayId ? { ...d, ...changes } : d) }) }
                else if (isMultiDest) { saveDestDays(destDays.map(d => d.id === dayId ? { ...d, ...changes } : d)) }
                else store.updateDay(trip.id, dayId, changes)
              }}
            />
            </div>
          </div></section>
        </>}

        {/* IA RANDOS */}
        {tab === 'ai' && trip && (
          <section className="q9-rouge"><div className="q9-in q9-etroit"><div className="q9-carte">
            <AIRandoSearch
              trip={trip} destination={destName || trip.name} days={destDays}
              targetDayId={null}
              onSelectActivity={(activity, targetDayId) => { doAddActivity(trip.id, targetDayId, { ...activity, id: genId('act'), notes: activity.notes || [], done: activity.done || false }); setTab('planning') }}
              onClose={() => setTab('planning')}
              inline={true} demande={demandeIA}
            />
          </div></div></section>
        )}
      </main>

      {/* MODALS */}
      {ajoutOuvert && trip && (
        <ImportSejour key={trip.id} trip={trip} vid={monId} onClose={() => setAjoutOuvert(false)}
          onSave={ranger => { isAdminManaging ? adminUpdateTripLocal(ranger(trip)) : store.updateTrip(trip.id, ranger); setAjoutOuvert(false) }} />
      )}
      {importLien !== null && (
        <ImportSejour key={importLien} depart={importLien} onClose={() => setImportLien(null)}
          onSave={(sejour, bagages, suite) => { store.addTrip(sejour, bagages); setTab('dashboard'); window.scrollTo(0, 0); setImportLien(suite || null) }} />
      )}
      {(showTripForm || editingTrip) && (
        <TripForm
          initial={editingTrip}
          onImport={() => { setShowTripForm(false); setModele(null); setImportLien('') }}
          onSave={tripData => {
            if (editingTrip) store.updateTrip(editingTrip.id, tripData)
            else { store.addTrip(tripData, modele); setTab('dashboard') }
            setModele(null); setShowTripForm(false); setEditingTrip(null)
          }}
          onClose={() => { setModele(null); setShowTripForm(false); setEditingTrip(null) }}
        />
      )}



      {/* ── ADD DESTINATION MODAL ── */}
      {showAddDest && trip && (() => {
        const DEST_COLORS = ['#0F6E56','#185FA5','#A32D2D','#BA7517','#7C3AED','#0891B2','#BE185D','#065F46']
        const usedColors = (trip.destinations || []).map(d => d.color)
        const autres = tripVoyageurs.filter(v => v.id !== monId)
        const enAttente = trip.ownerUid === store.uid ? (trip.invitedEmails || []).filter(m => !invitedDaysOf(trip, m)) : []
        const nextColor = DEST_COLORS.find(c => !usedColors.includes(c)) || DEST_COLORS[0]
        return (
          <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowAddDest(false)}>
            <div className="modal" style={{ maxWidth: 460 }}>
              <h2>Ajouter une étape</h2>
              <form onSubmit={e => {
                e.preventDefault()
                const fd = new FormData(e.target)
                const name = fd.get('destName')?.trim()
                const startDate = fd.get('startDate')
                const endDate = fd.get('endDate')
                if (!name || !startDate || !endDate) return avertir("Il manque la destination ou les dates")
                if (endDate < startDate) return avertir("Le départ est avant l'arrivée")

                const days = []
                const s = new Date(startDate + 'T00:00:00'), en = new Date(endDate + 'T00:00:00')
                for (let d = new Date(s); d <= en; d.setDate(d.getDate() + 1)) {
                  const iso = dateToStr(d)
                  days.push({ id: 'day_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), date: iso, label: d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }), activities: [], validated: false })
                }

                const newDest = { id: 'dest_' + Date.now(), name, startDate, endDate, color: fd.get('color') || nextColor, accommodation: fd.get('accommodation') || '', accommodationPhone: '', lat: null, lon: null, headerPhoto: null, days }

                // Les étapes restent dans l'ordre des dates : on peut en ajouter une avant la première
                const update = rangeEtapes([...(isMultiDest ? trip.destinations : [{ ...destinations[0], id: 'dest_original', name: trip.destination || trip.name }]), newDest])
                // Les autres gardent leurs jours s'ils ne viennent pas à cette étape
                if (autres.length + enAttente.length > 0 && !fd.get('tous')) {
                  const jours = tripDates(trip)
                  update.voyageurs = trip.voyageurs.map(v => (autres.includes(v) && !v.days && !v.destinationIds ? { ...v, days: jours } : v))
                  if (!isAdminManaging) enAttente.forEach(m => store.inviteToTrip(trip.id, m, jours))
                }
                if (isAdminManaging) adminUpdateTripLocal(update)
                else store.updateTrip(trip.id, update)
                setActiveDestIdx(update.destinations.indexOf(newDest))
                setShowAddDest(false)
              }}>
                <div className="form-group"><label>Destination *</label><input name="destName" placeholder="ex: Grenoble, Annecy…" required autoFocus /></div>
                <div className="form-row">
                  <div className="form-group"><label>Début *</label><ChampDate name="startDate" etiquette="Début" ouvre={trip.startDate} /></div>
                  <div className="form-group"><label>Fin *</label><ChampDate name="endDate" etiquette="Fin" ouvre={trip.endDate} /></div>
                </div>
                {autres.length + enAttente.length > 0 && (
                  <div className="form-group">
                    <label className="q9-coche"><input type="checkbox" name="tous" defaultChecked /><span>Tout le monde vient à cette étape</span></label>
                    <small>Décoche si tu y vas sans les autres : ils gardent leurs jours et ne paient pas pour les tiens.</small>
                  </div>
                )}
                <div className="form-group"><label>Hébergement</label><input name="accommodation" placeholder="Adresse ou nom" /></div>
                <div className="form-group"><label>Couleur</label>
                  <div style={{ display: 'flex', gap: '.35rem', flexWrap: 'wrap' }}>
                    {DEST_COLORS.map(c => (
                      <input key={c} type="radio" name="color" value={c} defaultChecked={c === nextColor} className="q9-pastille" aria-label={`Couleur ${c}`} style={{ background: c }} />
                    ))}
                  </div>
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn" onClick={() => setShowAddDest(false)}>Annuler</button>
                  <button type="submit" className="btn btn-primary">Ajouter l'étape</button>
                </div>
              </form>
            </div>
          </div>
        )
      })()}

      {showVoyageurs && trip && (
        <VoyageursModal
          trip={normalizedTrip}
          voyageurs={tripVoyageurs}
          canInvite={isAdminManaging || trip.ownerUid === store.uid}
          onAdd={(name, email, days) => {
            const newV = { id: 'v_'+Date.now(), name, email }
            if (days) newV.days = days
            if (isAdminManaging) { adminUpdateTripLocal({ voyageurs: [...(trip.voyageurs||[]), newV] }) }
            else {
              store.updateTrip(trip.id, { voyageurs: [...(trip.voyageurs||[]), newV] })
              if (email && trip.ownerUid === store.uid) store.inviteToTrip(trip.id, email, days)
            }
          }}
          onRemove={vId => {
            if (isAdminManaging) { adminUpdateTripLocal({ voyageurs: (trip.voyageurs||[]).filter(v => v.id !== vId) }) }
            else store.removeVoyageur(trip.id, vId)
          }}
          onUpdateEmail={(vId, email) => {
            if (isAdminManaging) { adminUpdateTripLocal({ voyageurs: (trip.voyageurs||[]).map(v => v.id === vId ? { ...v, email } : v) }) }
            else {
              store.updateTrip(trip.id, { voyageurs: (trip.voyageurs||[]).map(v => v.id === vId ? { ...v, email } : v) })
              if (trip.ownerUid === store.uid) store.inviteToTrip(trip.id, email)
            }
          }}
          onUpdateVoyageur={(vId, changes) => {
            if (isAdminManaging) { adminUpdateTripLocal({ voyageurs: (trip.voyageurs||[]).map(v => v.id === vId ? { ...v, ...changes } : v) }) }
            else store.updateTrip(trip.id, { voyageurs: (trip.voyageurs||[]).map(v => v.id === vId ? { ...v, ...changes } : v) })
          }}
          onClose={() => setShowVoyageurs(false)}
        />
      )}

      {showAI && trip && (
        <AIRandoSearch
          trip={trip}
          destination={destName || trip.name}
          days={destDays}
          targetDayId={aiTargetDayId}
          onSelectActivity={handleAIResult}
          onClose={() => setShowAI(false)}
        />
      )}
    </div>
  )
}
