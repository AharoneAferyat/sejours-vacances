import { useState, useRef, useEffect, useMemo } from 'react'
import { Icon, Vide, ChampDate, Coche, Fenetre } from './Elements'
import { getTodayStr, ajouteJours, genId, formatDate, ecart, periode } from '../utils/base'
import { demander, avertir, brancheRetour } from '../utils/dire'
import { entreBillet, calme, passe } from '../utils/appareil'
import { tripPhoto } from '../utils/images'
import { Volets } from './Plan'
import { fixTrip } from '../hooks/useSejours'
import { sejourExemple, exemple, PHASES, MODELES } from '../utils/exemple'
import { rangeEtapes } from '../utils/actions'

// ─── Tableau ───────────────────────────────────────────────────────────

const sansAccent = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
// 03 JANV : trois ou quatre lettres, comme sur un vrai panneau. L'année seulement si ce n'est pas celle-ci.
const depart = d => (d ? `${d.slice(8)} ${sansAccent(new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short' })).replace('.', '').slice(0, 4)}${d.slice(0, 4) === getTodayStr().slice(0, 4) ? '' : ' ' + d.slice(2, 4)}` : '?')

export function etatDe(t, today = getTodayStr()) {
  if (t.archived) return ['Archivé', 'parti']
  if (t.options?.length || t.dispos) return ['On hésite', 'hesite']
  if (!t.startDate) return ['Sans date', 'hesite']
  if ((t.endDate || t.startDate) < today) return ['Terminé', 'parti']
  if (t.startDate <= today) return ['En route', 'quai']
  return ecart(today, t.startDate) === 1 ? ['À quai', 'quai'] : ["À l'heure", 'heure']
}
// Les prochains d'abord, puis les séjours sans date, les passés du plus récent au plus ancien, et les archivés
const rang = (t, today) => (t.archived ? 3 : t.startDate && (t.endDate || t.startDate) < today ? 2 : t.startDate ? 0 : 1)

function Ligne({ t, actuel, mien, gestion, onSelect, onEdit, onDupliquer, onArchive, onDelete }) {
  const [ouvert, setOuvert] = useState(false), [etat, sorte] = etatDe(t), n = t.voyageurs?.length || 1
  const lieu = t.options?.length ? 'Vote en cours' : t.destinations?.length > 1 ? t.destinations.map(d => d.name).filter(Boolean)[0] : t.destination || t.name
  const retire = async () => await demander(gestion && !mien ? `Retirer cette personne de « ${t.name} » ? Le séjour continue pour les autres.` : mien ? `Supprimer « ${t.name} » pour tout le monde ? On ne peut pas revenir en arrière.` : `Quitter « ${t.name} » ? Le séjour reste chez les autres voyageurs.`) && onDelete(t.id)
  return (
    <li className={sorte}>
      <button className="q9-choisir" aria-current={actuel || undefined} aria-label={`${t.name}, ${t.startDate ? periode(t.startDate, t.endDate || t.startDate).toLowerCase() : 'sans date'}, ${n} voyageur${n > 1 ? 's' : ''}, ${etat.toLowerCase()}`}
        onClick={e => entreBillet(e.currentTarget, { photo: tripPhoto(t), nom: t.name }, () => onSelect(t.id))}>
        <span className="q9-dep-date"><Volets texte={depart(t.startDate)} /></span>
        <span className="q9-dep-lieu"><Volets large texte={sansAccent(lieu)} /><small>{t.name}</small></span>
        <span className="q9-dep-nb"><Volets texte={String(n)} /><small>à bord</small></span>
        <span className="q9-dep-etat">{etat}</span>
      </button>
      <button className="q9-dep-plus" aria-expanded={ouvert} aria-label={`Gérer ${t.name}`} onClick={() => setOuvert(x => !x)}><Icon name="plus" /></button>
      {ouvert && <div className="q9-dep-outils">
        <button onClick={() => onEdit(t)} aria-label={`Modifier ${t.name}`}>Modifier</button>
        {t.startDate && !gestion && <button onClick={() => onDupliquer(t)} aria-label={`Dupliquer ${t.name}`}>Dupliquer</button>}
        {!gestion && (t.archived || sorte === 'parti') && <button onClick={() => onArchive(t.id, !t.archived)}>{t.archived ? 'Désarchiver' : 'Archiver'}</button>}
        <button onClick={retire} aria-label={`${mien ? 'Supprimer' : gestion ? 'Retirer de' : 'Quitter'} ${t.name}`}>{mien ? 'Supprimer' : gestion ? 'Retirer' : 'Quitter'}</button>
      </div>}
    </li>
  )
}

