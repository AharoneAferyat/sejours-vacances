import { ditBagages, bagagesAFinir } from '../utils/bagages'
import { useState, useRef, useEffect } from 'react'
import { Visage, Train, Barres, Paysage, couleurs, enChemin, decorDe, tombe } from './Dessins'
import { Logo, Icon, Fenetre, Fond, ChampHeure } from './Elements'
import { retiens, lisTexte, lis, getTodayStr, calcDayStats, formatDuration, jourNumero, cap, jourSemaine, nombre, enLettres, pluriel, periode, euros, ecart, jourCourt, jourMois } from '../utils/base'
import { calme, useEnLigne, useIncline } from '../utils/appareil'
import { EN } from '../langue'
import { resteAFaire, arrivees, rdvDu, texteRdv, dayLabel } from '../utils/sejour'
import { plusTard } from '../utils/plusTard'
import { estPoinconne, useVisitPhotos, tripPhoto, photoDest } from '../utils/images'
import { OPTIONS } from '../options'

// ─── Film ──────────────────────────────────────────────────────────────

const garde = v => retiens('q9_film_son', v)
const sansSon = () => lisTexte('q9_film_son') === 'non'
// Appareil réglé pour éviter les animations ou économiser les données : on attend un clic
const immobile = () => calme() || !!navigator.connection?.saveData

// La vidéo de présentation : en hauteur sur téléphone, en largeur ailleurs. `auto` la lance toute seule, avec le son.
export function Film({ auto = false }) {
  const [haut] = useState(() => window.matchMedia('(max-width: 640px)').matches)
  const [lancee, setLancee] = useState(false)
  const [coupe, setCoupe] = useState(false) // le navigateur a refusé le son
  const ref = useRef(null), refuse = useRef(false)
  const nom = (haut ? 'wagon9-telephone' : 'wagon9') + (EN ? '-en' : '')

  const lance = () => { setLancee(true); ref.current.play().catch(() => setLancee(false)) }
  useEffect(() => {
    const v = ref.current
    if (!auto || immobile()) return
    let parti = false
    v.muted = sansSon()
    setLancee(true)
    v.play().catch(e => {
      if (parti || e.name !== 'NotAllowedError') return
      // Page ouverte sans aucun clic : les navigateurs n'acceptent la vidéo que sans le son
      v.muted = true; refuse.current = true; setCoupe(true)
      v.play().catch(() => { if (!parti) { v.muted = false; setCoupe(false); setLancee(false) } })
    })
    return () => { parti = true; v.pause() }
  }, [auto])

  // La musique s'arrête quand la vidéo sort de l'écran, et reprend quand elle revient
  useEffect(() => {
    const v = ref.current
    let suspendue = false
    const o = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting && !v.paused) { suspendue = true; v.pause() }
      else if (e.isIntersecting && suspendue) { suspendue = false; v.play().catch(() => {}) }
    })
    o.observe(v)
    return () => o.disconnect()
  }, [])

  return (
    <div className={`q9-film${haut ? ' haut' : ''}`}>
      <video ref={ref} src={`/${nom}.mp4`} poster={`/${nom}.jpg`} preload="none" playsInline controls={lancee}
        onVolumeChange={e => { if (!e.target.muted) { refuse.current = false; setCoupe(false); garde('oui') } else if (!refuse.current) garde('non') }}
        aria-label="Présentation de Wagon 9 en vidéo, sans voix, avec les textes à l'écran" />
      {!lancee && <button onClick={lance}><svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26"><path d="M6 3.500V20.500L21 12Z" fill="currentColor" /></svg>Lancer la vidéo</button>}
      {lancee && coupe && <button className="q9-son" onClick={() => { ref.current.muted = false }}>Mettre le son</button>}
    </div>
  )
}

// ─── Rendezvous ────────────────────────────────────────────────────────

