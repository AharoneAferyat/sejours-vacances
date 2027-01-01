import { useState, useEffect, useMemo, useRef } from 'react'
import { getTodayStr, genId, lisTexte, retiens, liensDans } from './utils/base'
import { validateShareCode, remplissage, removeMember, uninviteEmail, confieSejour } from './firebase'
import { OPTIONS } from './options'
import { BLOQUE } from './utils/robots'
import { avertir, demander } from './utils/dire'
import { useStore, useAdmin } from './hooks/useSejours'
import { retire, monCout, seulementMoi, datesOf, isPartial, isThere, tripDates, verrouille } from './utils/sejour'
import { TripHeader, gareDe, useTrain } from './ecrans/EnTete'
import { passe, montreLigne, useEnLigne, entretient } from './utils/appareil'
import { JoinTripModal, Landing } from './ecrans/Accueil'
import { useWeather, situe } from './hooks/useWeather'
import { cleFuseau } from './utils/monnaies'
import { aEmporter, surAffaire } from './utils/bagages'
import { Logo, Vide, Volets } from './ecrans/Elements'
import { typeDe } from './data/defaults'
import { actionsDe } from './utils/actions'
import { plusTard, toutCharge } from './utils/plusTard'

// Chaque écran est dans un fichier à part, qui arrive juste après l'ouverture du site (voir plusTard)
const ImportSejour = plusTard(() => import('./ecrans/Import').then(m => m.ImportSejour))
const AdminPanel = plusTard(() => import('./ecrans/Admin').then(m => m.AdminPanel))
const FAQ = plusTard(() => import('./ecrans/Aide').then(m => m.FAQ))
const Famille = plusTard(() => import('./ecrans/Famille').then(m => m.Famille))
const Carnet = plusTard(() => import('./ecrans/Carnet').then(m => m.Carnet))
const Legal = plusTard(() => import('./ecrans/Legal').then(m => m.Legal))
const Exemple = plusTard(() => import('./ecrans/MesSejours').then(m => m.Exemple))
const EmptyState = plusTard(() => import('./ecrans/MesSejours').then(m => m.EmptyState))
const Tableau = plusTard(() => import('./ecrans/MesSejours').then(m => m.Tableau))
const Dupliquer = plusTard(() => import('./ecrans/MesSejours').then(m => m.Dupliquer))
const Dashboard = plusTard(() => import('./ecrans/Sejour').then(m => m.Dashboard))
const Planning = plusTard(() => import('./ecrans/Planning').then(m => m.Planning))
const RechercheIA = plusTard(() => import('./ecrans/RechercheIA').then(m => m.AIRandoSearch))
const InfosTab = plusTard(() => import('./ecrans/Infos').then(m => m.InfosTab))
const Voitures = plusTard(() => import('./ecrans/Organisation').then(m => m.Voitures))
const Budget = plusTard(() => import('./ecrans/Budget').then(m => m.Budget))
const GlobalBudget = plusTard(() => import('./ecrans/Budget').then(m => m.GlobalBudget))
const Bagages = plusTard(() => import('./ecrans/Bagages').then(m => m.Bagages))
const TripForm = plusTard(() => import('./ecrans/Formulaire').then(m => m.TripForm))
const AjouteEtape = plusTard(() => import('./ecrans/Formulaire').then(m => m.AjouteEtape))
const VoyageursModal = plusTard(() => import('./ecrans/Voyageurs').then(m => m.VoyageursModal))
const Account = plusTard(() => import('./ecrans/Compte').then(m => m.Account))
const Recherche = plusTard(() => import('./ecrans/Recherche').then(m => m.Recherche))
const Invitations = plusTard(() => import('./ecrans/Compte').then(m => m.Invitations), true)
const ConfirmEmail = plusTard(() => import('./ecrans/Compte').then(m => m.ConfirmEmail), true)
const Alertes = plusTard(() => import('./ecrans/Plan').then(m => m.Alertes), true)
const BonJour = plusTard(() => import('./ecrans/Planning').then(m => m.BonJour), true)
// Les habitués vont droit à leur séjour : tout part en même temps
if (wasConnected()) toutCharge()