// Le grand tableau des départs : tous mes séjours, une ligne chacun
export function Tableau({ trips, trip, uid, gestion, onNew, ...actions }) {
  const today = getTodayStr()
  const l = [...trips].sort((a, b) => rang(a, today) - rang(b, today) || (rang(a, today) > 1 ? -1 : 1) * (a.startDate || '').localeCompare(b.startDate || ''))
  return (
    <div className="q9-departs-tableau">
      <div className="q9-dep-tete" aria-hidden="true"><span>Départ</span><span>Destination</span><span>À bord</span><span>État</span></div>
      <ul className="q9-sejours">{l.map(t => <Ligne key={t.id} t={t} actuel={t.id === trip?.id} mien={t.ownerUid === uid} gestion={gestion} {...actions} />)}</ul>
      {!gestion && <button className="q9-btn q9-jaune" onClick={onNew}>Nouveau séjour</button>}
    </div>
  )
}

// ─── Exemple ───────────────────────────────────────────────────────────

const UID = 'exemple'
const MOI = { uid: UID, email: '', name: 'Léa', emailVerified: true }
const non = () => avertir("C'est un exemple. Crée ton compte pour préparer ton propre séjour.")

// Le même objet que `useStore`, mais gardé en mémoire : on peut tout essayer, rien ne part de l'appareil
function useStoreExemple(phase) {
  const [trip, setTrip] = useState(() => fixTrip(sejourExemple(phase, UID)))
  const ici = useRef(trip), [habitudes, poseHabitudes] = useState([])
  const pose = t => { ici.current = t; setTrip(t) }
  useEffect(() => brancheRetour(action => { const avant = ici.current; action(); return avant === ici.current ? null : () => pose(avant) }), [])
  return useMemo(() => ({
    exemple: true, trips: [trip], activeTrip: trip, activeTripId: trip.id, archives: {}, uid: UID, user: MOI, userEmail: '', userDisplayName: MOI.name,
    authLoading: false, dataLoaded: true, loadError: false, syncing: false, saveError: false, invitations: [], isAdmin: false,
    habitudes, poseHabitudes, tripVoyageurs: trip.voyageurs, activeVoyageurId: trip.activeVoyageurId,
    updateTrip: (id, changes) => { const t = ici.current; pose(fixTrip({ ...t, ...(typeof changes === 'function' ? changes(t) : changes) })) },
    setActiveVoyageur: (id, vid) => pose({ ...ici.current, activeVoyageurId: vid }), setActiveTrip: () => {},
    addTrip: non, deleteTrip: non, inviteToTrip: async () => { non(); return false },
  }), [trip, habitudes])
}

function Sejour({ Appli, phase, onQuitter, onCreer }) {
  const store = useStoreExemple(phase)
  return <Appli store={{ ...store, signOut: onQuitter, creer: onCreer }} />
}