function FenetreRdv({ trip, date, onChange, onClose }) {
  const jours = arrivees(trip, date)
  const [rdv, setRdv] = useState(() => Object.fromEntries(jours.map(([d]) => [d, { heure: '', lieu: '', ...trip.rdv?.[d] }])))
  const change = (d, c) => setRdv(r => ({ ...r, [d]: { ...r[d], ...c } }))
  const enregistre = e => {
    e.preventDefault()
    onChange(t => ({ rdv: { ...t.rdv, ...Object.fromEntries(Object.entries(rdv).map(([d, r]) => [d, r.heure || r.lieu.trim() ? { heure: r.heure, lieu: r.lieu.trim() } : null])) } }))
    onClose()
  }
  return (
    <Fond onClose={onClose}>
      <form className="modal q9-rdv" role="dialog" aria-modal="true" aria-label="Rendez-vous" style={{ maxWidth: 460 }} onSubmit={enregistre}>
        <h2>On se retrouve où ?</h2>
        <p>{jours.length > 1 ? 'Un rendez-vous par jour d\'arrivée. Chacun voit le sien sur son billet.' : 'Le rendez-vous s\'affiche sur le billet de chacun.'}</p>
        {jours.map(([d, qui]) => (
          <fieldset key={d}>
            <legend>{jourNumero(d)}</legend>
            {qui.length > 0 && <small>{cap(qui.join(', '))}</small>}
            <div className="form-row">
              <div className="form-group"><label htmlFor={`rdv-h-${d}`}>Heure</label><ChampHeure id={`rdv-h-${d}`} etiquette="Heure du rendez-vous" value={rdv[d].heure} onChange={e => change(d, { heure: e.target.value })} /></div>
              <div className="form-group"><label htmlFor={`rdv-l-${d}`}>Lieu</label><input id={`rdv-l-${d}`} value={rdv[d].lieu} maxLength={120} onChange={e => change(d, { lieu: e.target.value })} placeholder="Gare, quai, parking…" /></div>
            </div>
          </fieldset>
        ))}
        <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Annuler</button><button className="btn btn-primary">Enregistrer</button></div>
      </form>
    </Fond>
  )
}

// Le rendez-vous d'un jour d'arrivée, et le bouton pour le choisir
export function Rendezvous({ trip, date, onChange }) {
  const [ouvert, setOuvert] = useState(false)
  const r = date && rdvDu(trip, date), modifiable = date >= getTodayStr() && !trip.closed
  if (!date || (!r && !modifiable)) return null
  return (
    <div className="q9-rendezvous">
      {r && <p><small>Rendez-vous, {dayLabel(date)}</small><b>{texteRdv(r)}</b></p>}
      {modifiable && <button type="button" className="q9-lien" onClick={() => setOuvert(true)}>{r ? 'Modifier' : `Ajouter un rendez-vous pour le ${dayLabel(date)}`}</button>}
      {ouvert && <FenetreRdv trip={trip} date={date} onChange={onChange} onClose={() => setOuvert(false)} />}
    </div>
  )
}

// ─── Voie ──────────────────────────────────────────────────────────────

// Le menu du séjour : une ligne de train, un arrêt par écran
export const GARES = [
  { id: 'dashboard', nom: 'Séjour' },
  { id: 'planning', nom: 'Planning' },
  { id: 'budget', nom: 'Budget' },
  { id: 'bagages', nom: 'Bagages' },
  { id: 'infos', nom: 'Infos' },
]

export const gareDe = tab => GARES.findIndex(g => g.id === (tab === 'ai' ? 'planning' : tab))

