import { annulable, avertir, demander } from './utils/dire'
import { useState, useEffect, useRef } from 'react'
import { useStore } from './hooks/useStore'
import { useAdmin } from './hooks/useAdmin'
import { getTodayStr, dateToStr, genId } from './utils'
import { deplace, enleveJour, estAuBord, insere, surJours } from './utils/jours'
import { retire } from './utils/voyageurs'
import { cap, ecart, jourMois } from './utils/texte'
import Doublons from './components/Doublons'
import MeteoValise from './idees/MeteoValise'
import ConseilsBagages, { ConseilsSac } from './idees/ConseilsBagages'
import { sansDoublon } from './utils/doublons'
import { same } from './utils/merge'
import { validateShareCode, invitedDaysOf, removeMember, uninviteEmail, confieSejour, inviteEmail } from './firebase'
import TripHeader from './components/TripHeader'
import { liensDans } from './utils/importSejour'
import { meConcerne, monCout, seulementMoi } from './utils/prive'
import PourLeGroupe from './components/PourLeGroupe'
import ImportSejour from './components/ImportSejour'
import { gareDe, useTrain } from './components/Voie'
import Exemple from './idees/Exemple'
import { passe } from './utils/passage'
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
import { Alertes } from './idees/SurPlace'
import AdminPanel from './components/AdminPanel'
import FAQ from './components/FAQ'
import Landing from './components/Landing'
import Logo from './components/Logo'
import { OPTIONS } from './options'
import { typeDe } from './data/defaults'
import { aussiDu } from './utils/aussi'
import Repas from './idees/Repas'
import Corvees from './idees/Corvees'
import Voitures from './idees/Voitures'
import BonJour from './idees/BonJour'
import Dicter from './idees/Dicter'
import Famille from './idees/Famille'
import Courses from './idees/Courses'
import { entretient } from './utils/alertesTel'
import Recherche from './idees/Recherche'
import { montreLigne } from './utils/cherche'
import Carnet from './idees/Carnet'
import Tableau from './idees/Tableau'
import Dupliquer from './components/Dupliquer'
import Legal from './idees/Legal'
import { messagesDe } from './idees/Commentaires'
import Bagage from './idees/Bagage'
import Dessus from './idees/Dessus'
import Vide from './idees/Vides'
import { Visage } from './idees/Avatar'


// L'IA écrit « 12 € » ou « gratuit » : le planning attend un nombre
const prixDe = p => { const n = /\d+(?:[.,]\d+)?/.exec(String(p ?? ''))?.[0]; return n ? n.replace(',', '.') : '' }

// Ce navigateur a-t-il déjà été connecté ? (évite d'afficher la page d'accueil une seconde aux habitués)
function wasConnected() {
  try { return localStorage.getItem('q9_connecte') === '1' } catch { return false }
}

// Le site, ou le séjour exemple (adresse /?exemple), qui montre les mêmes écrans sans compte
export default function App() {
  const [montre, setMontre] = useState(() => OPTIONS.exemple && new URLSearchParams(window.location.search).has('exemple'))
  const [cadre] = useState(() => window.self !== window.top)
  const [famille] = useState(() => OPTIONS.famille && new URLSearchParams(window.location.search).get('famille')) // la page à lire pour les proches
  const [inscrire, setInscrire] = useState(false)
  useEffect(() => {
    const retour = () => passe(() => { setMontre(OPTIONS.exemple && new URLSearchParams(window.location.search).has('exemple')); window.scrollTo(0, 0) })
    window.addEventListener('popstate', retour)
    return () => window.removeEventListener('popstate', retour)
  }, [])
  const va = (exemple, compte = false) => passe(() => {
    window.history.pushState(null, '', exemple ? '/?exemple' : '/')
    setInscrire(compte); setMontre(exemple); window.scrollTo(0, 0)
  })
  if (famille) return <Famille lien={famille} />
  if (montre) return <Exemple Appli={Appli} cadre={cadre} onQuitter={() => va(false)} onCreer={() => va(false, true)} />
  return <Site inscrire={inscrire} onExemple={OPTIONS.exemple ? () => va(true) : null} />
}

const Site = props => <Appli store={useStore()} {...props} />