// L'écran arrive parfois un peu après le raccourci
const vaAuxBillets = (essais = 20) => { const e = document.getElementById('billets'); if (e) e.scrollIntoView({ block: 'start' }); else if (essais > 0) setTimeout(() => vaAuxBillets(essais - 1), 150) }

// L'IA écrit « 12 € » ou « gratuit » : le planning attend un nombre
const prixDe = p => { const n = /\d+(?:[.,]\d+)?/.exec(String(p ?? ''))?.[0]; return n ? n.replace(',', '.') : '' }

// Ce navigateur a-t-il déjà été connecté ? (évite d'afficher la page d'accueil une seconde aux habitués)
function wasConnected() {
  return lisTexte('q9_connecte') === '1'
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
  const plein = useMemo(() => remplissage(trip), [trip])
  const today = getTodayStr()

  // Helper: get ALL days across all destinations (for stats, dashboard, budget)
  const getAllDays = (t) => {
    if (!t) return []
    if (t.destinations?.length > 0) return t.destinations.flatMap(d => d.days || [])
    return t.days || []
  }

  // Multi-destination resolution
  const isMultiDest = trip?.destinations?.length > 0
  const destinations = isMultiDest ? trip.destinations : (trip ? [{ id: 'default', name: trip.destination, startDate: trip.startDate, endDate: trip.endDate, color: trip.color, lat: trip.lat, lon: trip.lon, devise: trip.devise || '', headerPhoto: trip.headerPhoto, accommodation: trip.accommodation, accommodationPhone: trip.accommodationPhone, days: trip.days || [] }] : [])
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

  // Le lieu est trouvé tout seul, au logement si on a son adresse, sinon à la ville : c'est ce qui permet la météo et les distances
  const lieu = trip && !isAdminManaging && !verrouille(trip, store.uid) && !(destLat && destLon) ? [(isMultiDest ? activeDest?.accommodation : destAccommodation) || '', destName] : null
  const lieuxCherches = useRef(new Set())
  useEffect(() => {
    const cle = `${trip?.id}|${activeDest?.id}|${lieu?.join('|')}`
    if (!lieu?.join('').trim() || lieuxCherches.current.has(cle)) return
    lieuxCherches.current.add(cle)
    situe(...lieu).then(res => {
      if (!res) return
      const pos = { lat: res.lat, lon: res.lon }
      store.updateTrip(trip.id, t => (isMultiDest
        ? { destinations: (t.destinations || []).map(d => (d.id === activeDest.id ? { ...d, ...pos } : d)) }
        : pos))
    })
  }, [trip?.id, activeDest?.id, lieu?.join('|')])

  const vid = isAdminManaging ? (trip?.voyageurs?.some(v => v.id === adminVid) ? adminVid : (trip?.voyageurs?.find(v => v.uid === admin.uid) || trip?.voyageurs?.[0])?.id || null) : store.activeVoyageurId

  // ALL hooks must be called before any conditional returns (React rules of hooks)
  const { weather: meteo } = useWeather(destLat, destLon)
  // Le fuseau du lieu dit aussi quelle monnaie on y utilise
  useEffect(() => { const cle = cleFuseau(destLat, destLon); if (cle && meteo?.zone) retiens(cle, meteo.zone) }, [destLat, destLon, meteo?.zone])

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
          ? <><p>{store.loadError === 'robots' ? BLOQUE : store.loadError === 'unavailable' ? "Tes séjours n'ont pas pu être chargés. Vérifie ta connexion internet." : `Tes séjours n'ont pas pu être chargés, mais ils ne sont pas perdus. Le site a un souci (${store.loadError}).`}</p><button className="q9-btn q9-jaune" onClick={() => window.location.reload()}>Réessayer</button><button className="q9-lien" onClick={store.signOut}>Se déconnecter</button></>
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
  const mesAffaires = trip?.voyageurData?.[monId] || {}, maValise = aEmporter(mesAffaires)
  const autre = monId !== vid ? tripVoyageurs.find(v => v.id === vid)?.name : ''
  const depense = trip ? monCout(trip, monId).total : 0
  const selectTrip = id => { if (isAdminManaging) { admin.choisit(id); if (gareDe(tab) < 0) setTab('dashboard') } else if (id !== trip?.id || gareDe(cible.current) < 0) passe(() => { store.setActiveTrip(id); window.scrollTo(0, 0); if (gareDe(cible.current) < 0) poseTab('dashboard') }) }

  ouvreSejour.current = id => { if (trips.some(t => t.id === id)) { selectTrip(id); setTab('dashboard') } }

  // Le raccourci ouvre le séjour en cours, sinon celui déjà ouvert
  raccourci.current = quoi => {
    const cours = trips.find(t => !t.archived && t.startDate <= today && t.endDate >= today) || trip
    if (!cours) return
    if (cours.id !== trip?.id) store.setActiveTrip(cours.id)
    if (quoi === 'depense') { poseTab('budget'); setDepenseOuverte(true) }
    if (quoi === 'billet') { poseTab('infos'); setTimeout(() => vaAuxBillets(), 400) }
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
  const actions = actionsDe({ trip, trips, jours: getAllDays(trip), store, admin, uid, monId, peutInviter })
  const { enregistre, clos, modifie, modifieComptes, lecteur, garde, programme, modifieInfos, rangeDocument, regime, poseVisage, surJour, surActivite, ajouteActivite, dejaLa, invite, ditInvite } = actions
  const ouvreModif = () => (trip.closed ? clos() : lecteur ? garde() : setEditingTrip(trip))
  const modifieSejour = t => { const x = trips.find(y => y.id === t.id); OPTIONS.droits && x.droits === 'lecture' && !isAdminManaging && x.ownerUid !== uid ? avertir('Seul l\'organisateur peut modifier ce séjour.') : setEditingTrip(x) }
  // Le séjour s'ouvre sans passage : le billet qui grandit couvre déjà l'écran
  const ouvreDirect = id => { if (isAdminManaging) admin.choisit(id); else store.setActiveTrip(id); poseTab('dashboard') }
  // Mon visage me suit partout ; celui d'un voyageur sans compte reste dans ce séjour
  const monVisage = moiLa?.avatar || store.avatar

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
        valise={tab !== 'bagages' ? maValise : aEmporter(affaires)} mien={tab !== 'bagages' ? mesAffaires : affaires} valiseDe={autre}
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
            {plein > 80 && <p className="q9-alerte" role="status"><b>Séjour presque plein ({Math.min(plein, 100)} %).</b> Supprime d'anciens messages, questions ou activités : à 100 %, les changements ne pourront plus être enregistrés.</p>}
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
              onToggleValise={id => modifie(t => ({ voyageurData: { ...t.voyageurData, [monId]: surAffaire(t.voyageurData?.[monId] || {}, id, i => ({ ...i, done: !i.done })) } }))}
              onUpdateActivity={(dayId, actId, fn) => surActivite(dayId, actId, a => [{ ...a, ...fn(a) }])}
              onUpdateTrip={enregistre}
              onScrollToDay={dayId => { setActiveDestIdx(Math.max(0, destinations.findIndex(d => d.days?.some(x => x.id === dayId)))); setScrollToDayId(dayId); setTab('planning') }}
              onAskAI={texte => { setDemandeIA(texte); setTab('ai') }}
              onAjouter={() => setAjoutOuvert(true)} onInvite={invite} onOpenVoyageurs={() => setShowVoyageurs(true)} setTab={setTab}
            />
          )}

        {/* PLANNING */}
        {tab === 'planning' && trip && <Planning trip={trip} days={destDays} voyageurs={tripVoyageurs} monId={monId} uid={isAdminManaging ? null : store.uid} lecteur={lecteur} tous={tousPlanning} setTous={setTousPlanning} versJour={scrollToDayId} onVu={() => setScrollToDayId(null)}
          actions={actions} onDates={ouvreModif} onIA={dayId => { setAiTargetDayId(dayId); setShowAI(true) }} setTab={setTab} />}

        {/* INFOS */}
        {tab === 'infos' && trip && (
            <InfosTab uid={isAdminManaging ? null : store.uid} voitures={OPTIONS.voitures && <Voitures key={'v' + trip.id} trip={trip} moi={monId} lecture={!!trip.closed} onChange={modifie} onDepense={d => { modifie(t => ({ expenses: [...(t.expenses || []), { ...d, id: genId('exp'), dayId: getAllDays(t).find(x => x.date === d.date)?.id || '', createdAt: Date.now() }] })); avertir('L\'essence est dans le budget.') }} />} moi={monId} onChange={modifieInfos} onAjouter={() => setAjoutOuvert(true)} onEditTrip={ouvreModif} trip={{...trip, destination: destName, accommodation: destAccommodation, accommodationPhone: activeDest?.accommodationPhone || trip.accommodationPhone, startDate: activeDest?.startDate || trip.startDate, endDate: activeDest?.endDate || trip.endDate, lat: destLat, lon: destLon, days: destDays}} onUpdateTrip={modifieInfos} />
        )}

        {/* BUDGET */}
        {tab === 'budget' && trip && (
            <Budget uid={isAdminManaging || store.exemple ? null : store.uid} trip={normalizedTrip} voyageurs={trip.voyageurs || []} activeVoyageurId={monId} onUpdate={modifieComptes} onProgramme={programme} ouvre={depenseOuverte} onOuvert={() => setDepenseOuverte(false)} />
        )}

        {/* BAGAGES */}
        {tab === 'bagages' && trip && <Bagages trip={trip} days={destDays} voyageurs={tripVoyageurs} vid={vid} monId={monId} autre={autre} prives={!isAdminManaging && store.verrou === true}
          onVoyageur={id => (isAdminManaging ? setAdminVid(id) : store.setActiveVoyageur(trip.id, id))} modifie={modifie} surJour={surJour} setTab={setTab} habitudes={store.habitudes} onHabitudes={!isAdminManaging && vid === monId ? store.poseHabitudes : null} />}

        {/* IA RANDOS */}
        {tab === 'ai' && trip && (
          <section className="q9-rouge"><div className="q9-in q9-etroit"><div className="q9-carte">
            <RechercheIA
              trip={trip} destination={destName || trip.name} logement={destAccommodation} days={destDays}
              targetDayId={null}
              onSelectActivity={handleAIResult} onRetire={(dayId, actId) => surActivite(dayId, actId, () => [])}
              onClose={() => setTab('planning')}
              inline={true} demande={demandeIA}
            />
          </div></div></section>
        )}
          <Volets />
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
      {showAddDest && trip && <AjouteEtape trip={trip} etapes={isMultiDest ? trip.destinations : [{ ...destinations[0], id: 'dest_original', name: trip.destination || trip.name }]} voyageurs={tripVoyageurs} monId={monId} chef={peutInviter} onClose={() => setShowAddDest(false)}
        onAjoute={(changes, etape) => { programme(changes); setActiveDestIdx(changes.destinations.indexOf(etape)); setShowAddDest(false) }} />}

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
            if (v.uid) removeMember(trip.id, v.uid, trip.ownerUid).then(liens => liens && avertir(`${v.name} n'est plus dans le séjour. Les anciens liens d'invitation sont coupés : crées-en un nouveau si tu attends encore quelqu'un.`), e => console.warn('Retrait :', e.code))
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
        <RechercheIA
          trip={trip}
          destination={destName || trip.name} logement={destAccommodation}
          days={destDays}
          targetDayId={aiTargetDayId}
          onSelectActivity={handleAIResult} onRetire={(dayId, actId) => surActivite(dayId, actId, () => [])}
          onClose={() => setShowAI(false)}
        />
      )}
    </div>
  )
}