// Où est le train, et dans quel sens il roule. Hors de la ligne (compte, aide…), il attend au dernier arrêt.
// `tire` : position pendant qu'on le fait glisser (entre deux arrêts), sinon null.
export function useTrain(tab, setTab) {
  const [train, setTrain] = useState({ tab, gare: Math.max(0, gareDe(tab)), retour: false })
  const [tire, setTire] = useState(null)
  const prise = useRef(null)
  if (tab !== train.tab) {
    const gare = gareDe(tab)
    setTrain(gare < 0 ? { ...train, tab } : { tab, gare, retour: gare === train.gare ? train.retour : gare < train.gare })
  }

  // Attraper le train : il suit le doigt ou la souris, puis s'arrête à la gare la plus proche
  const poignee = {
    onPointerDown: e => {
      if (e.button) return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      prise.current = { x: e.clientX, gare: train.gare, pas: e.currentTarget.closest('.q9-roule').offsetWidth / GARES.length, dernier: e.clientX }
    },
    onPointerMove: e => {
      const p = prise.current
      if (!p || (tire === null && Math.abs(e.clientX - p.x) < 4)) return
      const bouge = e.clientX - p.dernier
      if (Math.abs(bouge) > 3) { p.dernier = e.clientX; setTrain(t => (t.retour === bouge < 0 ? t : { ...t, retour: bouge < 0 })) }
      setTire(Math.min(GARES.length - 1, Math.max(0, p.gare + (e.clientX - p.x) / p.pas)))
    },
    onPointerUp: e => {
      if (!prise.current) return
      const gare = Math.round(tire ?? train.gare)
      if (tire !== null) { retiens('q9_train', '1') }
      // Simple appui sur le train : il couvre un bouton du menu (le sien, ou un autre s'il est en route), donc on suit ce bouton
      const bouton = tire === null && document.elementsFromPoint(e.clientX, e.clientY).find(x => x.dataset?.tab)
      if (bouton) setTab(bouton.dataset.tab)
      else if (tire === null || gare !== train.gare) setTab(GARES[gare].id)
      prise.current = null; setTire(null)
    },
    onPointerCancel: () => { prise.current = null; setTire(null) },
  }
  return { gare: tire ?? train.gare, retour: train.retour, tire: tire !== null, poignee }
}

const jamaisTire = () => { try { return !localStorage.getItem('q9_train') } catch { return false } }

// Le grand train, posé sur le pont du paysage
export function TrainDuPont({ c, train, actif }) {
  return (
    <div className="q9-pont" aria-hidden="true">
      <div className={`q9-roule${train.tire ? ' tire' : ''}`} style={{ '--gare': train.gare }}>
        <div className="q9-prise" {...(actif ? train.poignee : { style: { cursor: 'default' } })}>
          {actif && jamaisTire() && !train.tire && <span className="q9-bulle">Fais-moi rouler !</span>}
          <svg className={train.retour ? 'retour' : ''} viewBox="452 262 382 48"><Train c={c} /></svg>
        </div>
      </div>
    </div>
  )
}

export function Voie({ tab, setTab, train, couleur }) {
  const proche = train.tire ? GARES[Math.round(train.gare)].id : null // l'arrêt où le train va s'arrêter
  return (
    <nav className="q9-voie" aria-label="Menu du séjour" style={{ '--rail': couleur }}>
      <ol>
        {GARES.map(g => (
          <li key={g.id}><button data-tab={g.id} className={proche === g.id ? 'proche' : undefined} aria-current={tab === g.id ? 'page' : undefined} onClick={() => setTab(g.id)}>{g.nom}</button></li>
        ))}
        <li className={`q9-roule${train.tire ? ' tire' : ''}`} style={{ '--gare': train.gare }} aria-hidden="true">
          <div className="q9-prise" {...train.poignee}>
            {jamaisTire() && !train.tire && <span className="q9-bulle">Fais-moi rouler !</span>}
            <svg className={train.retour ? 'retour' : ''} viewBox="0 0 52 22">
              <path d="M2 20V5Q2 2 5 2H34C43 2 48 10 50 20Z" fill="#ffc552" stroke={couleur} strokeWidth="2" />
              <path d="M7 7H14V12H7ZM18 7H25V12H18ZM29 7H35C38 7 41 9 42 12H29Z" fill={couleur} />
            </svg>
          </div>
        </li>
      </ol>
    </nav>
  )
}

