import { demander } from '../utils/dire'
import { useEffect, useRef, useState } from 'react'
import Logo from './Logo'
import Icon from './Icon'
import Fenetre from './Fenetre'
import Film from './Film'
import Dupliquer from './Dupliquer'
import { useEnLigne } from '../utils/horsLigne'
import { resteAFaire } from '../utils/taches'
import ShareModal from './ShareModal'
import Rendezvous from './Rendezvous'
import { Paysage } from './Paysage'
import Voie, { TrainDuPont } from './Voie'
import BilletJours from './BilletJours'
import { couleurs } from '../utils/ciel'
import { decorDe, tombe } from '../utils/decor'
import { estPoinconne } from '../utils/billet'
import { useVisitPhotos } from '../utils/photos'
import { photoDest, tripPhoto } from '../utils/tripPhoto'
import { OPTIONS } from '../options'
import { getTodayStr, calcDayStats, formatDuration } from '../utils'
import { cap, ecart, enLettres, euros, jourCourt, jourMois, nombre, periode } from '../utils/texte'

const PAGES = {
  compte: ['Mon compte', 'Tes invitations et tes réglages'],
  globalbudget: ['Tous tes budgets', 'Séjour par séjour'],
  faq: ['Besoin d\'aide ?', 'Le tour du site en une minute, ou la réponse à ta question.'],
  carnet: ['Mes voyages', 'Tous les billets que tu as poinçonnés'],
  legal: ['Tes données', 'Ce que Wagon 9 garde, et ce que tu peux demander'],
  admin: ['Administration', 'Les comptes et les séjours du site'],
}

const s = n => (n > 1 ? 's' : '')

// Le grand titre et la phrase du haut, pour chaque écran
function titres(tab, { aFaire = 0, trip, days, valise, depense, nom, valiseDe, mesDates }) {
  if (PAGES[tab]) return PAGES[tab]
  if (!trip) return [nom ? `Bienvenue à bord, ${nom}` : 'Bienvenue à bord', 'Choisis une destination et des dates, ou donne un lien à l\'IA. Le décor, la photo et la météo suivent.']
  const lieu = trip.destination || trip.name
  const faits = valise.filter(i => i.done).length
  const manque = valise.length - faits
  if (tab === 'planning') {
    if (trip.options?.length) return ['Le planning attend', 'Il se remplira dès que vous aurez choisi où partir.']
    const t = calcDayStats(days.flatMap(d => d.activities || []))
    const total = [t.totalKm > 0 && `${nombre(t.totalKm)} km`, t.totalDplus > 0 && `${t.totalDplus} m de montée`, t.totalMin > 0 && `${formatDuration(t.totalMin)} d'activités`].filter(Boolean).join(', ')
    return [days.length ? `${cap(enLettres(days.length))} jour${s(days.length)} à ${lieu}` : lieu, [days.length && periode(days[0].date, days.at(-1).date), total].filter(Boolean).join('. ')]
  }
  if (tab === 'dashboard' && trip.options?.length) return [trip.name, 'Compare, vote, et on décide ensemble.']
  if (tab === 'ai') return [`Que faire à ${lieu} ?`, 'L\'IA connaît ta destination et ce qui est déjà prévu. Tu as 30 demandes par jour.']
  if (tab === 'budget') {
    if (!trip.budget) return [`Ton séjour te coûte ${euros(depense)}`, 'Fixe ton budget pour savoir ce qu\'il te reste.']
    return [depense > trip.budget ? `${euros(depense - trip.budget)} de trop` : `Il te reste ${euros(trip.budget - depense)}`, `Ton séjour te coûte ${euros(depense)}, sur ${euros(trip.budget)} prévus`]
  }
  if (tab === 'bagages') {
    const la = valiseDe ? `La valise de ${valiseDe}` : 'Ta valise'
    if (!valise.length) return [`${la} est vide`, 'Ajoute ce que tu veux emporter.']
    return [manque ? (faits >= valise.length / 2 ? `${la} est presque prête` : `${la} est à finir`) : `${la} est prête`, `${faits} affaire${s(faits)} sur ${valise.length} ${faits > 1 ? 'sont' : 'est'} dedans`]
  }
  if (tab === 'infos') return ['Tout est là', 'Adresses, horaires et numéros du séjour']

  // Écran « Séjour »
  const today = getTodayStr()
  if (!trip.startDate) return [lieu, 'Choisis des dates pour lancer le compte à rebours.']
  const avant = ecart(today, mesDates?.[0] || trip.startDate), apres = ecart(mesDates?.at(-1) || trip.endDate || trip.startDate, today)
  const n = trip.voyageurs?.length || 1
  const vides = (trip.days || []).filter(d => d.date >= today && !d.activities?.some(a => !a.skipped)).length
  const reste = [vides > 0 && `${enLettres(vides)} jour${s(vides)} à remplir`, aFaire > 0 && `${aFaire === 1 ? 'une' : enLettres(aFaire)} chose${s(aFaire)} à faire`, manque > 0 && 'ta valise à finir'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' et $1')
  const phrase = reste ? `Il reste ${reste}.` : 'Tout est prêt.'
  if (apres > 0) return [`${lieu}, c'était bien`, apres === 1 ? 'Vous êtes rentrés hier.' : `Vous êtes rentrés il y a ${apres} jours.`]
  if (avant <= 0) return [`${lieu}, jour ${1 - avant}`, phrase]
  return [`${lieu}, ${avant === 1 ? 'c\'est demain' : `dans ${avant} jours`}`, `${n > 1 ? `Vous partez à ${enLettres(n)}. ` : ''}${phrase}`]
}