// `cadre` : montré dans le petit téléphone de la page d'accueil
export function Exemple({ Appli, cadre, onQuitter, onCreer }) {
  const [phase, setPhase] = useState('pendant')
  exemple.actif = true
  useEffect(() => {
    exemple.actif = true
    return () => {
      exemple.actif = false
      try { Object.keys(localStorage).filter(k => k.includes('exemple-')).forEach(k => localStorage.removeItem(k)) } catch { /* pas de mémoire */ }
    }
  }, [])
  // Dans le petit téléphone, le train roule tout seul d'écran en écran, jusqu'à ce qu'on y touche
  useEffect(() => {
    if (!cadre || calme()) return
    let vu = false
    const oeil = new IntersectionObserver(l => { vu = l.at(-1).isIntersecting })
    oeil.observe(document.getElementById('root'))
    const id = setInterval(() => {
      const arrets = [...document.querySelectorAll('.q9-voie [data-tab]')], ici = arrets.findIndex(b => b.ariaCurrent === 'page')
      if (vu && !document.hidden && arrets.length) arrets[(ici + 1) % arrets.length].click()
    }, 3600)
    const stop = () => { clearInterval(id); oeil.disconnect() }
    window.addEventListener('pointerdown', stop, { once: true }); window.addEventListener('wheel', stop, { once: true })
    return () => { stop(); window.removeEventListener('pointerdown', stop); window.removeEventListener('wheel', stop) }
  }, [cadre])
  const va = p => p !== phase && passe(() => { setPhase(p); window.scrollTo(0, 0) }, PHASES.findIndex(x => x[0] === p) < PHASES.findIndex(x => x[0] === phase) ? 'retour' : 'avant')
  return (
    <>
      <div className={`q9 q9-exemple${cadre ? ' cadre' : ''}`} role="region" aria-label="Séjour exemple">
        {!cadre && <b>Exemple</b>}
        <div role="group" aria-label="À quel moment du séjour">{PHASES.map(([id, nom]) => <button key={id} aria-pressed={phase === id} onClick={() => va(id)}>{nom}</button>)}</div>
        {!cadre && <span><button className="q9-lien" onClick={onQuitter}>Quitter</button><button className="q9-btn q9-jaune" onClick={onCreer}>Créer le mien</button></span>}
      </div>
      <Sejour key={phase + getTodayStr()} Appli={Appli} phase={phase} onQuitter={onQuitter} onCreer={onCreer} />
    </>
  )
}

// ─── EmptyState ────────────────────────────────────────────────────────

// Aucun séjour à montrer : premier passage, ou tout est archivé
export function EmptyState({ archives = [], onOuvrir, onCreateTrip, onImport }) {
  return (
    <section className="q9-bleu q9-vide-accueil">
      <div className="q9-in">
      <Vide dessin="quai" titre="Le quai est désert" bouton="Préparer un séjour" onClick={() => onCreateTrip(null)}>{archives.length ? "Ton prochain séjour n'attend que toi." : "Ton premier séjour n'attend que toi."}</Vide>
      <h2>{archives.length ? 'Prépare le prochain séjour' : 'Crée ton premier séjour'}</h2>
      <p>Pars d'un modèle : la valise et le sac sont déjà remplis avec l'essentiel. Ou commence de zéro.</p>
      <div className="q9-modeles">
        {MODELES.map(m => <button key={m.id} className={`q9-bloc m-${m.id}`} onClick={() => onCreateTrip(m)}><span><strong>{m.titre}</strong>{m.desc}</span><u>Partir de ce modèle</u></button>)}
      </div>
      <p>Tu as trouvé un séjour sur un site ? Donne la page à l'IA, elle le prépare. Vous hésitez entre plusieurs ? Donne tous les liens, et votez.</p>
      <div className="q9-actions">
        <button className="q9-btn q9-jaune" onClick={onImport}>Donner une page à l'IA</button>
        <button className="q9-btn" onClick={() => onCreateTrip(null)}>Commencer de zéro</button>
      </div>
      {archives.length > 0 && (
        <div className="q9-archives">
          <h3>Tes séjours archivés</h3>
          <div className="q9-actions">{archives.map(t => <button key={t.id} className="q9-btn q9-vide" onClick={() => onOuvrir(t.id)}>{t.name}{t.startDate && `, ${t.startDate.slice(0, 4)}`}</button>)}</div>
        </div>
      )}
      </div>
    </section>
  )
}

// ─── copie ──────────────────────────────────────────────────────────────