// ─── BilletJours ───────────────────────────────────────────────────────

// La pince du contrôleur, vue de face : deux branches rouges et leurs mâchoires
const Pince = () => (
  <svg className="q9-pince" aria-hidden="true" viewBox="0 0 58 104">
    <g><path d="M29 40C20 52 12 66 13 96a5 5 0 0 0 10 0C23 72 27 58 36 46Z" fill="#d13f1f" stroke="#1d1838" strokeWidth="2.5" /><path d="M36 47 41 20Q42 10 33 6L29 12Q33 16 32 22L25 38Z" fill="#e9e6f2" stroke="#1d1838" strokeWidth="2.5" strokeLinejoin="round" /></g>
    <g><path d="M29 40C38 52 46 66 45 96a5 5 0 0 1-10 0C35 72 31 58 22 46Z" fill="#d13f1f" stroke="#1d1838" strokeWidth="2.5" /><path d="M22 47 17 20Q16 10 25 6L29 12Q25 16 26 22L33 38Z" fill="#e9e6f2" stroke="#1d1838" strokeWidth="2.5" strokeLinejoin="round" /></g>
    <circle cx="29" cy="42" r="5" fill="#ffc552" stroke="#1d1838" strokeWidth="2.5" />
  </svg>
)

// La bande des jours au bas du billet : un trou de poinçon par journée terminée.
// Les jours passés se poinçonnent tout seuls ; celui du jour se poinçonne d'un appui.
export function BilletJours({ trip, onPoinconner }) {
  const today = getTodayStr()
  const days = (trip.days || []).filter(d => d.date)
  const cle = `q9_poincons_${trip.id}`
  const faits = days.filter(d => estPoinconne(d, today)).map(d => d.id)
  // Les trous déjà vus ne refont pas l'animation à chaque visite
  const vus = useRef(null)
  if (!vus.current) vus.current = new Set(lis(cle, []))
  // L'animation attend que la bande soit à l'écran : sur téléphone, elle est sous le titre
  const bande = useRef(null), [vue, setVue] = useState(false)
  useEffect(() => {
    if (!bande.current) return
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVue(true); o.disconnect() } }, { threshold: .9 })
    o.observe(bande.current)
    return () => o.disconnect()
  }, [])
  useEffect(() => { if (vue) retiens(cle, faits) }, [vue, cle, faits.join()])
  const neufs = vue ? faits.filter(id => !vus.current.has(id)) : []

  if (!days.length || days.length > 21) return null
  return (
    <ol ref={bande} className="q9-poincons" aria-label="Journées du séjour">
      {days.map((d, i) => {
        const fait = faits.includes(d.id), jour = jourSemaine(d.date)
        const contenu = <><small aria-hidden="true">{jour.slice(0, days.length > 10 ? 1 : 3)}</small><span className="q9-cache">{jour} {Number(d.date.slice(8))}, {fait ? 'terminé' : d.date === today ? 'en cours, appuie pour poinçonner' : 'à venir'}</span></>
        return (
          <li key={d.id} className={[fait && 'troue', neufs.includes(d.id) && 'neuf', d.date === today && 'ici'].filter(Boolean).join(' ')} style={{ '--n': Math.max(0, neufs.indexOf(d.id)) }}>
            {d.date === today && onPoinconner ? <button aria-pressed={fait} onClick={() => { vus.current.delete(d.id); onPoinconner(d) }}>{contenu}</button> : <div>{contenu}</div>}
            {fait && <i aria-hidden="true" />}
            {neufs.length < 4 && neufs.includes(d.id) && <Pince />}
          </li>
        )
      })}
    </ol>
  )
}

// ─── TripHeader ────────────────────────────────────────────────────────

const ShareModal = plusTard(() => import('./Partage').then(m => m.ShareModal))