function Billet({ trip, arrivee, onChange, mesDates, onPoinconner }) {
  const du = mesDates?.[0] || trip.startDate, au = mesDates?.at(-1) || trip.endDate
  const nuits = du && au ? ecart(du, au) : 0
  const gens = trip.voyageurs || []
  const termine = trip.days?.length > 0 && trip.days.every(d => estPoinconne(d, getTodayStr()))
  return (
    <div className="q9-billet perce">
      <div className="q9-bande"><span>Billet de séjour</span><span>Wagon 9</span></div>
      <div className="q9-photo"><img src={tripPhoto(trip)} alt="" /><strong className={trip.name.length > 22 ? 'long' : undefined}>{trip.name}</strong>{termine && <em className="q9-tampon">Voyage terminé</em>}</div>
      <dl>
        {du && <div><dt>Départ</dt><dd>{jourCourt(du)}</dd></div>}
        {au && <div><dt>Retour</dt><dd>{jourCourt(au)}</dd></div>}
        {nuits > 0 && <div><dt>Durée</dt><dd>{nuits} nuit{s(nuits)}</dd></div>}
      </dl>
      <Rendezvous trip={trip} date={arrivee} onChange={onChange} />
      <div className="q9-talon">
        <dl><div><dt>À bord</dt><dd>{gens.slice(0, 5).map(v => v.name).join(', ')}{gens.length > 5 ? ` et ${gens.length - 5} de plus` : ''}</dd></div></dl>
        <svg aria-hidden="true" width="104" height="44" viewBox="0 0 104 44"><path d="M2 0V44M8 0V44M17 0V44M22 0V44M33 0V44M39 0V44M44 0V44M55 0V44M64 0V44M69 0V44M80 0V44M86 0V44M95 0V44M101 0V44" stroke="#1d1838" strokeWidth="3" /></svg>
      </div>
      <BilletJours key={trip.id} trip={trip} onPoinconner={onPoinconner} />
    </div>
  )
}

function MesSejours({ trips, trip, uid, gestion, onClose, onDupliquer, onSelect, onNew, onEdit, onDelete, onArchive }) {
  const rows = [...trips].sort((a, b) => !!a.archived - !!b.archived)
  const mine = t => t.ownerUid === uid
  const remove = async t => await demander(gestion && !mine(t) ? `Retirer cette personne de « ${t.name} » ? Le séjour continue pour les autres.` : mine(t) ? `Supprimer « ${t.name} » pour tout le monde ? On ne peut pas revenir en arrière.` : `Quitter « ${t.name} » ? Le séjour reste chez les autres voyageurs.`) && onDelete(t.id)
  return (
    <Fenetre titre="Mes séjours" onClose={onClose}>
      <ul className="q9-sejours">
        {rows.map(t => (
          <li key={t.id}>
            <button className="q9-choisir" aria-current={t.id === trip?.id || undefined} onClick={() => { onSelect(t.id); onClose() }}>
              <img src={tripPhoto(t)} alt="" />
              <span><b>{t.name}</b><small>{t.archived ? 'Archivé' : t.startDate ? `${jourMois(t.startDate)} au ${jourMois(t.endDate)}` : 'Sans date'}</small></span>
            </button>
            <div>
              <button className="btn" onClick={() => { onEdit(t); onClose() }} aria-label={`Modifier ${t.name}`}>Modifier</button>
              {t.startDate && !gestion && <button className="btn" onClick={() => onDupliquer(t)} aria-label={`Dupliquer ${t.name}`}>Dupliquer</button>}
              {t.archived && !gestion && <button className="btn" onClick={() => onArchive(t.id, false)}>Désarchiver</button>}
              <button className="btn btn-danger" onClick={() => remove(t)} aria-label={`${mine(t) ? 'Supprimer' : gestion ? 'Retirer de' : 'Quitter'} ${t.name}`}>{mine(t) ? 'Supprimer' : gestion ? 'Retirer' : 'Quitter'}</button>
            </div>
          </li>
        ))}
      </ul>
      {!gestion && <button className="q9-btn q9-jaune" style={{ width: '100%' }} onClick={() => { onNew(); onClose() }}>Nouveau séjour</button>}
    </Fenetre>
  )
}

