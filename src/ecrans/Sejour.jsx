import { aEmporter, sansValise, ditBagages, dansMesBagages } from '../utils/bagages'
import { useState, useEffect, useSyncExternalStore } from 'react'
import { Fenetre, Fond, Icon, Choix, ChampDate, Coche, Menu, Logo, Nouveautes } from './Elements'
import { Dates, ChercheDates, Pistes } from './Pistes'
import { Faits, Details } from './Planning'
import { annulable, avertir, demander } from '../utils/dire'
import { getTodayStr, genId, ecart, jourMois, enLettres, enMinutes, cap, jourSemaine, nombre, jourNumero, euros, lis, retiens } from '../utils/base'
import { isOrganizer, isThere, datesOf, estFaite, rangeTaches, resasDu, avantHeure, rdvDu, texteRdv, reunit } from '../utils/sejour'
import { addPhoto, removePhoto, subscribeToPhotos } from '../firebase'
import { exemple, PHOTOS_EXEMPLE } from '../utils/exemple'
import { InvitePanel } from './Inviter'
import { WeatherStrip, Plan, SurPlace, Bord } from './Plan'
import { sansDoublon, Bagage } from './Bagage'
import { MonBillet, Reference } from './Infos'
import { aussiDu } from './Organisation'
import { useWeather } from '../hooks/useWeather'
import { OPTIONS } from '../options'
import { Mots, Bilan, Moments, momentDe, TicketSejour } from './Souvenirs'
import { MeteoEnBref } from './Bagages'
import { demandeIA, panneIA } from '../utils/ia'
import { promptQuestion, trieReponse, exemples, nomPage, verifie, promptControle, trieControle } from '../utils/question'
import { Visage } from './Dessins'

// ─── Taches ────────────────────────────────────────────────────────────

const IDEES = ['Réserver le train', 'Réserver le logement', "Vérifier les papiers d'identité", 'Louer le matériel', 'Prendre une assurance', 'Faire garder le chat']

const quand = pour => {
  const n = ecart(getTodayStr(), pour)
  return n < 0 ? `En retard, c'était pour le ${jourMois(pour)}` : n === 0 ? "À faire aujourd'hui" : n === 1 ? 'Pour demain' : `Avant le ${jourMois(pour)}`
}