const PAGES = {
  sejours: ['Mes séjours', 'Touche une ligne pour monter à bord.'],
  compte: ['Mon compte', 'Tes invitations et tes réglages'],
  globalbudget: ['Tous tes budgets', 'Séjour par séjour'],
  faq: ['Besoin d\'aide ?', 'Le tour du site en une minute, ou la réponse à ta question.'],
  carnet: ['Mes voyages', 'Ta carte et tous les billets que tu as poinçonnés'],
  legal: ['Tes données', 'Ce que Wagon 9 garde, et ce que tu peux demander'],
  admin: ['Administration', 'Les comptes et les séjours du site'],
}


// Le grand titre et la phrase du haut, pour chaque écran
function titres(tab, { aFaire = 0, trip, days, valise, mien, depense, nom, valiseDe, mesDates }) {
  if (PAGES[tab]) return PAGES[tab]
  if (!trip) return [nom ? `Bienvenue à bord, ${nom}` : 'Bienvenue à bord', 'Choisis une destination et des dates, ou donne un lien à l\'IA. Le décor, la photo et la météo suivent.']
  const lieu = trip.destination || trip.name
  const faits = valise.filter(i => i.done).length
  const manque = valise.length - faits
  if (tab === 'planning') {
    if (trip.options?.length) return ['Le planning attend', 'Il se remplira dès que vous aurez choisi où partir.']
    const t = calcDayStats(days.flatMap(d => d.activities || []))
    const total = [t.totalKm > 0 && `${nombre(t.totalKm)} km`, t.totalDplus > 0 && `${t.totalDplus} m de montée`, t.totalMin > 0 && `${formatDuration(t.totalMin)} d'activités`].filter(Boolean).join(', ')
    return [days.length ? `${cap(enLettres(days.length))} jour${pluriel(days.length)} à ${lieu}` : lieu, [days.length && periode(days[0].date, days.at(-1).date), total].filter(Boolean).join('. ')]
  }
  if (tab === 'dashboard' && trip.options?.length) return [trip.name, 'Compare, vote, et on décide ensemble.']
  if (tab === 'ai') return [`Que faire à ${lieu} ?`, 'L\'IA connaît ta destination et ce qui est déjà prévu. Tu as 30 demandes par jour.']
  if (tab === 'budget') {
    if (!trip.budget) return [`Ton séjour te coûte ${euros(depense)}`, 'Fixe ton budget pour savoir ce qu\'il te reste.']
    return [depense > trip.budget ? `${euros(depense - trip.budget)} de trop` : `Il te reste ${euros(trip.budget - depense)}`, `Ton séjour te coûte ${euros(depense)}, sur ${euros(trip.budget)} prévus`]
  }
  if (tab === 'bagages') {
    if (!valise.length) return [ditBagages(mien, 'vide', valiseDe), 'Ajoute ce que tu veux emporter.']
    return [manque ? ditBagages(mien, faits >= valise.length / 2 ? 'presque' : 'finir', valiseDe) : ditBagages(mien, 'prete', valiseDe), `${faits} affaire${pluriel(faits)} sur ${valise.length} ${faits > 1 ? 'sont' : 'est'} dedans`]
  }
  if (tab === 'infos') return ['Tout est là', 'Adresses, horaires et numéros du séjour']

  // Écran « Séjour »
  const today = getTodayStr()
  if (!trip.startDate) return [lieu, trip.dispos ? 'Coche tes jours libres pour trouver une date ensemble.' : 'Choisis des dates pour lancer le compte à rebours.']
  const avant = ecart(today, mesDates?.[0] || trip.startDate), apres = ecart(mesDates?.at(-1) || trip.endDate || trip.startDate, today)
  const n = trip.voyageurs?.length || 1
  const vides = (trip.days || []).filter(d => d.date >= today && !d.activities?.some(a => !a.skipped)).length
  const reste = [vides > 0 && `${enLettres(vides)} jour${pluriel(vides)} à remplir`, aFaire > 0 && `${aFaire === 1 ? 'une' : enLettres(aFaire)} chose${pluriel(aFaire)} à faire`, manque > 0 && bagagesAFinir(mien)].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' et $1')
  const phrase = reste ? `Il reste ${reste}.` : 'Tout est prêt.'
  if (apres > 0) return [`${lieu}, c'était bien`, apres === 1 ? 'Vous êtes rentrés hier.' : `Vous êtes rentrés il y a ${apres} jours.`]
  if (avant <= 0) return [`${lieu}, jour ${1 - avant}`, phrase]
  return [`${lieu}, ${avant === 1 ? 'c\'est demain' : `dans ${avant} jours`}`, `${n > 1 ? `Vous partez à ${enLettres(n)}. ` : ''}${phrase}`]
}