// La barre du haut, toujours visible : les séjours (le prochain d'abord, les passés ensuite) et le compte
function Barre({ exemple, gestion, trips, trip, couleur, initiale, invitations, syncing, onAccueil, onSelect, onNew, onGerer, onCompte }) {
  const liste = useRef(null), enLigne = useEnLigne()
  const passe = t => !!t.endDate && t.endDate < getTodayStr()
  const rows = trips.filter(t => !t.archived || t.id === trip?.id).sort((a, b) =>
    passe(a) - passe(b) || (passe(a) ? -1 : 1) * (a.startDate || '9999').localeCompare(b.startDate || '9999'))

  // Le séjour ouvert reste visible quand la liste défile
  useEffect(() => {
    const ul = liste.current, li = ul?.querySelector('[aria-current]')?.parentElement
    if (li) ul.scrollTo({ left: li.offsetLeft - (ul.clientWidth - li.offsetWidth) / 2, behavior: 'smooth' })
  }, [trip?.id, trips.length])

  return (
    <div className={`q9-barre${trips.length ? '' : ' vide'}`} style={{ background: couleur }}>
      <button className="q9-accueil" onClick={onAccueil} aria-label="Wagon 9, retour au séjour"><Logo size={32} /></button>
      {trips.length > 0 && (
        <nav aria-label="Mes séjours">
          <ul ref={liste}>
            {rows.map(t => (
              <li key={t.id}>
                <button className="q9-onglet" aria-current={t.id === trip?.id || undefined} onClick={() => onSelect(t.id)}>
                  <b>{t.name}</b><small>{t.startDate ? `${jourMois(t.startDate)}${new Date(t.startDate).getFullYear() === new Date().getFullYear() ? '' : ' ' + t.startDate.slice(0, 4)}` : 'Sans date'}</small>
                </button>
              </li>
            ))}
            {!gestion && <li><button className="q9-onglet q9-plus" onClick={onNew}>Nouveau séjour</button></li>}
            {!exemple && <li><button className="q9-onglet q9-plus" onClick={onGerer}>Gérer</button></li>}
          </ul>
        </nav>
      )}
      <div className="q9-barre-compte">
        {!enLigne ? <small role="status" className="q9-coupe">Sans réseau</small> : syncing && <small role="status" className="q9-enregistre">Enregistrement…</small>}
        <button className="q9-moi" onClick={onCompte}><span aria-hidden="true">{initiale}</span>Mon compte{!!invitations && <i aria-label="Invitation reçue" />}</button>
      </div>
    </div>
  )
}