function Modifier({ tache, voyageurs, moi, fin, onSave, onClose }) {
  const [t, setT] = useState(tache)
  const change = c => setT(x => ({ ...x, ...c }))
  return (
    <Fenetre titre="À faire" onClose={onClose} fermer="Annuler">
      <form onSubmit={e => { e.preventDefault(); if (t.texte.trim()) onSave({ ...t, texte: t.texte.trim() }) }}>
        <div className="form-group"><label htmlFor="tache-texte">Quoi ?</label><input id="tache-texte" value={t.texte} maxLength={120} onChange={e => change({ texte: e.target.value })} /></div>
        <div className="form-group"><label htmlFor="tache-qui">Qui s'en occupe ?</label>
          <Choix id="tache-qui" etiquette="Qui s'en occupe" value={t.vid || ''} onChange={e => change({ vid: e.target.value })}>
            <option value="">Personne pour l'instant</option>
            {voyageurs.map(v => <option key={v.id} value={v.id}>{v.id === moi ? 'Moi' : v.name}</option>)}
            {voyageurs.length > 1 && <option value="chacun">Chacun doit le faire</option>}
          </Choix></div>
        <div className="form-group"><label htmlFor="tache-pour">Pour quand ? (facultatif)</label><ChampDate id="tache-pour" etiquette="Pour quand" value={t.pour || ''} au={fin} onChange={e => change({ pour: e.target.value })} />
          {t.pour && <button type="button" className="q9-lien" onClick={() => change({ pour: '' })}>Sans date</button>}</div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}

// La liste du groupe avant le départ : qui fait quoi, et pour quand
export function Taches({ trip, moi, onChange }) {
  const [texte, setTexte] = useState('')
  const [ouverte, setOuverte] = useState(null)
  const parti = !!trip.startDate && trip.startDate <= getTodayStr() // sur place, on ne propose plus de réserver le train
  const taches = trip.taches || [], voyageurs = trip.voyageurs || []
  const change = fn => onChange(t => ({ taches: fn(t.taches || []) }))
  const deja = new Set(taches.map(t => t.texte.toLowerCase()))
  const nouvelle = t => ({ id: genId('tache'), texte: t.trim().slice(0, 120), vid: '', pour: '', fait: false })
  const ajoute = t => { if (t.trim() && !deja.has(t.trim().toLowerCase())) change(l => [...l, nouvelle(t)]); setTexte('') }
  const maj = (id, fn) => change(l => l.map(t => (t.id === id ? { ...t, ...fn(t) } : t)))
  const reste = taches.filter(t => !estFaite(t, moi)).length
  const retard = taches.some(t => !estFaite(t, moi) && t.pour && t.pour < getTodayStr())
  const qui = t => {
    if (t.vid === 'chacun') { const n = voyageurs.filter(v => t.faitPar?.[v.id]).length; return `Chacun : ${n} sur ${voyageurs.length} ${n > 1 ? 'ont' : 'a'} fini` }
    const v = voyageurs.find(x => x.id === t.vid)
    return v ? (v.id === moi ? "Tu t'en occupes" : `${v.name} s'en occupe`) : "Personne pour l'instant"
  }

  return (
    <section className={retard ? 'q9-rouge' : undefined} id="a-faire">
      <div className="q9-in q9-duo q9-haut">
        <div>
          <h2>{parti ? 'Encore à faire' : 'À faire avant de partir'}</h2>
          <p>{!taches.length ? 'Réserver, payer, louer : notez ici ce qui ne doit pas être oublié.' : reste ? `Il reste ${reste === 1 ? 'une' : enLettres(reste)} chose${reste > 1 ? 's' : ''} à faire${retard ? ', et une date est passée' : ''}.` : parti ? 'Tout est fait, profitez.' : 'Tout est fait, vous pouvez partir tranquilles.'}</p>
          {!parti && <div className="q9-idees">{IDEES.filter(t => !deja.has(t.toLowerCase())).slice(0, taches.length ? 3 : 5).map(t => <button key={t} onClick={() => ajoute(t)}>+ {t}</button>)}</div>}
        </div>
        <div className="q9-carte">
          <form className="q9-envie" onSubmit={e => { e.preventDefault(); ajoute(texte) }}>
            <input name="q9-chose-faire" aria-label="Chose à faire" value={texte} maxLength={120} onChange={e => setTexte(e.target.value)} placeholder="Payer l'acompte" />
            <button className="q9-btn q9-jaune">Ajouter</button>
          </form>
          <ul className="q9-groupe q9-taches">
            {rangeTaches(taches, moi).map(t => {
              const faite = estFaite(t, moi)
              return (
                <li key={t.id} data-ligne={t.id} className={faite ? 'faite' : undefined}>
                  <Coche on={faite} onChange={on => maj(t.id, x => (x.vid === 'chacun' ? { faitPar: { ...x.faitPar, [moi]: on } } : { fait: on }))}><b>{t.texte}</b>
                    <small>{qui(t)}</small>{t.pour && !faite && <small className={t.pour < getTodayStr() ? 'retard' : undefined}>{quand(t.pour)}</small>}</Coche>
                  {!t.vid && !faite && <button className="q9-btn" onClick={() => maj(t.id, () => ({ vid: moi }))}>Je m'en occupe</button>}
                  <Menu nom={t.texte} actions={[
                    ['Modifier', () => setOuverte(t), 'crayon'],
                    ['Supprimer', () => annulable(`« ${t.texte} » supprimé`, () => change(l => l.filter(x => x.id !== t.id))), 'corbeille'],
                  ]} />
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      {ouverte && <Modifier tache={ouverte} voyageurs={voyageurs} moi={moi} fin={parti ? trip.endDate : trip.startDate} onClose={() => setOuverte(null)} onSave={t => { maj(t.id, () => ({ texte: t.texte, vid: t.vid, pour: t.pour })); setOuverte(null) }} />}
    </section>
  )
}

// ─── JourJ ─────────────────────────────────────────────────────────────

const attente = m => (m < 1 ? 'maintenant' : m < 60 ? `dans ${m} min` : `dans ${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`)

function etats(activites, now) {
  const heures = activites.map(a => (a.startTime ? enMinutes(a.startTime) : null))
  const suivante = activites.findIndex((a, i) => !a.done && !a.skipped && heures[i] !== null && heures[i] >= now)
  return activites.map((a, i) => {
    if (a.skipped) return ['Annulé', 'annule']
    if (a.done) return ['Fait', 'fait']
    if (i === suivante) return [attente(heures[i] - now), 'suivant', heures[i] - now]
    if (heures[i] === null) return ['Quand vous voulez', '']
    if (heures[i] > now) return ['À l\'heure', '']
    const fin = a.endTime ? enMinutes(a.endTime) : heures[i] + (a.durationMin || 60)
    return fin > now ? ['En cours', 'cours'] : ['Passé', 'fait']
  })
}

// Le jour même : un panneau de gare avec la suite du programme, le temps et le sac à préparer
export function JourJ({ trip, moi, jour, numero, total, sac, onOpen, onAjouter, onPlanning, onBord }) {
  const [montre, setMontre] = useState(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(id) }, [])
  const { weather } = useWeather(trip.lat, trip.lon)
  const m = now.getHours() * 60 + now.getMinutes()
  // Sans heure : à la fin du panneau
  const activites = [...jour.activities].sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'))
  const lignes = etats(activites, m)
  const suivant = lignes.findIndex(l => l[1] === 'suivant'), cours = lignes.findIndex(l => l[1] === 'cours')
  const reste = lignes.some(l => l[1] === '')
  const affaires = sansDoublon([...sac.filter(o => !o.done).map(o => o.text), ...activites.filter(a => !a.done && !a.skipped).flatMap(a => a.gear || [])], sac.filter(o => o.done).map(o => o.text))
  const resas = resasDu(trip, jour.date, moi)
  const pluie = weather?.rainProb >= 50

  return (
    <section className="q9-nuit q9-jourj">
      {montre && <MonBillet r={montre} onClose={() => setMontre(null)} />}
      <div className="q9-in">
        <h2>{suivant >= 0 ? `Prochain départ ${lignes[suivant][0]}` : cours >= 0 ? 'C\'est en cours' : reste ? 'La journée est à vous' : activites.length ? 'Terminus pour aujourd\'hui' : 'Rien de prévu aujourd\'hui'}</h2>
        <p>Jour {numero} sur {total}{weather ? `. Il fait ${weather.temp}°${weather.label ? `, ${weather.label.toLowerCase()}` : ''}, et ${weather.tempMax}° au plus chaud${pluie ? '. Prends de quoi t\'abriter' : ''}` : ''}.</p>
        {rdvDu(trip, jour.date) && <p className="q9-dansac"><b>Rendez-vous</b> {texteRdv(rdvDu(trip, jour.date))}.</p>}
        {aussiDu(trip, jour.date, moi).map(t => <p key={t} className="q9-dansac">{t}.</p>)}
        {resas.length > 0 && <ul className="q9-resas-jour">{resas.map(r => <li key={r.id}><span><b>{[r.heure, r.titre].filter(Boolean).join(' ')}</b>{(r.lieu || r.place || r.note) && <small>{[r.lieu, r.place, avantHeure(r) && `sois là à ${avantHeure(r)}`, r.note].filter(Boolean).join(', ')}</small>}</span>{r.codes?.length ? <button className="q9-btn q9-jaune" onClick={() => setMontre(r)} aria-label={`Montrer le billet ${r.titre}`}>Montrer mon billet</button> : <Reference r={r} />}</li>)}</ul>}
        {activites.length > 0 && (
          <div className="q9-panneau">
            <div className="q9-panneau-tete" aria-hidden="true"><span>Heure</span><span>Destination</span><span>{String(now.getHours()).padStart(2, '0')}:{String(now.getMinutes()).padStart(2, '0')}</span></div>
            <ul>
              {activites.map((a, i) => (
                <li key={a.id} className={lignes[i][1] || undefined} style={{ '--n': i }}>
                  <button onClick={() => onOpen(a, jour)}><time>{a.startTime || '--:--'}</time><b>{a.title}</b><span>{lignes[i][0]}</span></button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {affaires.length > 0 && <p className="q9-dansac"><b>À mettre dans le sac</b> {affaires.slice(0, 8).join(', ')}{affaires.length > 8 ? ` et ${affaires.length - 8} autres` : ''}.</p>}
        <div className="q9-actions">
          <button className="q9-btn q9-jaune" onClick={onPlanning}>Voir le planning</button>
          <button className="q9-btn q9-vide" onClick={onAjouter}>Ajouter un billet, une info</button>
          {onBord && <button className="q9-btn q9-vide" onClick={onBord}>Ouvrir l'écran de bord</button>}
        </div>
      </div>
    </section>
  )
}

// ─── CestMoi ───────────────────────────────────────────────────────────

const RECENT = 14 * 86400000
const cle = id => `q9_moi_${id}`
const repondu = id => { try { return !!localStorage.getItem(cle(id)) } catch { return true } }

// Je viens d'arriver par un lien, et mon prénom était déjà dans la liste, ajouté à la main : suis-je cette personne ?
export function CestMoi({ trip, moi, uid, onChange }) {
  const [fini, setFini] = useState(() => repondu(trip.id))
  const v = trip.voyageurs?.find(x => x.id === moi && x.uid === uid), arrivee = +String(moi).match(/^v_(\d+)/)?.[1] || 0
  const libres = (trip.voyageurs || []).filter(x => !x.uid)
  if (fini || !v || trip.ownerUid === uid || trip.closed || !libres.length || Date.now() - arrivee > RECENT) return null
  const range = () => { setFini(true); try { localStorage.setItem(cle(trip.id), '1') } catch { /* pas de mémoire : la question reviendra */ } }
  return (
    <section className="q9-bleu"><div className="q9-in">
      <h2>Tu étais déjà dans la liste ?</h2>
      <p>On t'a peut-être ajouté avant ton arrivée. Touche ton prénom pour retrouver ta part des dépenses, tes jours et ta valise.</p>
      <div className="q9-actions">
        {libres.map(l => <button key={l.id} className="q9-btn q9-jaune" onClick={() => { range(); onChange(t => reunit(t, moi, l.id)); avertir(`C'est fait, tu es ${l.name}.`) }}>{l.name}, c'est moi</button>)}
        <button className="q9-btn" onClick={range}>Non, pas moi</button>
      </div>
    </div></section>
  )
}

// ─── Question ──────────────────────────────────────────────────────────

// Une question sur le séjour, l'IA répond avec ce qui y est noté. Rien n'est enregistré.
export function Question({ trip, moi, setTab }) {
  const [texte, setTexte] = useState('')
  const [fil, setFil] = useState([])
  const [cours, setCours] = useState('')
  const [erreur, setErreur] = useState('')

  const demande = async q => {
    const question = q.trim()
    if (!question || cours) return
    setErreur(''); setCours(question)
    try {
      const r = await demandeIA('gemini', { prompt: promptQuestion(trip, moi, question, fil) }), lu = r.ok && trieReponse(r.data)
      if (lu) { setFil(l => [...l, { question, ...lu }].slice(-4)); setTexte('') } else { setErreur(panneIA(r.error)); setTexte(question) }
    } catch { setErreur(panneIA('RESEAU')); setTexte(question) }
    setCours('')
  }
  const idees = exemples(trip, moi).filter(e => !fil.some(x => x.question === e))

  return (
    <section className="q9-question-sejour">
      <div className="q9-in q9-duo q9-haut">
        <div>
          <h2>Demande à ton séjour</h2>
          <p>Un horaire, un remboursement, qui apporte quoi : l'IA cherche dans ce qui est noté ici.</p>
        </div>
        <div className="q9-carte cadre">
          <div className="q9-fil" aria-live="polite">
            {fil.map((x, i) => (
              <div key={i}><p className="q9-moi-dit">{x.question}</p><div className="q9-ia-dit"><p>{x.reponse}</p>{x.page && <button className="q9-lien" onClick={() => setTab(x.page)}>Voir dans {nomPage(x.page)}</button>}</div></div>
            ))}
            {cours && <div><p className="q9-moi-dit">{cours}</p><p className="q9-ia-dit q9-cherche">Je cherche dans ton séjour</p></div>}
          </div>
          {!cours && idees.length > 0 && <div className="q9-idees">{idees.slice(0, fil.length ? 2 : 4).map(e => <button key={e} onClick={() => demande(e)}>{e}</button>)}</div>}
          <form className="q9-envie" onSubmit={e => { e.preventDefault(); demande(texte) }}>
            <input name="q9-question" aria-label="Ta question" value={texte} maxLength={300} onChange={e => setTexte(e.target.value)} placeholder="On part quand ?" />
            <button className="q9-btn q9-jaune" disabled={!!cours}>Demander</button>
          </form>
          <p className="q9-erreur" role="alert">{erreur}</p>
          {fil.length > 0 && <small>L'IA peut se tromper : pour un train ou un vol, vérifie sur ton billet.</small>}
        </div>
      </div>
    </section>
  )
}

// ─── Controleur ────────────────────────────────────────────────────────

// Le contrôleur passe avant le départ. On accepte (le point entre dans « À faire ») ou on ignore.
// Gardé sur l'appareil : mes billets « pour moi » servent au contrôle, le groupe ne doit rien en voir.
export function Controleur({ trip, moi, setTab, onChange }) {
  const cle = `q9_controle:${trip.id}:${moi}`
  const [vu, setVu] = useState(() => lis(cle, {})) // { passe, ia: [points], regles: [ids] }
  const [cours, setCours] = useState(false), [erreur, setErreur] = useState('')
  const pose = c => setVu(x => { const n = { ...x, ...c }; retiens(cle, n); return n })
  const regles = new Set(vu.regles || []), points = [...verifie(trip, moi), ...(vu.ia || [])].filter(p => !regles.has(p.id))
  const regle = id => pose({ regles: [...regles, id].slice(-80) })

  const controle = async () => {
    setCours(true); setErreur('')
    try {
      const r = await demandeIA('gemini', { prompt: promptControle(trip, moi, verifie(trip, moi)), exemple: 'controle' }), l = r.ok && trieControle(r.data)
      if (l) pose({ passe: Date.now(), ia: l })
      else setErreur(panneIA(r.error))
    } catch { setErreur(panneIA('RESEAU')) }
    setCours(false)
  }
  const accepte = p => {
    onChange(t => ((t.taches || []).some(x => x.texte.toLowerCase() === p.tache.toLowerCase()) ? {} : { taches: [...(t.taches || []), { id: genId('tache'), texte: p.tache, vid: '', pour: '', fait: false }] }))
    regle(p.id)
  }
  const n = points.length
  return (
    <section className="q9-soleil" id="controleur"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Contrôle avant départ</h2>
        <p>{n ? `${cap(n === 1 ? 'un' : enLettres(n))} point${n > 1 ? 's' : ''} à regarder.` : vu.passe ? 'Tout est en règle. Bon voyage !' : 'Rien ne manque dans ce que le site vérifie seul.'} {!vu.passe && 'L\'IA peut relire tout le séjour, pour trouver ce qui ne colle pas.'}</p>
        <button className="q9-btn q9-jaune" disabled={cours} onClick={controle}>{cours ? 'Le contrôleur passe…' : vu.passe ? 'Contrôler encore' : 'Appeler le contrôleur'}</button>
        <p className="q9-erreur" role="alert">{erreur}</p>
      </div>
      <div className="q9-carte" aria-live="polite">
        {n ? <ul className="q9-controle">{points.map(p => (
          <li key={p.id}><b>{p.titre}</b><p>{p.detail}</p>
            <div><button className="q9-btn" aria-label={`À faire : ${p.tache}`} onClick={() => accepte(p)}>Noter à faire</button><button className="q9-lien" onClick={() => setTab(p.page)}>Voir dans {nomPage(p.page)}</button><button className="q9-lien" aria-label={`Ignorer : ${p.titre}`} onClick={() => regle(p.id)}>Ignorer</button></div></li>
        ))}</ul> : <p className="q9-composte"><span aria-hidden="true">Contrôlé</span>{vu.passe ? 'Billet composté.' : 'Rien à signaler pour l\'instant.'}</p>}
        {(vu.ia || []).length > 0 && <small>L'IA peut se tromper : vérifie avant de changer une réservation.</small>}
      </div>
    </div></section>
  )
}

// ─── TrainCopains ──────────────────────────────────────────────────────

// Combien de fenêtres par wagon : le train passe sur plusieurs voies quand l'écran est étroit
const LARGES = [['(min-width: 1000px)', 6], ['(min-width: 640px)', 4]].map(([q, n]) => [window.matchMedia(q), n])
const places = () => LARGES.find(([m]) => m.matches)?.[1] || 3
const ecoute = f => { LARGES.forEach(([m]) => m.addEventListener('change', f)); return () => LARGES.forEach(([m]) => m.removeEventListener('change', f)) }

const valiseDe = (trip, v) => {
  const mien = trip.voyageurData?.[v.id], l = aEmporter(mien).filter(i => !i.consumed)
  if (sansValise(mien)) return !l.length ? 'Sac vide' : l.every(i => i.done) ? 'Sac prêt' : 'Sac en cours'
  return !l.length ? 'Valise vide' : l.every(i => i.done) ? 'Valise prête' : 'Valise en cours'
}
const Valisette = ({ prete }) => <svg aria-hidden="true" viewBox="-2 -2 44 44"><path d="M12 6V0H28V6" fill="none" stroke={prete ? '#ff7450' : '#fff'} strokeWidth="3" /><rect width="40" height="34" y="6" rx="6" fill={prete ? '#ff7450' : 'none'} stroke={prete ? '#ff7450' : '#fff'} strokeWidth="3" strokeDasharray={prete ? undefined : '5 4'} />{prete && <path d="M12 23L18 29L29 17" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}</svg>

// Qui est à bord : une fenêtre par voyageur, éteinte tant que l'invitation attend
export function TrainCopains({ trip, fini, onOuvrir }) {
  const n = useSyncExternalStore(ecoute, places), gens = trip.voyageurs || [], invites = (trip.invitedEmails || []).map(e => e.toLowerCase())
  const attend = v => !v.uid && !!v.email && invites.includes(v.email.toLowerCase())
  const tous = [...gens.map(v => ({ id: v.id, v, nom: v.name, la: !attend(v) })), ...invites.filter(e => !gens.some(v => v.email?.toLowerCase() === e)).map(e => ({ id: e, nom: e.split('@')[0], la: false }))]
  // La tête du train ferme toujours la marche à droite, sur la dernière voie
  const voies = []
  // et les fenêtres se partagent entre les wagons : 2 et 2 plutôt que 1 et 3
  const wagons = Math.ceil(tous.length / n)
  for (let i = 0, pris = 0; i < wagons; i++) { const t = Math.floor((tous.length + i) / wagons); voies.push(tous.slice(pris, pris += t)) }
  return (
    <div className="q9-copains">
      {voies.map((l, i) => (
        <ul key={i} className={i === voies.length - 1 ? 'tete' : undefined} style={{ '--n': Math.max(2, ...voies.map(x => x.length)) }}>
          {l.map(p => (
            <li key={p.id}><button onClick={onOuvrir} className={p.la ? 'la' : undefined}>
              <span className="q9-fenetre">{p.la ? <Visage v={p.v} buste /> : <b aria-hidden="true">?</b>}</span>
              <span className="q9-copain"><b>{p.nom}</b><small>{p.la ? !fini && <><Valisette prete={['Valise prête', 'Sac prêt'].includes(valiseDe(trip, p.v))} />{valiseDe(trip, p.v)}</> : 'Pas encore à bord'}</small></span>
            </button></li>
          ))}
          {i === voies.length - 1 && <li className="q9-nez" aria-hidden="true"><svg viewBox="0 0 130 150" preserveAspectRatio="none"><path d="M0 0H8C70 0 104 84 126 128L130 150H0Z" fill="#fff" /><path d="M8 28H24C52 32 72 62 84 88H8Z" fill="#1f4668" /></svg></li>}
        </ul>
      ))}
    </div>
  )
}

// ─── Dashboard ─────────────────────────────────────────────────────────

/* ── Activity Detail Modal (from hype up) ── */
function ActivityModal({ act, dayLabel, onClose, onValidate, onSkip, onGoTo }) {
  if (!act) return null
  return (
    <Fond onClose={onClose}>
      <div className="modal q9-fiche" role="dialog" aria-modal="true" aria-label={act.title}>
        <h2 className="q9-titre">{act.title}</h2>
        {act.subtitle && <p className="q9-fiche-sous">{act.subtitle}</p>}
        {(dayLabel || act.done || act.skipped) && <p className="q9-fiche-jour">{[dayLabel, act.done ? 'Déjà fait' : act.skipped && 'Pas fait'].filter(Boolean).join(' · ')}</p>}
        <Faits act={act} />
        <Details act={act} />
        <button className="q9-lien" onClick={() => { onClose(); onGoTo?.() }}>Voir au planning</button>
        <div className="modal-actions">
          <button className="btn" onClick={onClose}>Fermer</button>
          {!act.done && <button className="btn" aria-pressed={!!act.skipped} onClick={() => { onSkip?.(); onClose() }}>{act.skipped ? 'Remettre au programme' : 'Pas fait'}</button>}
          <button className="btn btn-primary" onClick={() => { onValidate(); onClose() }}>{act.done ? 'Pas encore fait' : "C'est fait"}</button>
        </div>
      </div>
    </Fond>
  )
}

/* ── Souvenir Photos per day ── */
const PAR_JOUR = 5 // photos par journée
function SouvenirPhotos({ trip, uid, all }) {
  const [envoi, setEnvoi] = useState(null) // { dayId, n, sur } pendant l'ajout
  const days = trip.days || []

  const compressImage = (file, maxWidth = 800, quality = 0.6) => {
    return new Promise((resolve, rate) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let w = img.width, h = img.height
        if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth }
        canvas.width = w; canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.onerror = rate
      img.src = URL.createObjectURL(file)
    })
  }

  const ajoutePhotos = async (dayId, e) => {
    const choisies = [...(e.target.files || [])]
    e.target.value = '' // la même photo peut être reprise plus tard
    if (!choisies.length || envoi) return
    if (exemple.actif) return avertir("C'est un exemple : tes photos ne sont pas ajoutées.")
    const place = PAR_JOUR - all.filter(p => p.dayId === dayId).length, lourdes = choisies.filter(f => f.size > 25 * 1024 * 1024).length
    const bonnes = choisies.filter(f => f.size <= 25 * 1024 * 1024), liste = bonnes.slice(0, place)
    let ratees = 0
    // Une à la fois : un vieux téléphone n'a pas la mémoire pour cinq photos ouvertes ensemble
    for (const [i, f] of liste.entries()) {
      setEnvoi({ dayId, n: i + 1, sur: liste.length })
      try {
        let data = await compressImage(f)
        if (data.length > 650000) data = await compressImage(f, 600, 0.4)
        await addPhoto(trip.id, uid, dayId, data)
      } catch (err) { console.warn('Photo :', err?.code || err?.message); ratees++ }
    }
    setEnvoi(null)
    const de = bonnes.length - liste.length, dit = [
      ratees && (ratees === 1 ? "Une photo n'a pas pu être ajoutée." : `${ratees} photos n'ont pas pu être ajoutées.`),
      lourdes && (lourdes === 1 ? 'Une photo dépasse 25 Mo.' : `${lourdes} photos dépassent 25 Mo.`),
      de > 0 && `${PAR_JOUR} photos par jour au maximum : ${de === 1 ? 'la dernière est restée' : `les ${de} dernières sont restées`} de côté.`,
    ].filter(Boolean).join(' ')
    if (dit) avertir(dit)
  }

  const retirePhoto = async photoId => {
    if (exemple.actif) return avertir("C'est un exemple : les photos restent en place.")
    if (!await demander('Supprimer cette photo ?')) return
    removePhoto(trip.id, photoId).catch(() => avertir("La photo n'a pas pu être supprimée."))
  }

  return (
    <ul className="q9-souvenirs">
      {days.map(day => {
        const photos = all.filter(p => p.dayId === day.id), plein = photos.length >= PAR_JOUR, ici = envoi?.dayId === day.id
        return (
          <li key={day.id}>
            <div className="q9-souvenirs-tete">
              <h3>{day.label}</h3>
              <label className={`btn${plein || envoi ? ' plein' : ''}`} aria-busy={ici}>
                {ici ? (envoi.sur > 1 ? `Photo ${envoi.n} sur ${envoi.sur}…` : 'Un instant…') : plein ? `${PAR_JOUR} photos, c'est complet` : 'Ajouter des photos'}
                <input name="q9-file" type="file" accept="image/*" multiple className="q9-cache" onChange={e => ajoutePhotos(day.id, e)} disabled={plein || !!envoi} aria-label={`Ajouter des photos, ${day.label}`} />
              </label>
            </div>
            {photos.length > 0 && (
              <div className="q9-souvenirs-photos">
                {photos.map((p, i) => (
                  <figure key={p.id}>
                    <img src={p.data} alt={`Souvenir ${i + 1}, ${day.label}`} loading="lazy" />
                    <button onClick={() => retirePhoto(p.id)} aria-label={`Supprimer la photo ${i + 1}, ${day.label}`}><Icon name="croix" size={18} /></button>
                  </figure>
                ))}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

const ENVIES = [['Une sortie sans trop marcher', 'Balade ou visite, à votre rythme'], ["Au chaud s'il pleut", 'Musée, spa, jeux'], ['Une bonne table du coin', 'Cuisine locale, tous budgets']]
const prevues = day => (day?.activities || []).filter(a => !a.skipped)

// Les activités d'une journée, comme les arrêts d'une ligne
function Arrets({ day, onOpen }) {
  return (
    <ul className="q9-arrets">
      {day.activities.map(a => (
        <li key={a.id} className={a.done || a.skipped ? 'fait' : undefined}>
          <time>{a.startTime}</time>
          <button onClick={() => onOpen(a, day)}><b>{a.title}</b><small>{a.skipped ? 'Non fait' : a.done ? 'Fait' : a.subtitle}</small></button>
        </li>
      ))}
    </ul>
  )
}

function Presence({ trip }) {
  const days = (trip.days || []).filter(d => d.date)
  return (
    <div className="q9-presence" tabIndex={0} role="region" aria-label="Présence de chacun, jour par jour">
      <table>
        <thead><tr><th><span className="q9-cache">Voyageur</span></th>{days.map(d => <th key={d.id} scope="col">{cap(jourSemaine(d.date).slice(0, 3))}. {Number(d.date.slice(8))}</th>)}</tr></thead>
        <tbody>
          {(trip.voyageurs || []).map(v => (
            <tr key={v.id}>
              <th scope="row">{v.name}{isOrganizer(v, trip) && <small>Organise</small>}</th>
              {days.map(d => { const la = isThere(v, d.date, trip); return <td key={d.id}><i className={la ? 'la' : undefined}><span className="q9-cache">{la ? 'Présent' : 'Absent'}</span></i></td> })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Dashboard({ lecteur, trip, complet, retrouve, uid, admin, chef, monId, sac, onChange, valise, depense, lieu, onToggleValise, onUpdateActivity, onUpdateTrip, onScrollToDay, onAskAI, onInvite, onOpenVoyageurs, onAjouter, setTab }) {
  const [selected, setSelected] = useState(null) // { actId, dayId }
  const [envie, setEnvie] = useState('')
  const [voirPhotos, setVoirPhotos] = useState(false)
  const [photos, setPhotos] = useState([])
  const [bilan, setBilan] = useState(false)
  const [dates, setDates] = useState(false)
  const [bord, setBord] = useState(false)
  const [ticket, setTicket] = useState(false)

  const today = getTodayStr()
  const days = trip.days || []
  const fini = !!trip.endDate && today > trip.endDate
  const avant = trip.startDate ? ecart(today, trip.startDate) : null
  const jour = days.find(d => d.date >= today) || days[0]
  const demain = avant <= 0 && jour ? days[days.indexOf(jour) + 1] : null
  const vide = days.find(d => d.date >= today && !prevues(d).length)
  const budget = trip.budget || 0
  // Les dates se cherchent à plusieurs, tant que personne n'est parti
  const cherche = OPTIONS.dispos && trip.dispos && !trip.closed && !fini && !(avant <= 0 && trip.startDate) && !trip.options?.length
  const peutDater = OPTIONS.dispos && chef && !trip.dispos && !trip.closed && !fini && !trip.options?.length && (avant === null || avant > 0) && (trip.voyageurs || []).length > 1
  const manque = valise.filter(i => !i.done), mien = complet.voyageurData?.[monId]

  // Photos souvenirs, seulement une fois le séjour terminé
  useEffect(() => {
    setPhotos([])
    if (fini && exemple.actif) return setPhotos(PHOTOS_EXEMPLE)
    if (fini) return subscribeToPhotos(trip.id, setPhotos)
  }, [fini, trip.id])

  const day = selected && days.find(d => d.id === selected.dayId)
  const act = day?.activities.find(a => a.id === selected.actId)
  const change = fn => onUpdateActivity(day.id, act.id, fn)
  const ouvrir = (a, d) => setSelected({ actId: a.id, dayId: d.id })
  const envoieEnvie = e => { e.preventDefault(); onAskAI(envie.trim()) }

  const somme = champ => days.reduce((t, d) => t + prevues(d).reduce((x, a) => x + (parseFloat(a[champ]) || 0), 0), 0)
  const km = somme('distanceKm'), montee = somme('dplus'), nb = days.reduce((t, d) => t + prevues(d).length, 0)

  return (
    <>
      {retrouve && <CestMoi key={'m' + trip.id} trip={complet} moi={monId} uid={uid} onChange={onChange} />}
      {OPTIONS.nouveautes && !admin && <Nouveautes key={trip.id} trip={complet} moi={monId} />}
      {OPTIONS.surPlace && !fini && !trip.options?.length && <SurPlace key={'h' + trip.id} trip={trip} complet={complet} vid={monId} lieu={lieu} />}
      {(OPTIONS.message || OPTIONS.sondage) && !(trip.closed && !trip.message && !trip.sondages?.length) && <Mots trip={trip} moi={monId} chef={chef} onChange={onChange} onDates={peutDater ? () => setDates(true) : null} />}
      {trip.options?.length > 0 && <Pistes trip={trip} uid={uid} monId={monId} onChange={onChange} />}
      {cherche && <Dates key={'d' + trip.id + monId} trip={complet} moi={monId} chef={chef} onChange={onChange} />}
      {dates && <ChercheDates trip={complet} moi={monId} onChange={onChange} onClose={() => setDates(false)} />}
      {OPTIONS.moments && <Moments trip={complet} vid={monId} fini={fini} photos={photos} setTab={setTab} onChange={onChange} onPhotos={() => { setVoirPhotos(true); setTimeout(() => document.getElementById('souvenirs')?.scrollIntoView({ behavior: 'smooth' }), 50) }} onBilan={OPTIONS.bilan && (() => setBilan(true))} onTicket={OPTIONS.ticketSejour && (complet.expenses || []).some(e => !e.settled) ? () => setTicket(true) : null} />}
      {fini ? (
        <section id="souvenirs">
          <div className="q9-in q9-duo q9-haut">
            <div>
              <h2>Vos souvenirs</h2>
              <p>{[`${days.length} jour${days.length > 1 ? 's' : ''}`, `${nb} activité${nb > 1 ? 's' : ''}`, km > 0 && `${nombre(km)} km`, montee > 0 && `${montee} m de montée`].filter(Boolean).join(', ')}. Chacun peut ajouter ses photos.</p>
              <div className="q9-actions">
                {OPTIONS.bilan && <button className="q9-btn q9-jaune" onClick={() => setBilan(true)}>Créer mon souvenir</button>}
                <button className="q9-btn" onClick={() => setVoirPhotos(v => !v)}>{voirPhotos ? 'Masquer les photos' : `Voir les photos (${photos.length})`}</button>
                {!trip.closed && trip.ownerUid === uid && <button className="q9-btn" onClick={async () => await demander('Clore ce séjour ? Plus personne ne pourra le changer, sauf les comptes et les photos. Tu pourras le rouvrir.') && onUpdateTrip(trip.id, { closed: true })}>Clore le séjour</button>}
                {!trip.archived && !admin && <button className="q9-btn" onClick={async () => await demander('Archiver ce séjour ? Il est rangé chez toi seulement. Tu le retrouveras dans « Gérer », en haut.') && annulable('Séjour archivé', () => onUpdateTrip(trip.id, { archived: true }))}>Archiver</button>}
              </div>
            </div>
            {voirPhotos && <SouvenirPhotos trip={trip} uid={uid} all={photos} />}
          </div>
        </section>
      ) : jour?.date === today && avant <= 0 ? (
        <JourJ trip={trip} moi={monId} jour={jour} numero={days.indexOf(jour) + 1} total={days.length} sac={sac} onOpen={ouvrir} onAjouter={onAjouter} onPlanning={() => setTab('planning')} onBord={OPTIONS.bord ? () => setBord(true) : null} />
      ) : jour && (
        <section>
          <div className="q9-in q9-duo q9-haut q9-jour-duo">
            <div>
              <h2>{avant > 0 ? `Ça commence ${avant === 1 ? 'demain' : avant < 7 ? jourSemaine(jour.date) : `le ${jourMois(jour.date)}`}` : 'Aujourd\'hui'}</h2>
              <p>{jour.activities.length ? (avant > 0 ? 'Voici votre première journée.' : `${jourNumero(jour.date)}, jour ${days.indexOf(jour) + 1} sur ${days.length}.`) : 'Rien de prévu ce jour-là pour le moment.'}</p>
              {prevues(demain).length > 0 && <p>Demain : {prevues(demain).map(a => a.title).join(', ')}.</p>}
              <div className="q9-actions">
                <button className="q9-btn q9-jaune" onClick={onAjouter}>Ajouter un billet, une info</button>
                <button className="q9-btn" onClick={() => setTab('planning')}>{days.length > 1 ? `Voir les ${enLettres(days.length)} jours` : 'Voir le planning'}</button>
              </div>
            </div>
            {jour.activities.length > 0 && <Arrets day={jour} onOpen={ouvrir} />}
          </div>
        </section>
      )}

      {OPTIONS.plan && !fini && !trip.options?.length && <Plan key={'p' + trip.id + trip.startDate} trip={trip} monDebut={datesOf(complet.voyageurs?.find(v => v.id === monId) || {}, complet)[0]} lieu={lieu} onDetail={ouvrir} onJour={onScrollToDay} />}

      {bord && <Bord trip={trip} complet={complet} lieu={lieu} onClose={() => setBord(false)} />}
      {ticket && <TicketSejour trip={complet} onClose={() => setTicket(false)} />}
      {bilan && <Bilan trip={complet} moi={monId} photos={photos} onClose={() => setBilan(false)} />}

      {OPTIONS.question && !trip.options?.length && days.length > 0 && <Question key={'q' + trip.id} trip={complet} moi={monId} setTab={setTab} />}

      {OPTIONS.controleur && !fini && !trip.closed && !trip.options?.length && avant > 0 && <Controleur key={'c' + trip.id + monId} trip={complet} moi={monId} setTab={setTab} onChange={onChange} />}

      {!fini && !trip.options?.length && (avant === null || avant > 0 || (trip.taches || []).some(t => !estFaite(t, monId))) && <Taches trip={trip} moi={monId} onChange={onChange} />}

      {!fini && !lecteur && !trip.closed && days.length > 0 && (
        <section className="q9-rouge">
          <div className="q9-in q9-duo">
            <div>
              <h2>{vide ? `${jourNumero(vide.date)} est encore vide` : 'Envie d\'autre chose ?'}</h2>
              <p>Dis à l'IA ce que vous aimez. Elle propose des activités à {lieu}, tu gardes ce qui te plaît.</p>
              <form className="q9-envie" onSubmit={envoieEnvie}>
                <input id="envie" aria-label="Ce que vous aimez" value={envie} onChange={e => setEnvie(e.target.value)} placeholder="Une sortie en famille" />
                <button className="q9-btn q9-jaune">Chercher</button>
              </form>
            </div>
            <div className="q9-chat"><ul>{ENVIES.map(([t, d]) => <li key={t}><span><b>{t}</b><small>{d}</small></span><button onClick={() => onAskAI(t)} aria-label={`Chercher : ${t}`}>Chercher</button></li>)}</ul></div>
          </div>
        </section>
      )}

      {!trip.options?.length && <section className="q9-bleu">
        <div className="q9-in q9-duo q9-inverse">
          <div>
            <p className="q9-chiffre">{euros(depense)}</p>
            {budget > 0 && <div className="q9-jauge"><i style={{ width: `${Math.min(100, depense / budget * 100)}%` }} /></div>}
            <p>{budget > 0 ? `pour toi, sur ${euros(budget)}` : 'pour toi, pour le moment'}</p>
          </div>
          <div>
            <h2>{!budget ? 'Ce que ça te coûte' : depense > budget ? 'Le budget est dépassé' : 'Le budget tient'}</h2>
            <p>{!budget ? 'Note ce que chacun paie : Wagon 9 calcule qui doit combien.' : depense > budget ? `Tu as dépensé ${euros(depense - budget)} de plus que prévu.` : fini ? `Il t'est resté ${euros(budget - depense)}.` : `Il te reste ${euros(budget - depense)} pour les repas et les sorties.`}</p>
            <button className="q9-btn" onClick={() => setTab('budget')}>Voir les comptes</button>
          </div>
        </div>
      </section>}

      {/* Une fois sur place, la valise de l'aller n'intéresse plus personne */}
      {!fini && !trip.options?.length && !(OPTIONS.moments && ['sejour', 'dernier', 'retour'].includes(momentDe(complet, monId))) && (
        <section className="q9-soleil">
          <div className="q9-in q9-duo">
            <div>
              <h2>{!valise.length ? ditBagages(mien, 'vide') : !manque.length ? ditBagages(mien, 'prete') : manque.length === 1 ? `Il manque une chose ${dansMesBagages(mien)}` : `Il manque ${enLettres(manque.length)} choses ${dansMesBagages(mien)}`}</h2>
              {manque.length > 0 && <div className="q9-liste">{manque.slice(0, 5).map(i => <label key={i.id}><input name="q9-checkbox" type="checkbox" checked={false} onChange={() => onToggleValise(i.id)} /><span>{i.text}</span></label>)}</div>}
              {OPTIONS.meteoValise && <MeteoEnBref trip={complet} vid={monId} />}
              <button className="q9-btn" onClick={() => setTab('bagages')}>Ouvrir les bagages</button>
            </div>
            <Bagage type={sansValise(mien) ? 'sac' : 'valise'} cle={trip.id + monId + sansValise(mien)} items={valise} />
          </div>
        </section>
      )}

      {!fini && !trip.options?.length && (
        <section id="meteo">
          <div className="q9-in q9-duo q9-haut q9-jour-duo">
            <div><h2>Le temps à {lieu}</h2><p>Aujourd'hui, heure par heure.</p></div>
            <WeatherStrip lat={trip.lat} lon={trip.lon} />
          </div>
        </section>
      )}

      <section className="q9-nuit" id="a-bord">
        <div className="q9-in">
          <h2>{fini ? 'Qui était là' : trip.options?.length ? 'Qui vote' : OPTIONS.copains ? 'Qui est à bord' : 'Qui est là, et quand'}</h2>
          {OPTIONS.copains && <TrainCopains trip={complet} fini={fini || !!trip.options?.length} onOuvrir={onOpenVoyageurs} />}
          {!fini && days.length > 0 && <p>Chacun vient pour tout le séjour ou seulement quelques jours.</p>}
          <div className="q9-abord">
            <div>
              <Presence trip={trip} />
              <button className="q9-btn q9-vide" onClick={onOpenVoyageurs}>Gérer les voyageurs</button>
            </div>
            {!fini && <div className="q9-carte"><h3>Inviter un ami</h3><InvitePanel trip={trip} uid={uid} admin={admin} onInvite={onInvite} onChange={onChange} /></div>}
          </div>
          <footer><Logo size={28} /><span>Organise tes séjours entre amis</span></footer>
        </div>
      </section>

      {act && (
        <ActivityModal act={act} dayLabel={day.label} onClose={() => setSelected(null)}
          onGoTo={() => { setSelected(null); onScrollToDay(day.id) }}
          onSkip={() => change(a => ({ skipped: !a.skipped, done: false }))}
          onValidate={() => change(a => ({ done: !a.done, skipped: false }))} />
      )}
    </>
  )
}