function Billet({ trip, arrivee, onChange, mesDates, onPoinconner }) {
  const penche = useIncline()
  const du = mesDates?.[0] || trip.startDate, au = mesDates?.at(-1) || trip.endDate
  const nuits = du && au ? ecart(du, au) : 0
  const gens = trip.voyageurs || []
  const termine = trip.days?.length > 0 && trip.days.every(d => estPoinconne(d, getTodayStr()))
  return (
    <div className="q9-billet perce" ref={penche}>
      <div className="q9-bande"><span>Billet de séjour</span><span>Wagon 9</span></div>
      <div className="q9-photo"><img src={tripPhoto(trip)} alt="" /><strong className={trip.name.length > 22 ? 'long' : undefined}>{trip.name}</strong>{termine && <em className="q9-tampon">Voyage terminé</em>}</div>
      <dl>
        {du && <div><dt>Départ</dt><dd>{jourCourt(du)}</dd></div>}
        {au && <div><dt>Retour</dt><dd>{jourCourt(au)}</dd></div>}
        {nuits > 0 && <div><dt>Durée</dt><dd>{nuits} nuit{pluriel(nuits)}</dd></div>}
      </dl>
      <Rendezvous trip={trip} date={arrivee} onChange={onChange} />
      <div className="q9-talon">
        <dl><div><dt>À bord</dt><dd>{gens.slice(0, 5).map(v => v.name).join(', ')}{gens.length > 5 ? ` et ${gens.length - 5} de plus` : ''}</dd></div></dl>
        <Barres />
      </div>
      <BilletJours key={trip.id} trip={trip} onPoinconner={onPoinconner} />
    </div>
  )
}

// La barre du haut, toujours visible : les séjours (le prochain d'abord, les passés ensuite) et le compte
function Barre({ exemple, gestion, trips, trip, couleur, visage, initiale, invitations, syncing, onAccueil, onSelect, onNew, onGerer, onCompte, onChercher }) {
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
        {onChercher && <button className="q9-loupe" onClick={onChercher} aria-label="Chercher dans le séjour" title="Chercher dans le séjour"><Icon name="chercher" /></button>}
        <button className="q9-moi" onClick={onCompte}><span aria-hidden="true">{OPTIONS.avatars ? <Visage v={visage} taille={32} /> : initiale}</span><span className="q9-nom-compte"><em>Mon </em>compte</span>{!!invitations && <i aria-label="Invitation reçue" />}</button>
      </div>
    </div>
  )
}