export default function TripHeader({ exemple, lecteur, onDiscord, gestion, monId, mesDates, arrivee, onChange, tab, setTab, train, trip, trips, days, valise, valiseDe, depense, uid, userName, initiale, invitations, isAdmin, syncing, etapes, etape, setEtape, onAddEtape,
  onSelectTrip, onNewTrip, onCopie, onEditTrip, onDeleteTrip, onUpdateTrip, onOpenVoyageurs, onSignOut, onAjouter, onPoinconner, meteo }) {
  const [ouvert, setOuvert] = useState(null) // null | 'sejours' | 'compte' | 'partage'
  const [copie, setCopie] = useState(null)
  const [c, setC] = useState(couleurs)
  useVisitPhotos(trips.filter(t => !t.archived || t.id === trip?.id).map(photoDest))

  // Le ciel suit l'heure, même si la page reste ouverte
  useEffect(() => { const id = setInterval(() => setC(couleurs()), 60000); return () => clearInterval(id) }, [])

  const page = !!PAGES[tab]
  const [titre, phrase] = titres(tab, { trip, days, valise, depense, nom: userName, valiseDe, mesDates, aFaire: resteAFaire(trip, monId).length })
  const grand = tab === 'dashboard' && trip && !trip.options?.length
  const fermer = () => setOuvert(null)
  const va = t => { setTab(t); fermer() }
  const compte = exemple ? [
    ['voyageurs', 'Voyageurs du séjour', () => { onOpenVoyageurs(); fermer() }],
    ['faq', 'Aide', () => va('faq')],
    ['compte', 'Créer mon compte', exemple.creer],
    ['sortie', "Quitter l'exemple", onSignOut],
  ] : [
    ['compte', invitations ? `Mes informations (${invitations} invitation${s(invitations)})` : 'Mes informations', () => va('compte')],
    trips.length > 0 && ['valise', 'Gérer mes séjours', () => setOuvert('sejours')],
    trip && ['voyageurs', 'Voyageurs du séjour', () => { onOpenVoyageurs(); fermer() }],
    OPTIONS.carnet && !gestion && trips.length > 0 && ['carnet', 'Mes voyages', () => va('carnet')],
    trips.length > 0 && ['globalbudget', 'Tous mes budgets', () => va('globalbudget')],
    ['faq', 'Aide', () => va('faq')],
    isAdmin && ['admin', 'Administration', () => va('admin')],
    ['sortie', 'Se déconnecter', () => { fermer(); onSignOut() }],
  ].filter(Boolean)

  return (
    <>
      <Barre exemple={!!exemple} gestion={gestion || !!exemple} trips={trips} trip={trip} couleur={c.near} initiale={initiale} invitations={invitations} syncing={syncing} onAccueil={() => setTab('dashboard')}
        onSelect={onSelectTrip} onNew={onNewTrip} onGerer={() => setOuvert('sejours')} onCompte={() => setOuvert('compte')} />
      <header className={`q9-hero${grand ? '' : ' court'}${train.tire ? ' tire' : ''}`} style={{ background: c.sky, '--gare': train.gare }}>
        <Paysage c={c} decor={page ? decorDe(null) : decorDe(trip, etapes.length > 1 ? etapes[etape]?.name : '')} ciel={page ? null : tombe(meteo)} />
        <TrainDuPont c={c} train={train} actif={!!trip} />
        <div className="q9-in">
          <div key={tab} className={`q9-glisse${train.retour ? ' retour' : ''}${grand ? ' q9-duo' : tab === 'faq' ? ' q9-duo q9-visite' : ''}`}>
            <div>
              <h1>{titre}</h1>
              {phrase && <p className="q9-lead">{phrase}</p>}
              {!page && trip && etapes.length > 1 && (
                <div className="q9-etapes-choix" role="group" aria-label="Étape du séjour">
                  {etapes.map((d, i) => <button key={d.id} className="q9-pilule" aria-pressed={i === etape} onClick={() => setEtape(i)}>{d.name}</button>)}
                </div>
              )}
              {grand && (
                <div className="q9-actions">
                  {!(trip.endDate < getTodayStr()) && <button className="q9-btn" onClick={() => document.getElementById('a-bord')?.scrollIntoView({ behavior: 'smooth' })}>Inviter un ami</button>}
                  <button className="q9-btn q9-vide" onClick={() => setOuvert('partage')}>Partager</button>
                  {!lecteur && <button className="q9-btn q9-vide" onClick={() => onEditTrip(trip)}>Modifier</button>}
                </div>
              )}
              {tab === 'faq' && <button className="q9-btn q9-vide" onClick={() => document.getElementById('questions')?.scrollIntoView({ behavior: 'smooth' })}>Chercher une réponse</button>}
              {tab === 'planning' && trip && !trip.options?.length && (
                <div className="q9-actions">
                  {!lecteur && <button className="q9-btn q9-jaune" onClick={() => setTab('ai')}>Demander à l'IA</button>}
                  <button className="q9-btn q9-vide" onClick={onAjouter}>Ajouter un billet, une info</button>
                  {!lecteur && <button className="q9-btn q9-vide" onClick={onAddEtape}>Ajouter une étape</button>}
                </div>
              )}
            </div>
            {tab === 'faq' && <Film auto />}
            {grand && <Billet trip={trip} arrivee={arrivee} onChange={onChange} mesDates={mesDates} onPoinconner={onPoinconner} />}
          </div>
        </div>
      </header>
      {trip && <Voie tab={tab} setTab={setTab} train={train} couleur={c.near} />}

      {ouvert === 'sejours' && <MesSejours gestion={gestion} onDupliquer={t => { setCopie(t); fermer() }} trips={trips} trip={trip} uid={uid} onClose={fermer} onSelect={onSelectTrip} onNew={onNewTrip} onEdit={onEditTrip} onDelete={onDeleteTrip} onArchive={(id, archived) => onUpdateTrip(id, { archived })} />}
      {ouvert === 'compte' && (
        <Fenetre titre={userName || 'Mon compte'} onClose={fermer}>
          {compte.map(([icon, nom, fn]) => <button key={icon} className="q9-entree" onClick={fn}><Icon name={icon} size={22} />{nom}</button>)}
        </Fenetre>
      )}
      {copie && <Dupliquer trip={trips.find(t => t.id === copie.id) || copie} uid={uid} onClose={() => setCopie(null)} onCopie={(...a) => { onCopie(...a); setCopie(null) }} />}
      {ouvert === 'partage' && <ShareModal trip={trips.find(t => t.id === trip.id)} uid={gestion || exemple ? null : uid} onDiscord={onDiscord} onClose={fermer} />}
    </>
  )
}