function Appli({ store, inscrire, onExemple }) {
  const [tab, change] = useState('dashboard')
  // Les écrans suivent le train : vers la droite quand il avance, vers la gauche quand il revient.
  // `cible` : l'écran demandé, connu avant la fin du passage, pour ne perdre aucun appui rapide.
  const cible = useRef(tab)
  const poseTab = t => { cible.current = t; change(t) }
  const setTab = t => {
    if (t === cible.current) return
    const de = gareDe(cible.current), a = gareDe(t)
    cible.current = t
    passe(() => change(t), de < 0 || a < 0 || de === a ? 'fondu' : a < de ? 'retour' : 'avant')
  }
  const train = useTrain(tab, setTab)
  const [demandeIA, setDemandeIA] = useState('') // recherche écrite sur l'écran « Séjour »
  const [shareCode, setShareCode] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('share') || null
  })
  const [inviteName, setInviteName] = useState('') // nom du séjour du lien d'invitation
  const [modele, setModele] = useState(null)
  // Lien à transformer en séjour (null : fenêtre fermée). Rempli tout seul quand une page est partagée vers Wagon 9 depuis un téléphone.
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
  const [vueValise, setVueValise] = useState(() => { try { return localStorage.getItem('q9_valise') || 'dessus' } catch { return 'dessus' } })
  const [cherche, setCherche] = useState(false)
  const [copie, setCopie] = useState(null) // le séjour à dupliquer
  // Raccourcis de l'icône (appui long) : dépense, billet, recherche
  const [vers, setVers] = useState(() => new URLSearchParams(window.location.search).get('vers'))
  const [depenseOuverte, setDepenseOuverte] = useState(false)

  // Mode admin : les séjours d'une autre personne, avec les mêmes écrans
  const admin = useAdmin(() => { setTab('admin'); avertir("Cette personne n'a plus de séjour.") })
  const [adminVid, setAdminVid] = useState(null)

  const isAdminManaging = admin.actif
  const trips = isAdminManaging ? admin.trips : store.trips
  const trip = isAdminManaging ? admin.trip : store.activeTrip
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
  // Échap ferme la fenêtre du dessus, comme un clic à côté
  useEffect(() => {
    const touche = e => { if (e.key === 'Escape') [...document.querySelectorAll('.modal-overlay')].at(-1)?.click() }
    document.addEventListener('keydown', touche)
    return () => document.removeEventListener('keydown', touche)
  }, [])

  useEffect(() => { setTab('dashboard') }, [store.uid])
  // On ouvre l'étape du jour, sinon la principale parmi celles où je suis
  useEffect(() => {
    const l = trip?.destinations || [], moi = trip?.voyageurs?.find(v => v.uid && v.uid === (admin.uid || store.uid)), auj = getTodayStr()
    const la = l.filter(d => !moi || (d.days || []).some(j => isThere(moi, j.date, trip)))
    const e = la.find(d => d.startDate <= auj && d.endDate >= auj) || la.find(d => d.name === trip.destination) || la[0]
    setActiveDestIdx(Math.max(0, l.indexOf(e)))
  }, [trip?.id])
  // Plus de séjour ouvert (archivé, supprimé) : retour à l'accueil
  useEffect(() => { if (!trip && gareDe(cible.current) >= 0) setTab('dashboard') }, [!trip, tab])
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

  const vid = isAdminManaging ? (trip?.voyageurs?.some(v => v.id === adminVid) ? adminVid : (trip?.voyageurs?.find(v => v.uid === admin.uid) || trip?.voyageurs?.[0])?.id || null) : store.activeVoyageurId

  // ALL hooks must be called before any conditional returns (React rules of hooks)
  const { weather: meteo } = useWeather(destLat, destLon)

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
  const landing = <Landing inscrire={inscrire} onExemple={onExemple} onCode={joinWithCode} invited={!!shareCode} inviteName={inviteName} onCancelInvite={closeInvite} />
  const openTrip = id => passe(() => { store.setActiveTrip(id); poseTab('dashboard') })

  // Une alerte touchée ouvre son séjour : par l'adresse si le site était fermé, par un message s'il était ouvert
  const ouvreSejour = useRef(() => {})
  useEffect(() => {
    if (!store.uid || store.exemple) return
    if (new URLSearchParams(window.location.search).has('sejour')) window.setTimeout(() => window.history.replaceState(null, '', window.location.pathname), 4000)
    if (OPTIONS.alertesTel) entretient(store.uid)
    const recu = e => e.data?.ouvrir && ouvreSejour.current(e.data.ouvrir)
    navigator.serviceWorker?.addEventListener('message', recu)
    return () => navigator.serviceWorker?.removeEventListener('message', recu)
  }, [store.uid])

  // Un nouveau séjour ne connaît pas encore mon visage
  const habilles = useRef(new Set())
  useEffect(() => {
    const v = trip?.voyageurs?.find(x => x.uid && x.uid === store.uid), a = store.avatar
    if (isAdminManaging || !OPTIONS.avatars || !v || v.avatar || !a || habilles.current.has(trip.id)) return
    habilles.current.add(trip.id)
    store.updateTrip(trip.id, t => ({ voyageurs: t.voyageurs.map(x => (x.uid === store.uid ? { ...x, avatar: a } : x)) }))
  }, [trip?.id, store.avatar, isAdminManaging])

  const raccourci = useRef(null)
  useEffect(() => { if (vers && store.uid && store.dataLoaded && !shareCode) { setVers(null); window.history.replaceState(null, '', window.location.pathname); raccourci.current?.(vers) } }, [vers, store.uid, store.dataLoaded, shareCode])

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
  const uid = isAdminManaging ? admin.uid : store.uid
  const me = { ...store.user, name: store.userDisplayName?.split(' ')[0] || store.userEmail.split('@')[0] }

  const tripVoyageurs = isAdminManaging ? (trip?.voyageurs || []) : store.tripVoyageurs
  // Mon voyageur : l'écran Bagages peut montrer la valise d'un autre, pas l'accueil ni mes dépenses perso
  const monId = tripVoyageurs.find(v => v.uid && v.uid === uid)?.id || vid
  const affaires = trip?.voyageurData?.[vid] || {}
  const maValise = trip?.voyageurData?.[monId]?.valise || []
  const autre = monId !== vid ? tripVoyageurs.find(v => v.id === vid)?.name : ''
  const depense = trip ? monCout(trip, monId).total : 0
  const premierVide = destDays.find(d => d.date >= today && !d.activities.some(a => !a.skipped && meConcerne(a, monId)))
  const desPersos = destDays.some(d => d.activities.some(a => a.pour))
  const selectTrip = id => { if (isAdminManaging) { admin.choisit(id); if (gareDe(tab) < 0) setTab('dashboard') } else if (id !== trip?.id || gareDe(cible.current) < 0) passe(() => { store.setActiveTrip(id); window.scrollTo(0, 0); if (gareDe(cible.current) < 0) poseTab('dashboard') }) }

  ouvreSejour.current = id => { if (trips.some(t => t.id === id)) { selectTrip(id); setTab('dashboard') } }

  // Le raccourci ouvre le séjour en cours, sinon celui déjà ouvert
  raccourci.current = quoi => {
    const cours = trips.find(t => !t.archived && t.startDate <= today && t.endDate >= today) || trip
    if (!cours) return
    if (cours.id !== trip?.id) store.setActiveTrip(cours.id)
    if (quoi === 'depense') { poseTab('budget'); setDepenseOuverte(true) }
    if (quoi === 'billet') { poseTab('infos'); setTimeout(() => document.getElementById('billets')?.scrollIntoView({ block: 'start' }), 400) }
    if (quoi === 'chercher') setCherche(true)
  }
  const vaVoir = x => {
    setCherche(false)
    if (x.tab === 'planning') { setActiveDestIdx(Math.max(0, destinations.findIndex(d => d.days?.some(j => j.id === x.jour)))); if (x.pour && x.pour !== monId) setTousPlanning(true) }
    if (x.etape !== undefined && isMultiDest) setActiveDestIdx(x.etape)
    if (x.tab === 'bagages' && vid !== monId) isAdminManaging ? setAdminVid(monId) : store.setActiveVoyageur(trip.id, monId)
    setTab(x.tab)
    setTimeout(() => montreLigne(x.etape === undefined ? x.id : 'logement'), 450) // après le passage, qui remet la page en haut
  }

  // Renvoie l'identifiant de l'activité ajoutée, pour pouvoir l'enlever
  const handleAIResult = async (activity, targetDayId) => {
    const dayId = targetDayId || aiTargetDayId
    if (!trip || !dayId) return
    if (trip.closed) return clos()
    if (lecteur) return garde()

    const targetDay = destDays.find(d => d.id === dayId)
    if (targetDay) {
      const duplicate = targetDay.activities.find(a =>
        a.title.toLowerCase().trim() === activity.title.toLowerCase().trim() ||
        (Math.min(a.title.length, activity.title.length) > 9 && (a.title.toLowerCase().includes(activity.title.toLowerCase()) || activity.title.toLowerCase().includes(a.title.toLowerCase())))
      )
      if (duplicate) {
        if (!await demander(`Ajouter quand même ? « ${duplicate.title} » est déjà prévu ce jour-là.`)) return
      }
    }

    const id = genId('act')
    ajouteActivite(dayId, { ...activity, id, type: typeDe(activity.type), price: prixDe(activity.price) })
    return id
  }

  // Venir pour une partie du séjour : le compte à rebours et le billet suivent mes jours
  const moiLa = trip?.voyageurs?.find(v => v.id === monId)
  const peutInviter = !!trip && (isAdminManaging || trip.ownerUid === store.uid)
  // ─── CHANGER LE SÉJOUR ────────────────────────────────────────────────────
  // Tout passe par ici, pour l'organisateur, un invité ou l'admin. `changes` : un objet, ou une fonction du séjour.
  const enregistre = (id, changes) => (isAdminManaging ? admin.modifie(id, changes) : store.updateTrip(id, changes))
  const clos = () => avertir(uid === trip.ownerUid ? 'Ce séjour est clos. Rouvre-le pour le changer.' : 'Ce séjour est clos : seul son organisateur peut le rouvrir.')
  const modifie = changes => (trip.closed ? clos() : enregistre(trip.id, changes))
  // Les comptes restent ouverts après la clôture : les remboursements arrivent souvent plus tard
  const modifieComptes = changes => enregistre(trip.id, changes)
  // Quand l'organisateur garde la main, un invité s'occupe de ses affaires, de ses comptes et des réponses au groupe
  const lecteur = OPTIONS.droits && trip?.droits === 'lecture' && !peutInviter
  const chef = trip?.voyageurs?.find(v => v.uid && v.uid === trip.ownerUid)?.name || "l'organisateur"
  const garde = () => avertir(`${cap(chef)} garde la main sur le programme. Demande-lui, ou écris au groupe.`)
  const programme = changes => (lecteur ? garde() : modifie(changes))
  const ouvreModif = () => (trip.closed ? clos() : lecteur ? garde() : setEditingTrip(trip))
  const communs = l => (l || []).filter(x => !x.prive)
  const modifieInfos = changes => {
    if (!lecteur) return modifie(changes)
    const c = typeof changes === 'function' ? changes(trip) : changes
    return ['resas', 'infoBlocks'].some(k => c[k] && !same(communs(c[k]), communs(trip[k]))) ? garde() : modifie(changes)
  }
  // Un document donné à l'IA par un invité sans la main : seuls ses billets et ses dépenses sont rangés
  const rangeDocument = ranger => {
    if (!lecteur) return modifie(ranger)
    modifie(t => { const c = ranger(t); return { ...(c.voyageurData && { voyageurData: c.voyageurData }), ...(c.expenses && { expenses: c.expenses }), ...(c.resas && { resas: [...communs(t.resas), ...c.resas.filter(r => r.prive)] }) } })
    avertir(`Tes billets et tes dépenses sont rangés. ${cap(chef)} garde la main sur le programme.`)
  }
  // Un régime montré au groupe suit la personne dans tous les séjours où elle l'a déjà montré
  const regime = (vId, r) => {
    const pose = t => ({ voyageurs: t.voyageurs.map(v => { const { regime: _, ...x } = v; return v.id !== vId ? v : r ? { ...x, regime: r } : x }) })
    modifie(pose)
    const u = trip.voyageurs?.find(v => v.id === vId)?.uid
    if (u && r) trips.filter(t => t.id !== trip.id && !t.closed && t.voyageurs?.some(v => v.uid === u && v.regime)).forEach(t => enregistre(t.id, x => ({ voyageurs: x.voyageurs.map(v => (v.uid === u ? { ...v, regime: r } : v)) })))
  }
  const modifieSejour = t => { const x = trips.find(y => y.id === t.id); OPTIONS.droits && x.droits === 'lecture' && !isAdminManaging && x.ownerUid !== uid ? avertir('Seul l\'organisateur peut modifier ce séjour.') : setEditingTrip(x) }
  // Le séjour s'ouvre sans passage : le billet qui grandit couvre déjà l'écran
  const ouvreDirect = id => { if (isAdminManaging) admin.choisit(id); else store.setActiveTrip(id); poseTab('dashboard') }
  // Mon visage me suit partout ; celui d'un voyageur sans compte reste dans ce séjour
  const monVisage = moiLa?.avatar || store.avatar
  const poseVisage = (v, avatar) => {
    const u = v.uid, pose = x => ({ voyageurs: x.voyageurs.map(y => ((u ? y.uid === u : y.id === v.id) ? { ...y, avatar } : y)) })
    if (u && u === store.uid && !isAdminManaging) store.setAvatar?.(avatar)
    ;(u ? trips.filter(t => t.voyageurs?.some(y => y.uid === u)) : [trip]).forEach(t => enregistre(t.id, pose))
  }
  const surJour = (dayId, fn, change = programme) => change(t => surJours(t, l => l.map(d => (d.id === dayId ? fn({ ...d, activities: d.activities || [] }) : d))))
  const surActivite = (dayId, actId, fn, change) => surJour(dayId, d => ({ ...d, activities: d.activities.flatMap(a => (a.id === actId ? fn(a) : [a])) }), change)
  const surAffaires = (liste, fn) => modifie(t => ({ voyageurData: { ...t.voyageurData, [vid]: { ...t.voyageurData?.[vid], [liste]: fn(t.voyageurData?.[vid]?.[liste] || []) } } }))
  const surTout = fn => modifie(t => ({ voyageurData: { ...t.voyageurData, [vid]: fn(t.voyageurData?.[vid] || {}) } }))
  const affaire = (liste, id, fn) => surAffaires(liste, l => l.map(i => (i.id === id ? { ...i, ...fn(i) } : i)))

  // « Ajouter au budget » : le prix est par personne, donc le total suit ceux qui sont là ce jour-là. Une activité ne compte qu'une fois.
  const depenseDe = (act, dayId) => {
    const prix = parseFloat(act.price) || 0, day = getAllDays(trip).find(d => d.id === dayId)
    const gens = act.pour ? [act.pour] : (trip.voyageurs || []).filter(v => isThere(v, day?.date, trip)).map(v => v.id), perso = act._budgetType === 'perso'
    const depense = { id: genId('exp'), label: act.title || 'Activité', amount: Math.round(prix * (perso ? 1 : gens.length) * 100) / 100, category: 'activites', type: perso ? 'perso' : 'common', payerId: monId, participants: perso ? [] : gens, dayId, date: day?.date || '', createdAt: Date.now(), activityId: act.id }
    const pose = l => (l.some(e => e.activityId === act.id) ? l.map(e => (e.activityId === act.id ? { ...depense, id: e.id, payerId: e.payerId, createdAt: e.createdAt } : e)) : [...l, depense])
    modifie(t => (perso ? { voyageurData: { ...t.voyageurData, [monId]: { ...t.voyageurData?.[monId], depenses: pose(t.voyageurData?.[monId]?.depenses || []) } } } : { expenses: pose(t.expenses || []) }))
  }
  const range = ({ _addToBudget, _budgetType, addToBudget, budgetType, ...a }) => a
  const ajouteActivite = (dayId, act) => {
    const a = { ...range(act), id: act.id || genId('act'), notes: act.notes || [], done: act.done || false }
    if (act._addToBudget && parseFloat(act.price) > 0) depenseDe({ ...act, id: a.id }, dayId)
    surJour(dayId, d => ({ ...d, activities: insere(d.activities, a) }))
  }
  const changeActivite = (dayId, actId, c) => {
    if (c._addToBudget && parseFloat(c.price) > 0) depenseDe({ ...c, id: actId }, dayId)
    surJour(dayId, d => {
      const avant = d.activities.find(a => a.id === actId), apres = { ...avant, ...range(c) }
      return { ...d, activities: 'startTime' in c && c.startTime !== avant?.startTime ? insere(d.activities, apres) : d.activities.map(a => (a.id === actId ? apres : a)) }
    })
  }
  const supprimeActivite = (dayId, actId) => {
    const payee = [...(trip.expenses || []), ...(trip.voyageurData?.[monId]?.depenses || [])].some(e => e.activityId === actId)
    annulable(payee ? 'Activité supprimée. Sa dépense reste dans le budget' : 'Activité supprimée', () => surActivite(dayId, actId, () => []))
  }
  const deplaceActivite = async (dayId, actId, date) => {
    if (lecteur) return garde()
    if (!getAllDays(trip).some(d => d.date === date)) {
      if (isMultiDest) return avertir("Ce jour n'est dans aucune étape. Change d'abord les dates du séjour.")
      const avant = date < trip.startDate, n = avant ? ecart(date, trip.startDate) : ecart(trip.endDate, date)
      if (n > 30) return avertir('Cette date est trop loin du séjour.')
      if (!await demander(`Allonger le séjour ? Le ${jourMois(date)} est ${avant ? 'avant son début' : 'après sa fin'}. Le séjour ${avant ? 'commencera' : 'finira'} ce jour-là.`)) return
    }
    programme(t => deplace(t, dayId, actId, date))
  }

  const dejaLa = (email, sauf) => trip.voyageurs?.some(v => v.id !== sauf && v.email?.trim().toLowerCase() === email && (v.uid || sauf || trip.invitedEmails?.includes(email)))
  const invite = async (tripId, email, days, mot) => {
    if (trip.closed) return clos(), false
    const e = email.trim().toLowerCase()
    if (trip.voyageurs?.some(v => v.uid && v.email?.trim().toLowerCase() === e)) return 'deja'
    return peutInviter && store.inviteToTrip(tripId, e, days, mot)
  }

  const ditInvite = (e, r) => r && r !== 'deja' && avertir(r === 'envoye' ? `L'e-mail pour ${e} est parti. Dis-lui de regarder aussi dans ses spams.` : `${e} est invité. L'invitation l'attend dans son compte : préviens cette personne.`)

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
  return (
    <div className="q9 q9-appli">
      <TripHeader
        monId={monId}
        arrivee={trip && (moiLa ? datesOf(moiLa, trip) : tripDates(trip))[0]} onChange={programme}
        mesDates={moiLa && isPartial(moiLa, trip) ? datesOf(moiLa, trip) : null}
        lecteur={lecteur} onDiscord={modifie} onFamille={modifieComptes} tab={tab} setTab={setTab} train={train} trip={normalizedTrip} trips={trips} days={tousPlanning ? destDays : seulementMoi(destDays, monId)} depense={depense}
        valise={tab !== 'bagages' ? maValise : affaires.valise || []} valiseDe={autre}
        uid={uid} gestion={isAdminManaging} exemple={store.exemple && store} userName={me.name} visage={{ name: me.name, avatar: monVisage }} initiale={me.name.charAt(0).toUpperCase()}
        invitations={store.invitations.length} isAdmin={store.isAdmin} syncing={store.syncing}
        etapes={isMultiDest ? destinations : []} etape={activeDestIdx} setEtape={setActiveDestIdx} onAddEtape={() => (lecteur ? garde() : setShowAddDest(true))}
        onSelectTrip={selectTrip} onNewTrip={() => setShowTripForm(true)} onEditTrip={modifieSejour}
        meteo={meteo?.wc} onPoinconner={day => surJour(day.id, d => ({ ...d, validated: !d.validated }))}
        onChercher={() => setCherche(true)} onAjouter={() => setAjoutOuvert(true)} onOpenVoyageurs={() => setShowVoyageurs(true)} onSignOut={store.signOut}
      />

      <main key={tab} className={`q9-glisse${train.retour ? ' retour' : ''}`}>
          <div className="q9-avis">
            {OPTIONS.surPlace && trip && !trip.options?.length && tab === 'planning' && <Alertes trip={trip} vid={monId} />}
            {OPTIONS.bonJour && trip && !trip.closed && !lecteur && tab === 'planning' && <BonJour key={'b' + trip.id} trip={trip} onChange={programme} />}
            {!enLigne ? <p className="q9-horsligne" role="status"><b>Sans réseau.</b> Tu vois la dernière version gardée sur cet appareil. {store.saveError ? 'Tes changements partiront au retour du réseau.' : 'Tu peux continuer, tout partira au retour du réseau.'}</p>
              : store.saveError && <p className="q9-alerte" role="alert">Tes derniers changements ne sont pas encore enregistrés. On réessaie automatiquement.</p>}
            {store.isAdmin && store.verrou === false && tab === 'dashboard' && !isAdminManaging && <p className="q9-alerte" role="status"><b>À faire :</b> publie les nouvelles règles Firebase. Tant que ce n'est pas fait, les billets « pour moi » restent lisibles par le groupe.</p>}
            {tab === 'dashboard' && !isAdminManaging && <>
              <Invitations user={me} invitations={store.invitations} onAccepted={openTrip} />
              <ConfirmEmail user={me} />
            </>}
          {trip?.closed && !['admin', 'compte', 'globalbudget', 'faq', 'carnet', 'legal', 'sejours'].includes(tab) && <p className="q9-alerte q9-clos" role="status"><span><b>Séjour clos.</b> On peut encore le lire, régler les comptes et ajouter des photos.</span>{(uid === trip.ownerUid) && <button className="q9-lien" onClick={() => enregistre(trip.id, { closed: false })}>Rouvrir le séjour</button>}</p>}
          {isAdminManaging && <p className="q9-modeadmin" role="status"><span><b>Mode admin</b>Tu changes les séjours de {admin.nom || admin.email}. Ses billets, infos et dépenses « pour moi » restent cachés.</span><button className="q9-btn q9-jaune" onClick={() => { admin.quitte(); setTab('admin') }}>Quitter</button></p>}
          </div>

          {/* ADMIN — inline, avec header+sidebar visibles */}
          {tab === 'admin' && store.isAdmin && (
            <section className="q9-page"><div className="q9-in"><AdminPanel uid={store.uid} onOuvrir={(u, tripId) => { admin.ouvre({ uid: u.uid, email: u.email, nom: u.name, tripId }); setAdminVid(null); setTab('dashboard') }} /></div></section>
          )}
          {tab === 'compte' && <section className="q9-page"><div className="q9-in"><Account user={me} invitations={store.invitations} trips={store.trips} onAccepted={openTrip} visage={monVisage} onVisage={a => poseVisage({ uid: store.uid }, a)} onSignOut={store.signOut} onLegal={() => setTab('legal')} /></div></section>}
          {OPTIONS.carnet && tab === 'carnet' && <section className="q9-page"><div className="q9-in"><Carnet trips={trips} uid={uid} onOuvrir={ouvreDirect} onNew={() => setShowTripForm(true)} /></div></section>}
          {tab === 'sejours' && <section className="q9-bleu"><div className="q9-in">{trips.length ? <Tableau trips={trips} trip={trip} uid={uid} gestion={isAdminManaging} onSelect={ouvreDirect} onNew={() => setShowTripForm(true)} onEdit={modifieSejour} onDupliquer={setCopie} onDelete={isAdminManaging ? admin.supprime : store.deleteTrip} onArchive={(id, archived) => enregistre(id, { archived })} />
            : <Vide dessin="quai" titre="Le quai est désert" bouton="Préparer un séjour" onClick={() => setShowTripForm(true)}>Ton premier séjour n'attend que toi.</Vide>}</div></section>}
          {OPTIONS.legal && tab === 'legal' && <section className="q9-page"><div className="q9-in"><Legal /></div></section>}
          {tab === 'globalbudget' && <section className="q9-page"><div className="q9-in q9-etroit"><GlobalBudget trips={trips} uid={uid} onOpen={id => { selectTrip(id); setTab('budget') }} /></div></section>}
          {tab === 'faq' && <FAQ />}

          {/* TABLEAU DE BORD / ACCUEIL */}
          {tab === 'dashboard' && !trip && isAdminManaging && <section className="q9-page"><div className="q9-in"><p role="status">Chargement des séjours…</p></div></section>}
          {tab === 'dashboard' && !trip && !isAdminManaging && <EmptyState archives={trips.filter(t => t.archived)} onOuvrir={selectTrip} onImport={() => setImportLien('')} onCreateTrip={m => { setModele(m); setShowTripForm(true) }} />}
          {tab === 'dashboard' && trip && (
            <Dashboard
              key={trip.id} lecteur={lecteur} complet={trip} retrouve={OPTIONS.prenoms && !isAdminManaging && store.verrou === true} trip={{ ...normalizedTrip, days: seulementMoi(normalizedTrip.days, monId) }} uid={uid} admin={isAdminManaging} monId={monId} sac={trip.voyageurData?.[monId]?.sac || []}
              onChange={modifie} chef={peutInviter}
              valise={maValise} depense={depense} lieu={destName || trip.name}
              onToggleValise={id => modifie(t => ({ voyageurData: { ...t.voyageurData, [monId]: { ...t.voyageurData?.[monId], valise: (t.voyageurData?.[monId]?.valise || []).map(i => (i.id === id ? { ...i, done: !i.done } : i)) } } }))}
              onUpdateActivity={(dayId, actId, fn) => surActivite(dayId, actId, a => [{ ...a, ...fn(a) }])}
              onUpdateTrip={enregistre}
              onScrollToDay={dayId => { setActiveDestIdx(Math.max(0, destinations.findIndex(d => d.days?.some(x => x.id === dayId)))); setScrollToDayId(dayId); setTab('planning') }}
              onAskAI={texte => { setDemandeIA(texte); setTab('ai') }}
              onAjouter={() => setAjoutOuvert(true)} onInvite={invite} onOpenVoyageurs={() => setShowVoyageurs(true)} setTab={setTab}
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
            {destDays.length === 0 && !trip.options?.length && <section className="q9-bleu"><div className="q9-in"><h2>Aucun jour pour le moment</h2>{OPTIONS.dispos && trip.dispos ? <><p>Le groupe cherche encore la date. Les journées seront créées quand elle sera choisie.</p><button className="q9-btn q9-jaune" onClick={() => setTab('dashboard')}>Cocher mes jours libres</button></> : <><p>Choisis les dates du séjour pour créer les journées.</p><button className="q9-btn q9-jaune" onClick={ouvreModif}>Choisir les dates</button></>}</div></section>}
            {desPersos && tripVoyageurs.length > 1 && <div className="q9-vue"><div className="q9-in"><div className="q9-onglets" role="group" aria-label="Quel programme"><button aria-pressed={!tousPlanning} onClick={() => setTousPlanning(false)}>Mon programme</button><button aria-pressed={tousPlanning} onClick={() => setTousPlanning(true)}>Tout le monde</button></div></div></div>}
            {destDays.map((day, i) => (
              <DayCard
                key={day.id} day={day} voyageurs={trip.voyageurs || []} moi={monId} tous={tousPlanning} rdv={rdvDu(trip, day.date)} aussi={aussiDu(trip, day.date, monId)} couleur={day === premierVide ? 'q9-rouge' : ['', 'q9-bleu', 'q9-soleil'][i % 3]} absent={(trip.voyageurs || []).filter(v => !isThere(v, day.date, trip)).map(v => v.name)} isToday={day.date === today}
                bord={estAuBord(trip, day.id)} aBudget={(trip.expenses || []).concat(trip.voyageurData?.[monId]?.depenses || []).filter(e => e.activityId).map(e => e.activityId)}
                onValidateDay={() => surJour(day.id, d => ({ ...d, validated: !d.validated }))}
                onDeleteDay={() => lecteur ? garde() : annulable(estAuBord(trip, day.id) ? 'Jour supprimé' : 'Journée vidée', () => programme(t => enleveJour(t, day.id)))}
                onAddActivity={ajouteActivite}
                onUpdateActivity={changeActivite}
                onDeleteActivity={supprimeActivite}
                onSplitActivity={(dayId, act) => surActivite(dayId, act.id, separe)}
                onMoveActivity={deplaceActivite}
                onReorderActivities={(dayId, from, to) => surJour(dayId, d => { const l = [...d.activities], [m] = l.splice(from, 1); l.splice(to, 0, m); return { ...d, activities: l } })}
                onValidateActivity={(dayId, actId) => surActivite(dayId, actId, a => [{ ...a, done: !a.done, skipped: false }])}
                lecture={lecteur || trip.closed} messagesDe={OPTIONS.commentaires ? messagesDe : null} onMessage={(dayId, actId, fn) => surActivite(dayId, actId, a => [{ ...a, ...fn(a) }], modifie)}
                onAISearch={(dayId) => { setAiTargetDayId(dayId); setShowAI(true) }}
              />
            ))}
            {OPTIONS.dicter && !trip.closed && destDays.length > 0 && <Dicter key={'i' + trip.id} trip={trip} moi={monId} lecteur={lecteur} onActivite={ajouteActivite} onChange={modifie} />}
            {OPTIONS.repas && <Repas key={'r' + trip.id} trip={trip} moi={monId} uid={isAdminManaging ? null : store.uid} lecture={!!trip.closed} onChange={modifie} onRegime={regime} setTab={setTab} />}
            {OPTIONS.corvees && <Corvees key={'k' + trip.id} trip={trip} moi={monId} lecture={!!trip.closed} onChange={modifie} />}
          </>
          )
        })()}

        {/* INFOS */}
        {tab === 'infos' && trip && (
            <InfosTab uid={isAdminManaging ? null : store.uid} voitures={OPTIONS.voitures && <Voitures key={'v' + trip.id} trip={trip} moi={monId} lecture={!!trip.closed} onChange={modifie} onDepense={d => { modifie(t => ({ expenses: [...(t.expenses || []), { ...d, id: genId('exp'), dayId: getAllDays(t).find(x => x.date === d.date)?.id || '', createdAt: Date.now() }] })); avertir('L\'essence est dans le budget.') }} />} moi={monId} onChange={modifieInfos} onAjouter={() => setAjoutOuvert(true)} onEditTrip={ouvreModif} trip={{...trip, destination: destName, accommodation: destAccommodation, accommodationPhone: activeDest?.accommodationPhone || trip.accommodationPhone, startDate: activeDest?.startDate || trip.startDate, endDate: activeDest?.endDate || trip.endDate, lat: destLat, lon: destLon, days: destDays}} onUpdateTrip={modifieInfos} />
        )}

        {/* BUDGET */}
        {tab === 'budget' && trip && (
            <Budget uid={isAdminManaging || store.exemple ? null : store.uid} trip={normalizedTrip} voyageurs={trip.voyageurs || []} activeVoyageurId={monId} onUpdate={modifieComptes} ouvre={depenseOuverte} onOuvert={() => setDepenseOuverte(false)} />
        )}

        {/* BAGAGES */}
        {tab === 'bagages' && trip && <>
          <section className="q9-soleil"><div className="q9-in q9-duo q9-haut">
            <div className="q9-suit">
              <h2>La valise</h2>
              <p>Une valise par voyageur. Coche ce qui est dedans.</p>
              {tripVoyageurs.length > 1 && (
                <div className="q9-onglets" role="group" aria-label="La valise de">
                  {tripVoyageurs.map(v => <button key={v.id} aria-pressed={v.id === vid} onClick={() => isAdminManaging ? setAdminVid(v.id) : store.setActiveVoyageur(trip.id, v.id)}>{OPTIONS.avatars && <Visage v={v} taille={30} />}{v.name}</button>)}
                </div>
              )}
              {OPTIONS.dessus && affaires.valise?.length > 0 && <div className="q9-onglets petit" role="group" aria-label="Voir la valise">{[['dessus', 'Vue du dessus'], ['face', 'Vue de face']].map(([id, nom]) => <button key={id} aria-pressed={vueValise === id} onClick={() => { setVueValise(id); try { localStorage.setItem('q9_valise', id) } catch {} }}>{nom}</button>)}</div>}
              {OPTIONS.dessus && !affaires.valise?.length ? <Vide dessin="valise" titre="Il y a de la place" bouton={trip.closed ? '' : 'Remplir ma valise'} onClick={() => surAffaires('valise', l => [...l, ...[['Chargeur de téléphone', 'tech'], ['Brosse à dents', 'toilette'], ["Carte d'identité", 'autre']].map(([text, category]) => ({ id: genId('vi'), text, category, qty: 1, done: false }))])}>Commence par trois choses qu'on oublie toujours : le chargeur, la brosse à dents et la carte d'identité.</Vide>
                : OPTIONS.dessus && vueValise === 'dessus' ? <Dessus cle={trip.id + vid} items={affaires.valise || []} onToggle={id => affaire('valise', id, i => ({ done: !i.done }))} />
                  : <Bagage type="valise" cle={trip.id + vid} items={affaires.valise} autre={affaires.sac} />}
            </div>
            <div className="q9-carte">
            {OPTIONS.meteoValise && <MeteoValise key={'m' + trip.id + vid} trip={trip} vid={vid} onChange={surTout} />}
            {OPTIONS.conseils && <ConseilsBagages key={'i' + trip.id + vid} trip={trip} vid={vid} autre={autre} onChange={surTout} />}
            <Doublons ou="valise" affaires={affaires} onChange={surTout} />
            <Valise
              items={affaires.valise || []}
              voyageurs={tripVoyageurs}
              activeVoyageurId={vid}
              suggestions={sansDoublon(destDays.flatMap(d => (d.activities || []).flatMap(a => a.gear || [])), (affaires.sac || []).map(i => i.text))}
              onToggle={id => affaire('valise', id, i => ({ done: !i.done }))}
              onAdd={(text, cat, flags) => surAffaires('valise', l => [...l, { id: genId('vi'), text, done: false, qty: 1, category: cat || 'autre', essential: !!flags?.essential, consumable: !!flags?.consumable }])}
              onRemove={id => surAffaires('valise', l => l.filter(i => i.id !== id))}
              onUpdateQty={(id, qty) => affaire('valise', id, () => ({ qty }))}
              onMoveToSac={item => surAffaires('sac', l => [...l, { ...item, id: genId('si'), done: false }])}
              onConsume={id => affaire('valise', id, i => ({ consumed: !i.consumed }))}
            />
            </div>
          </div></section>
          <PourLeGroupe key={trip.id} objets={trip.partage || []} voyageurs={tripVoyageurs} moi={monId}
            onChange={fn => modifie(t => ({ partage: fn(t.partage || []) }))} />
          {OPTIONS.courses && <Courses key={'c' + trip.id} prives={!isAdminManaging && store.verrou === true} courses={trip.courses || []} onChange={fn => modifie(t => ({ courses: fn(t.courses || []) }))} onBudget={() => setTab('budget')} />}
          <section><div className="q9-in q9-duo q9-haut">
            <div className="q9-suit"><h2>Le sac à dos</h2><p>Une base pour tous les jours, et le matériel de chaque sortie.</p><Bagage type="sac" cle={trip.id + vid} items={affaires.sac} autre={affaires.valise} /></div>
            <div className="q9-carte cadre">
            {OPTIONS.conseils && <ConseilsSac trip={trip} vid={vid} onChange={surTout} />}
            <Doublons ou="sac" affaires={affaires} onChange={surTout} />
            <SacADos
              baseItems={affaires.sac || []}
              days={destDays}
              voyageurs={tripVoyageurs}
              activeVoyageurId={vid}
              onToggle={id => affaire('sac', id, i => ({ done: !i.done }))}
              onAdd={text => surAffaires('sac', l => [...l, { id: genId('si'), text, done: false }])}
              onRemove={id => surAffaires('sac', l => l.filter(i => i.id !== id))}
              onMoveToValise={item => surAffaires('valise', l => [...l, { qty: 1, category: 'autre', ...item, id: genId('vi'), done: false }])}
              onUpdate={(dayId, changes) => surJour(dayId, d => ({ ...d, ...changes }), modifie)}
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
              onSelectActivity={handleAIResult} onRetire={(dayId, actId) => surActivite(dayId, actId, () => [])}
              onClose={() => setTab('planning')}
              inline={true} demande={demandeIA}
            />
          </div></div></section>
        )}
      </main>

      {/* MODALS */}
      {copie && <Dupliquer trip={trips.find(t => t.id === copie.id) || copie} uid={uid} onClose={() => setCopie(null)} onCopie={(sejour, bagages, emails) => { store.addTrip(sejour, bagages, emails); setCopie(null); setTab('dashboard'); window.scrollTo(0, 0) }} />}
      {cherche && trip && <Recherche trip={trip} moi={monId} onAller={vaVoir} onClose={() => setCherche(false)} />}
      {ajoutOuvert && trip && (
        <ImportSejour key={trip.id} trip={trip} vid={monId} onClose={() => setAjoutOuvert(false)}
          onSave={ranger => { rangeDocument(ranger); setAjoutOuvert(false) }} />
      )}
      {importLien !== null && (
        <ImportSejour key={importLien} depart={importLien} onClose={() => setImportLien(null)}
          onSave={(sejour, bagages, suite) => { store.addTrip(sejour, bagages); setTab('dashboard'); window.scrollTo(0, 0); setImportLien(suite || null) }} />
      )}
      {(showTripForm || editingTrip) && (
        <TripForm
          initial={editingTrip} actuel={editingTrip && trips.find(t => t.id === editingTrip.id)}
          onImport={() => { setShowTripForm(false); setModele(null); setImportLien('') }}
          onSave={tripData => {
            if (editingTrip) editingTrip.closed ? avertir('Ce séjour est clos. Rouvre-le pour le changer.') : enregistre(editingTrip.id, tripData)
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
        const enAttente = isAdminManaging || trip.ownerUid === store.uid ? (trip.invitedEmails || []).filter(m => !invitedDaysOf(trip, m)) : []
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
                  enAttente.forEach(m => inviteEmail(trip.id, m, jours).catch(e => console.warn('Invitation :', e.code))) // sans leur renvoyer d'e-mail
                }
                programme(update)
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
                    <small>Décoche si tu y vas sans les autres : ils gardent leurs jours et ne paient pas pour les tiens.</small>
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
          canInvite={peutInviter} moi={monId} lecteur={lecteur} uid={uid} admin={isAdminManaging} onDroits={d => modifie({ droits: d })}
          onConfier={async v => {
            try { await confieSejour(trip.id, trip.ownerUid, v.uid); avertir(`${v.name} organise maintenant ce séjour.`); setShowVoyageurs(false) } catch (e) { console.warn('Confier :', e.code); avertir(e.code === 'permission-denied' ? "Ça demande les dernières règles Firebase. L'administrateur du site doit les publier." : "Ça n'a pas marché. Réessaie dans un instant.") }
          }}
          onAdd={(name, email, days) => {
            const e = email?.trim().toLowerCase()
            if (e && dejaLa(e)) return avertir(`${e} est déjà dans le séjour.`)
            modifie(t => ({ voyageurs: [...(t.voyageurs || []), { id: genId('v'), name, email: e || null, ...(days && { days }) }] }))
            if (e) invite(trip.id, e, days).then(r => ditInvite(e, r))
          }}
          onRemove={(vId, garde) => {
            const v = trip.voyageurs.find(x => x.id === vId)
            modifie(t => retire(t, vId, garde))
            if (trip.closed || !peutInviter) return
            if (v.uid) removeMember(trip.id, v.uid).catch(e => console.warn('Retrait :', e.code))
            else if (v.email && trip.invitedEmails?.includes(v.email.toLowerCase())) uninviteEmail(trip.id, v.email).catch(e => console.warn('Retrait :', e.code))
          }}
          onUpdateEmail={(vId, email) => {
            const e = email.trim().toLowerCase()
            if (dejaLa(e, vId)) return avertir(`${e} est déjà dans le séjour.`)
            modifie(t => ({ voyageurs: t.voyageurs.map(v => (v.id === vId ? { ...v, email: e } : v)) }))
            invite(trip.id, e, trip.voyageurs.find(v => v.id === vId)?.days || null).then(r => ditInvite(e, r))
          }}
          onRegime={regime} onUpdateVoyageur={(vId, changes) => modifie(t => ({ voyageurs: t.voyageurs.map(v => (v.id === vId ? { ...v, ...changes } : v)) }))}
          onVisage={poseVisage}
          onClose={() => setShowVoyageurs(false)}
        />
      )}

      {showAI && trip && (
        <AIRandoSearch
          trip={trip}
          destination={destName || trip.name}
          days={destDays}
          targetDayId={aiTargetDayId}
          onSelectActivity={handleAIResult} onRetire={(dayId, actId) => surActivite(dayId, actId, () => [])}
          onClose={() => setShowAI(false)}
        />
      )}
    </div>
  )
}