export function TripHeader({ exemple, lecteur, onDiscord, onFamille, gestion, monId, mesDates, arrivee, onChange, tab, setTab, train, trip, trips, days, valise, mien, valiseDe, depense, uid, userName, visage, initiale, invitations, isAdmin, syncing, etapes, etape, setEtape, onAddEtape,
  onSelectTrip, onNewTrip, onEditTrip, onOpenVoyageurs, onSignOut, onAjouter, onPoinconner, onChercher, meteo }) {
  const [ouvert, setOuvert] = useState(null) // null | 'compte' | 'partage'
  const [c, setC] = useState(couleurs)
  useVisitPhotos(trips.filter(t => !t.archived || t.id === trip?.id).map(photoDest))

  // Le ciel suit l'heure, même si la page reste ouverte
  useEffect(() => { const id = setInterval(() => setC(couleurs()), 60000); return () => clearInterval(id) }, [])

  const page = !!PAGES[tab]
  const [titre, phrase] = titres(tab, { trip, days, valise, mien, depense, nom: userName, valiseDe, mesDates, aFaire: resteAFaire(trip, monId).length })
  const grand = tab === 'dashboard' && trip && !trip.options?.length
  const fermer = () => setOuvert(null)
  const chemin = page || !trip ? null : enChemin(trip, trip.startDate ? ecart(getTodayStr(), trip.startDate) : 0)
  const va = t => { setTab(t); fermer() }
  const compte = exemple ? [
    ['voyageurs', 'Voyageurs du séjour', () => { onOpenVoyageurs(); fermer() }],
    ['faq', 'Aide', () => va('faq')],
    ['compte', 'Créer mon compte', exemple.creer],
    ['sortie', "Quitter l'exemple", onSignOut],
  ] : [
    ['compte', invitations ? `Mes informations (${invitations} invitation${pluriel(invitations)})` : 'Mes informations', () => va('compte')],
    trips.length > 0 && ['valise', 'Gérer mes séjours', () => va('sejours')],
    trip && ['voyageurs', 'Voyageurs du séjour', () => { onOpenVoyageurs(); fermer() }],
    OPTIONS.carnet && !gestion && trips.length > 0 && ['carnet', 'Mes voyages', () => va('carnet')],
    trips.length > 0 && ['globalbudget', 'Tous mes budgets', () => va('globalbudget')],
    ['faq', 'Aide', () => va('faq')],
    isAdmin && ['admin', 'Administration', () => va('admin')],
    ['sortie', 'Se déconnecter', () => { fermer(); onSignOut() }],
  ].filter(Boolean)

  return (
    <>
      <Barre exemple={!!exemple} gestion={gestion || !!exemple} trips={trips} trip={trip} couleur={c.near} visage={visage} initiale={initiale} invitations={invitations} syncing={syncing} onAccueil={() => setTab('dashboard')}
        onSelect={onSelectTrip} onNew={onNewTrip} onGerer={() => setTab('sejours')} onCompte={() => setOuvert('compte')} onChercher={trip && OPTIONS.recherche ? onChercher : null} />
      <header className={`q9-hero${grand ? '' : ' court'}${train.tire ? ' tire' : ''}`} style={{ background: c.sky, '--gare': train.gare }}>
        <Paysage c={c} decor={page ? decorDe(null) : chemin?.decor || decorDe(trip, etapes.length > 1 ? etapes[etape]?.name : '')} ciel={page ? null : tombe(meteo)} />
        <TrainDuPont c={c} train={train} actif={!!trip} />
        <div className="q9-in">
          <div key={tab} className={`q9-glisse${train.retour ? ' retour' : ''}${grand ? ' q9-duo' : tab === 'faq' ? ' q9-duo q9-visite' : ''}`}>
            <div>
              <h1>{titre}</h1>
              {phrase && <p className="q9-lead">{phrase}{grand && chemin && ` ${chemin.dit}`}</p>}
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

      {ouvert === 'compte' && (
        <Fenetre titre={userName || 'Mon compte'} onClose={fermer}>
          {compte.map(([icon, nom, fn]) => <button key={icon} className="q9-entree" onClick={fn}><Icon name={icon} size={22} />{nom}</button>)}
        </Fenetre>
      )}
      {ouvert === 'partage' && <ShareModal trip={trips.find(t => t.id === trip.id)} uid={gestion || exemple ? null : uid} onDiscord={onDiscord} onFamille={onFamille} onClose={fermer} />}
    </>
  )
}