// Repartir d'un ancien séjour : même programme, mêmes listes, à une autre date.
// Ce qui appartient au passé ne suit pas : dépenses, réservations, votes, notes, cases cochées.
export function copieSejour(trip, { nom, debut, monVid }) {
  const depart = (trip.destinations?.length ? rangeEtapes(trip.destinations).startDate : trip.startDate)
  const n = ecart(depart, debut), decale = d => (d ? ajouteJours(d, n) : '')
  const jours = l => (l || []).map(d => ({
    id: genId('day'), date: decale(d.date), label: formatDate(decale(d.date)), type: d.type || 'rando', validated: false,
    activities: (d.activities || []).filter(a => !a.skipped).map(a => ({ ...a, id: genId('act'), done: false, skipped: false, notes: [] })),
  }))
  const vide = l => (l || []).map(i => ({ ...i, id: genId('obj'), done: false, ...(i.bag === 'sol' && { bag: '' }) }))
  const mien = trip.voyageurData?.[monVid] || {}
  return {
    sejour: {
      id: genId('trip'), name: nom.trim() || trip.name, subtitle: trip.subtitle || '', destination: trip.destination || '', accommodation: trip.accommodation || '', accommodationPhone: trip.accommodationPhone || '', devise: trip.devise || '',
      startDate: debut, endDate: trip.destinations?.length ? decale(rangeEtapes(trip.destinations).endDate) : decale(trip.endDate), color: trip.color, lat: trip.lat ?? null, lon: trip.lon ?? null, headerPhoto: trip.headerPhoto || null,
      ...(trip.decor && { decor: trip.decor }), ...(trip.budget && { budget: trip.budget }),
      days: jours(trip.days), infoBlocks: (trip.infoBlocks || []).filter(b => !b.prive).map(b => ({ ...b, id: genId('info') })),
      ...(trip.destinations?.length && { destinations: trip.destinations.map(d => ({ ...d, id: genId('dest'), startDate: decale(d.startDate), endDate: decale(d.endDate), days: jours(d.days) })) }),
      taches: (trip.taches || []).map(t => ({ id: genId('tache'), texte: t.texte, vid: t.vid === 'chacun' ? 'chacun' : '', pour: decale(t.pour), fait: false })),
      ...(trip.prevu && { prevu: trip.prevu }), ...(trip.corvees?.liste?.length && { corvees: { liste: trip.corvees.liste, tours: [] } }),
      partage: (trip.partage || []).map(o => ({ id: genId('grp'), text: o.text, vid: '' })),
    },
    bagages: { valise: vide(mien.valise), sac: vide(mien.sac), ...(mien.bagages && { bagages: mien.bagages }) },
  }
}

// ─── Dupliquer ─────────────────────────────────────────────────────────

export function Dupliquer({ trip, uid, onCopie, onClose }) {
  const [nom, setNom] = useState(trip.name)
  const [debut, setDebut] = useState('')
  const [amis, setAmis] = useState(false)
  const moi = trip.voyageurs?.find(v => v.uid === uid)
  const emails = [...new Set((trip.voyageurs || []).filter(v => v !== moi && v.email).map(v => v.email.trim().toLowerCase()))]
  const passe = debut && debut < getTodayStr()
  const copie = e => {
    e.preventDefault()
    const { sejour, bagages } = copieSejour(trip, { nom, debut, monVid: moi?.id })
    onCopie(sejour, bagages, amis ? emails : [])
  }
  return (
    <Fenetre titre="Repartir de ce séjour" onClose={onClose} fermer="Annuler">
      <p style={{ marginBottom: '1rem' }}>Le programme, les listes et les infos sont copiés. Les dépenses, les réservations et les photos restent dans l'ancien.</p>
      <form onSubmit={copie}>
        <div className="form-group"><label htmlFor="copie-nom">Nom</label><input id="copie-nom" value={nom} maxLength={60} onChange={e => setNom(e.target.value)} /></div>
        <div className="form-group"><label htmlFor="copie-debut">Premier jour</label><ChampDate id="copie-debut" etiquette="Premier jour" value={debut} onChange={e => setDebut(e.target.value)} />{passe && <small>Cette date est déjà passée.</small>}</div>
        {emails.length > 0 && <div className="form-group"><Coche on={amis} onChange={setAmis}>Réinviter les mêmes personnes ({emails.length})</Coche></div>}
        <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={!debut}>Créer la copie</button>
      </form>
    </Fenetre>
  )
}
