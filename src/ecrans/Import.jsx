import { useState, useEffect } from 'react'
import { prix, simplifie, enLettres, liensDans, ecart, cap, jourSemaine, jourCourt, periode, ajouteJours } from '../utils/base'
import { avertir } from '../utils/dire'
import { Coche, ChampHeure, Choix, ChampDate, Icon } from './Elements'
import { Departs } from './Pistes'
import { Train } from './Dessins'
import { enDevise } from '../utils/comptes'
import { combien, separe } from '../utils/actions'
import { MAX_FICHIERS, prepareFichier, lireSejour, depensesALire, joursHors, ecrit, sommeParts, ecritParts, caleProgramme, lirePistes, sejourAComparer, ajouteAuSejour, construitSejour, joursAvant, departsPossibles, activitesDe, aCompter, montantDe, bonJour, nomsJours } from '../utils/importSejour'
import { repartis } from '../utils/pourQui'

// ─── Relecture ─────────────────────────────────────────────────────────

// Un moment proposé par l'IA : on le garde ou non, on le corrige, on le coupe en plusieurs.
// `jours` : liste [valeur, nom] pour changer de jour ; sans elle, on choisit une date.
export function Moment({ a, garde, jours, metAJour, avecPrix, onGarde, onChange, onSepare, onSupprime }) {
  const [ouvert, setOuvert] = useState(!!a.neuf)
  const id = 'mo-' + a.cle
  return (
    <li className={`q9-moment${ouvert ? ' ouvert' : ''}`}>
      <div>
        <Coche on={garde} onChange={onGarde}>
          <b>{a.debut && `${a.debut} `}{a.titre || 'Nouveau moment'}</b>
          {(a.resume || (avecPrix && a.prix > 0)) && <small>{[a.resume, avecPrix && a.prix > 0 && prix(a.prix)].filter(Boolean).join(', ')}</small>}
          {avecPrix && a.description && <small>{a.description}</small>}
          {a.pour === 'moi' && <small className="q9-pour">Pour toi</small>}
          {metAJour && <small className="q9-remplace">Met à jour « {metAJour} »</small>}
        </Coche>
        <button type="button" className="q9-rond" aria-expanded={ouvert} aria-label={`Modifier ${a.titre || 'ce moment'}`} onClick={() => setOuvert(o => !o)}><Icon name={ouvert ? 'croix' : 'crayon'} /></button>
      </div>
      {ouvert && (
        <div className="q9-moment-form">
          <div className="form-group"><label htmlFor={id}>Titre</label><input id={id} value={a.titre} maxLength={90} autoFocus={a.neuf} onChange={e => onChange({ titre: e.target.value })} placeholder="Cours de ski" /></div>
          <div className="form-row">
            <div className="form-group"><label htmlFor={id + 'd'}>Début</label><ChampHeure id={id + 'd'} etiquette="Début" value={a.debut} onChange={e => onChange({ debut: e.target.value })} /></div>
            <div className="form-group"><label htmlFor={id + 'f'}>Fin</label><ChampHeure id={id + 'f'} etiquette="Fin" value={a.fin} onChange={e => onChange({ fin: e.target.value })} /></div>
          </div>
          <div className="form-group"><label htmlFor={id + 'j'}>Jour</label>
            {jours ? <Choix id={id + 'j'} etiquette="Jour" value={a.jour} onChange={e => onChange({ jour: +e.target.value })}>{jours.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Choix>
              : <ChampDate id={id + 'j'} etiquette="Jour" value={a.date} onChange={e => e.target.value && onChange({ date: e.target.value })} />}
          </div>
          <div className="form-group"><label htmlFor={id + 'q'}>Pour qui ?</label><PourQui id={id + 'q'} nom={a.titre} value={a.pour} onChange={pour => onChange({ pour })} /></div>
          <div className="form-group"><label htmlFor={id + 'r'}>En quelques mots</label><input id={id + 'r'} value={a.resume} maxLength={120} onChange={e => onChange({ resume: e.target.value })} /></div>
          <div className="q9-actions">
            <button type="button" className="btn" onClick={onSepare}><Icon name="separer" size={18} />Séparer en {enLettres(combien(a.titre))}</button>
            <button type="button" className="btn" onClick={onSupprime}><Icon name="corbeille" size={18} />Supprimer</button>
            <button type="button" className="btn btn-primary" onClick={() => setOuvert(false)}>C'est bon</button>
          </div>
        </div>
      )}
    </li>
  )
}

// Pour moi, ou pour le groupe : la même question partout
export const PourQui = ({ id, nom, value, onChange }) => (
  <Choix id={id} etiquette={`${nom || 'Ce moment'}, pour qui`} value={value === 'moi' ? 'moi' : 'groupe'} onChange={e => onChange(e.target.value)}>
    <option value="moi">Pour moi</option>
    <option value="groupe">Pour le groupe</option>
  </Choix>
)

// Billets, réservations et infos lus dans les documents
export function ARanger({ titre, note, liste, nom, detail, onChange, onRetire }) {
  return liste.length > 0 && (
    <fieldset className="q9-ranger">
      <legend>{titre}</legend>
      {note && <p className="q9-note">{note}</p>}
      <ul>{liste.map((o, i) => (
        <li key={i}>
          <div><b>{nom(o)}</b>{detail(o) && <small>{detail(o)}</small>}{o.codes?.length > 0 && <small className="q9-remplace">{o.codes.length > 1 ? `${o.codes.length} QR codes trouvés` : 'QR code trouvé'}</small>}</div>
          <PourQui nom={nom(o)} value={o.pour} onChange={pour => onChange(o, { pour })} />
          <button type="button" className="q9-rond" aria-label={`Enlever ${nom(o)}`} onClick={() => onRetire(o)}><Icon name="croix" /></button>
        </li>
      ))}</ul>
    </fieldset>
  )
}

// « Certaines personnes » : lesquelles, combien chacune, et les noms de la facture que le site n'a pas reconnus
function Lesquelles({ d, nom, voyageurs, onChange }) {
  const appelle = id => voyageurs.find(v => v.id === id)?.name, reconnus = d.noms.filter(n => n.vid), inconnus = d.noms.filter(n => !n.vid)
  const relie = (n, vid) => { const noms = d.noms.map(x => (x === n ? { ...x, vid } : x)), r = repartis({ ...d, noms }); onChange({ noms, ...r, ...ecritParts(r, d.lu || montantDe(d.montant)) }) }
  const garde = gens => {
    const parts = d.parts && Object.fromEntries(gens.map(g => [g, d.parts[g] || '']))
    onChange({ gens, parts: gens.length ? parts : null, frais: 0, devise: undefined, noms: d.noms.filter(n => !n.vid || gens.includes(n.vid)), ...(parts && gens.length && { montant: ecrit(sommeParts(parts)) }) })
  }
  const partage = m => {
    const part = Math.floor(montantDe(d.montant) * 100 / d.gens.length) / 100
    onChange({ frais: 0, parts: m === 'egal' ? null : Object.fromEntries(d.gens.map((g, i) => [g, ecrit(i ? part : Math.round((montantDe(d.montant) - part * (d.gens.length - 1)) * 100) / 100)])) })
  }
  return (
    <div className="q9-depense-qui">
      {reconnus.length > 0 && <small>{`D'après le document : ${reconnus.map(n => (simplifie(n.nom) === simplifie(appelle(n.vid)) ? appelle(n.vid) : `${appelle(n.vid)} (${n.nom})`)).join(', ')}`}</small>}
      {d.personnes > 0 && !d.gens.length && <small className="q9-remplace">{`Pour ${d.personnes} personnes d'après le document. Choisis lesquelles.`}</small>}
      {inconnus.map(n => {
        const id = `qui-${d.cle}-${d.noms.indexOf(n)}`
        return <div className="form-group" key={id}><label htmlFor={id}>{`${n.nom}, c'est qui ?`}{n.montant > 0 && d.parts && ` ${prix(n.montant)}`}</label>
          <Choix id={id} etiquette={`${n.nom}, c'est qui`} value="" onChange={e => relie(n, e.target.value)}>
            <option value="">Quelqu'un d'autre</option>
            {voyageurs.filter(v => !d.gens.includes(v.id)).map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
          </Choix></div>
      })}
      {inconnus.length > 0 && d.parts && <small className="q9-remplace">{`Sans réponse, la part de ${inconnus.map(n => n.nom).join(', ')} n'est pas comptée.`}</small>}
      <div className="q9-onglets petit" role="group" aria-label={`${nom}, pour qui`}>
        {voyageurs.map(v => <button type="button" key={v.id} aria-pressed={d.gens.includes(v.id)} onClick={() => (d.gens.includes(v.id) ? garde(d.gens.filter(g => g !== v.id)) : inconnus.length === 1 ? relie(inconnus[0], v.id) : garde([...d.gens, v.id]))}>{v.name}</button>)}
      </div>
      {d.gens.length > 1 && <Choix etiquette="Comment partager" value={d.parts ? 'montants' : 'egal'} onChange={e => partage(e.target.value)}>
        <option value="egal">À parts égales</option>
        <option value="montants">Un montant par personne</option>
      </Choix>}
      {d.parts && <ul className="q9-parts">{d.gens.map(g => <li key={g}><label htmlFor={`part-${d.cle}-${g}`}>{appelle(g)}</label>
        <input id={`part-${d.cle}-${g}`} inputMode="decimal" maxLength={9} placeholder="0" value={d.parts[g] || ''} onChange={e => { const parts = { ...d.parts, [g]: e.target.value.replace(/[^\d,.]/g, '') }; onChange({ parts, frais: 0, devise: undefined, montant: ecrit(sommeParts(parts)) }) }} /><span>€</span></li>)}</ul>}
      {d.parts && Math.abs(d.frais) >= .01 && <small>{d.frais > 0 ? `${prix(d.frais)} de frais répartis entre eux` : `${prix(-d.frais)} de réduction répartis entre eux`}</small>}
    </div>
  )
}

// Une somme lue sur un billet ou une facture : montant à vérifier, pour soi, pour le groupe ou pour certains
export function Depense({ d, voyageurs = [], onChange, onSupprime }) {
  const nom = d.titre || 'cette dépense', plusieurs = voyageurs.length > 1
  return (
    <li className="q9-depense">
      <div className="q9-depense-nom">
        {d.neuf ? <input name="q9-nom-depense" value={d.titre} maxLength={90} autoFocus aria-label="Nom de la dépense" placeholder="Logement" onChange={e => onChange({ titre: e.target.value })} />
          : <Coche on={d.garde} onChange={garde => onChange({ garde })}>
            <b>{d.titre}</b>
            {d.deja ? <small>Déjà dans ton budget</small> : !d.montant ? <small className="q9-remplace">{d.ecrit ? `${d.ecrit} sur le document : écris le prix en euros` : "Le prix n'est pas écrit : ajoute-le si tu le connais"}</small> : d.devise && <small>{enDevise(d.montantDevise, d.devise)} sur le document, convertis au taux du jour</small>}
          </Coche>}
        {d.neuf && <button type="button" className="q9-rond" aria-label={`Enlever ${nom}`} onClick={onSupprime}><Icon name="croix" /></button>}
      </div>
      {d.garde && (
        <div className="q9-depense-prix">
          <label><input name="q9-champ" value={d.montant} inputMode="decimal" maxLength={9} aria-label={`Montant de ${nom} en euros`} placeholder="0" readOnly={d.pour === 'certains' && !!d.parts} onChange={e => onChange({ montant: e.target.value.replace(/[^\d,.]/g, ''), devise: undefined })} /> €</label>
          <Choix etiquette={`${nom}, pour qui`} value={d.pour} onChange={e => onChange({ pour: e.target.value })}>
            <option value="perso">Pour moi</option>
            <option value="common">Pour le groupe</option>
            {plusieurs && <option value="certains">Certaines personnes</option>}
          </Choix>
        </div>
      )}
      {d.garde && plusieurs && d.pour === 'certains' && <Lesquelles d={d} nom={nom} voyageurs={voyageurs} onChange={onChange} />}
      {d.garde && plusieurs && d.pour !== 'perso' && (
        <div className="q9-depense-paye"><label htmlFor={`paye-${d.cle}`}>Payé par</label>
          <Choix id={`paye-${d.cle}`} etiquette={`${nom}, payé par`} value={d.payeur} onChange={e => onChange({ payeur: e.target.value })}>{voyageurs.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</Choix>
        </div>
      )}
    </li>
  )
}

// Des petites choses à garder ou à enlever d'un geste : affaires, infos
export function Jetons({ titre, liste, nom, onRetire }) {
  return liste.length > 0 && (
    <div className="q9-jetons"><b>{titre}</b><ul>{liste.map((o, i) => <li key={i}>{nom(o)}<button type="button" aria-label={`Enlever ${nom(o)}`} onClick={() => onRetire(o)}><Icon name="croix" size={15} /></button></li>)}</ul></div>
  )
}

// ─── ImportSejour ──────────────────────────────────────────────────────

let numero = 0
const marque = a => ({ ...a, cle: ++numero })
const CLES = { titre: 'titre', debut: 'debut', fin: 'fin' }

const ETAPES = {
  creer: ['Je lis tout ça', 'Je range le programme jour par jour', 'Je remplis la valise', 'Je note les infos pratiques', 'Ça peut prendre une minute, garde la page ouverte'],
  ajouter: ['Je lis tout ça', 'Je cherche le bon jour', 'Je vérifie ce qui y est déjà', 'Ça peut prendre une minute, garde la page ouverte'],
}

function Attente({ etapes }) {
  const [i, setI] = useState(0)
  useEffect(() => { const id = setInterval(() => setI(n => Math.min(n + 1, etapes.length - 1)), 5000); return () => clearInterval(id) }, [etapes])
  return (
    <div className="q9-lecture" role="status">
      <div aria-hidden="true"><svg viewBox="452 262 382 48"><Train c={{ near: '#2a1b44' }} /></svg></div>
      <p>{etapes[i]}…</p>
    </div>
  )
}

// Donner une page, un billet, une capture ou un e-mail à l'IA, puis relire avant d'enregistrer.
// Sans `trip` : crée un séjour. Avec `trip` : complète ce séjour, autant de fois qu'on veut.
export function ImportSejour({ trip, vid, depart = '', onSave, onClose }) {
  const [adresse, setAdresse] = useState(depart)
  const [texte, setTexte] = useState('')
  const [fichiers, setFichiers] = useState([])
  const [debut, setDebut] = useState('')
  const [avant, setAvant] = useState(null) // { date, lieu } si on arrive avant le programme
  const [apres, setApres] = useState(null)
  const [mienne, setMienne] = useState('') // la date donnée au départ, la mienne
  const [repere, setRepere] = useState('') // les départs proposés sont autour de cette date
  const [sur, setSur] = useState(true) // le départ est confirmé
  const [etat, setEtat] = useState('saisie') // saisie | lecture | relecture
  const [erreur, setErreur] = useState('')
  const [lu, setLu] = useState(null)
  const [nom, setNom] = useState('')
  const [retire, setRetire] = useState(() => new Set())
  const liens = liensDans(adresse)

  const ajouteFichiers = async liste => {
    const nouveaux = [...liste]
    if (!nouveaux.length) return
    setErreur(fichiers.length + nouveaux.length > MAX_FICHIERS ? `${MAX_FICHIERS} fichiers à la fois. Tu pourras en ajouter d'autres ensuite.` : '')
    try {
      const prets = await Promise.all(nouveaux.slice(0, MAX_FICHIERS - fichiers.length).map(prepareFichier))
      setFichiers(f => [...f, ...prets].slice(0, MAX_FICHIERS))
    } catch (e) { setErreur(e.message) }
  }

  const lire = async () => {
    if (!liens.length && adresse.trim()) return setErreur("Ce lien n'est pas complet. Copie l'adresse entière de la page.")
    if (!liens.length && !texte.trim() && !fichiers.length) return setErreur('Ajoute un fichier, un texte ou un lien pour commencer.')
    setErreur(''); setEtat('lecture')
    try {
      const r = await lireSejour({ liens: trip ? liens : liens.slice(0, 1), texte: texte.trim(), debut, fichiers, trip, vid })
      // Une date très loin du séjour est sûrement mal lue : on ne la coche pas
      // Tous les moments dans une seule liste, avec leur jour, pour pouvoir les corriger
      const activites = (trip ? r.activites : r.jours.flatMap(j => j.activites.map(a => ({ ...a, jour: j.jour })))).map(marque)
      setLu({ ...r, activites, depenses: depensesALire({ ...r, activites }, trip, vid).map(marque) }); setRetire(new Set(trip ? activites.filter(a => joursHors(trip, a.date) > 7).map(a => a.cle) : []))
      if (!trip) { setNom(r.nom); const c = caleProgramme(debut, r); setMienne(debut); setRepere(debut); setSur(c.sur); setDebut(c.debut); setAvant(c.avant); setApres(null) }
      setEtat('relecture')
    } catch (e) { setErreur(e.message); setEtat('saisie') }
  }

  const comparer = async () => {
    setErreur(''); setEtat('lecture')
    const r = await lirePistes(liens)
    if (r.pistes.length < 2) { setErreur(r.erreur); return setEtat('saisie') }
    if (r.erreur) avertir(r.erreur)
    onSave(sejourAComparer(r.pistes))
  }

  const enregistrer = () => {
    const activites = gardees.filter(a => a.titre.trim())
    const sans = trip && aCompter(lu.depenses).find(d => d.pour === 'certains' && !d.gens.length)
    if (sans) return setErreur(`« ${sans.titre} » : choisis pour qui.`)
    if (trip) return onSave(t => ajouteAuSejour(t, { ...lu, activites }, { garde: new Set(activites), vid }))
    if (!debut) return setErreur('Choisis la date de ton départ.')
    if (!sur) { document.getElementById('q9-depart')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return setErreur('Confirme ton départ : touche la bonne date.') }
    if (avant && !nAvant) return setErreur(avant.date ? 'Tu arrives avant le programme : choisis une date plus tôt.' : 'Choisis le jour où tu arrives.')
    if (apres && !nApres) return setErreur(apres.date ? 'Tu restes après le programme : choisis une date plus tard.' : 'Choisis le jour où tu repars.')
    const { trip: nouveau, bagages } = construitSejour({ ...lu, jours: tousJours.map(([jour]) => ({ jour, activites: parHeure(activites.filter(a => a.jour === jour)) })) }, { nom, debut, lien: liens[0], avant, apres })
    onSave(nouveau, bagages, liens.slice(1).join(' '))
  }

  const bascule = a => setRetire(r => { const n = new Set(r); n.has(a.cle) ? n.delete(a.cle) : n.add(a.cle); return n })
  const enleve = (cle, o) => setLu(l => ({ ...l, [cle]: l[cle].filter(x => x !== o) }))
  const changeUn = cle => (o, c) => setLu(l => ({ ...l, [cle]: l[cle].map(x => (x === o ? { ...x, ...c } : x)) }))
  const change = (d, c) => setLu(l => ({ ...l, depenses: l.depenses.map(x => (x.cle === d.cle ? { ...x, ...c } : x)) }))
  const remplace = (a, liste) => setLu(l => ({ ...l, activites: l.activites.flatMap(x => (x.cle === a.cle ? liste : [x])) }))
  const ajouteMoment = jour => setLu(l => ({ ...l, activites: [...l.activites, marque({ titre: '', emoji: '📌', type: 'autre', debut: '', fin: '', dureeMin: 0, distanceKm: 0, dplus: 0, difficulte: 'facile', prix: 0, resume: '', description: '', conseil: '', materiel: [], neuf: true, ...jour })] }))
  // Une heure corrigée peut changer l'ordre ; sans heure, le moment garde sa place
  const parHeure = l => l.every(a => a.debut) ? [...l].sort((x, y) => x.debut.localeCompare(y.debut)) : l
  const fin = lu && !trip && debut ? ajouteJours(debut, lu.nbJours - 1) : ''
  const loin = n => (n > 0 && n <= 60 ? n : 0)
  const nAvant = debut && avant?.date ? loin(ecart(avant.date, debut)) : 0, nApres = fin && apres?.date ? loin(ecart(fin, apres.date)) : 0
  const choisit = d => { setDebut(d); setSur(true); setErreur(''); setAvant(a => (a?.date && a.date < d ? a : joursAvant(mienne, d))) }
  const possibles = etat === 'relecture' && !trip ? departsPossibles(repere, lu) : { dates: [] }
  const choixDate = !trip && (
    <div className="form-group">
      <Departs sejour={lu} possibles={possibles} value={sur ? debut : ''} onChange={choisit} />
      <label htmlFor="q9-arrivee">{etat === 'saisie' ? "Date d'arrivée (si tu la connais)" : possibles.dates.length ? 'Ou une autre date' : 'Début du programme'}</label>
      <ChampDate id="q9-arrivee" etiquette={etat === 'saisie' ? "Date d'arrivée" : 'Début du programme'} value={debut} du={etat === 'relecture' && debut} au={etat === 'relecture' && fin} onChange={e => { if (etat === 'saisie') { setDebut(e.target.value); setErreur('') } else { choisit(e.target.value); setRepere(e.target.value) } }} />
      {etat === 'saisie' && <small>Tu pars plus tôt que le programme ? Mets ta date à toi, je m'adapte.</small>}
    </div>
  )
  const affaires = lu ? lu.valise.length + lu.sac.length : 0
  const connues = trip ? activitesDe(trip) : []
  const gardees = lu ? lu.activites.filter(a => !retire.has(a.cle)) : []
  const tousJours = lu && !trip ? Array.from({ length: nAvant + lu.nbJours + nApres }, (_, k) => k - nAvant).map(i => [i + 1, debut ? cap(jourSemaine(ajouteJours(debut, i))) + (nAvant + lu.nbJours + nApres > 7 ? ` ${+ajouteJours(debut, i).slice(8)}` : '') : `Jour ${i + 1}`]) : []
  const groupes = !lu ? [] : trip
    ? [...new Set(lu.activites.map(a => a.date))].sort().map(d => ({ cle: d, ou: { date: d }, titre: cap(jourCourt(d)), activites: lu.activites.filter(a => a.date === d), hors: joursHors(trip, d) }))
    : tousJours.map(([n, titre]) => ({ cle: n, ou: { jour: n }, titre: [titre, (n < 1 ? avant?.lieu : n > lu.nbJours && apres?.lieu)].filter(Boolean).join(', '), libre: n < 1 || n > lu.nbJours, activites: lu.activites.filter(a => a.jour === n) }))
  const comptees = aCompter(lu?.depenses), total = comptees.reduce((n, d) => n + montantDe(d.montant), 0)
  const vide = trip && lu && !affaires && !lu.taches?.length && !lu.reservations?.length && !lu.infos.length && !lu.adresse && !gardees.length && !comptees.length

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && etat === 'saisie' && !texte && !fichiers.length && onClose()}
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (etat === 'saisie') ajouteFichiers(e.dataTransfer.files) }}
      onPaste={e => { if (etat === 'saisie' && e.clipboardData.files.length && !e.clipboardData.getData('text/plain')) { e.preventDefault(); ajouteFichiers(e.clipboardData.files) } }}>
      <div className="modal q9-import" role="dialog" aria-modal="true" aria-label={trip ? 'Ajouter au séjour' : 'Créer un séjour depuis une page'} style={{ maxWidth: 580 }}>
        <h2>{etat === 'relecture' ? (trip ? 'Voilà ce que j\'ajoute' : 'Voilà ton séjour') : trip ? 'Ajoute ce que tu as reçu' : 'Donne-moi la page, je prépare le séjour'}</h2>

        {etat === 'lecture' && <Attente etapes={ETAPES[trip ? 'ajouter' : 'creer']} />}

        {etat === 'saisie' && (
          <>
            <p>{trip
              ? 'Billet de train, réservation, e-mail, programme : l\'IA range chaque chose au bon jour. Reviens autant de fois que tu veux.'
              : 'Un séjour UCPA, une agence, un club : l\'IA remplit le programme, la valise et les infos. Tu pourras compléter plus tard.'}</p>
            {!trip && champLien()}
            <div className="form-group">
              <span className="q9-etiquette">Billets, PDF, captures d'écran</span>
              <label className="q9-fichiers">
                <input name="q9-file" type="file" multiple accept="application/pdf,image/*" onChange={e => { ajouteFichiers(e.target.files); e.target.value = '' }} />
                Choisir des fichiers
              </label>
              {fichiers.length > 0 && (
                <ul className="q9-joints">{fichiers.map((f, i) => <li key={i}><span>{f.nom}</span><button className="q9-lien" onClick={() => setFichiers(l => l.filter((_, n) => n !== i))} aria-label={`Retirer ${f.nom}`}>Retirer</button></li>)}</ul>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="q9-texte">Texte</label>
              <textarea id="q9-texte" rows={trip ? 5 : 3} value={texte} onChange={e => { setTexte(e.target.value); setErreur('') }} placeholder={trip ? 'Colle un e-mail de confirmation, ou écris : « on dîne chez Paul mardi à 20 h »' : 'Programme reçu par e-mail, horaires de train…'} />
            </div>
            {trip && champLien()}
            {choixDate}
            <small className="q9-note">Ce que tu donnes est envoyé à l'IA de Google. Les fichiers ne sont pas gardés par Wagon 9 : garde tes billets. Avant d'enregistrer, tu choisis ce qui est pour toi et ce qui est pour le groupe.</small>
          </>
        )}

        {etat === 'relecture' && (
          <>
            <p>Relis avant d'enregistrer : l'IA peut se tromper. Décoche ce que tu ne veux pas, touche le crayon pour corriger ou séparer.</p>
            {!trip && (
              <div className="form-group">
                <label htmlFor="q9-nom">Nom du séjour</label>
                <input id="q9-nom" value={nom} maxLength={60} onChange={e => setNom(e.target.value)} />
              </div>
            )}
            {choixDate}
            {!trip && debut && <p className="q9-dates">{nAvant || nApres ? `Programme : ${periode(debut, fin).toLowerCase()}. Tout ton séjour : ${periode(nAvant ? avant.date : debut, nApres ? apres.date : fin).toLowerCase()}.` : periode(debut, fin)}</p>}
            {!trip && debut && !bonJour(debut, lu) && <p className="q9-alerte">D'après la page, l'arrivée se fait {nomsJours(lu)}. Vérifie ta date.</p>}
            {!trip && debut && autour()}
            {groupes.map(j => (
              <fieldset key={j.cle}>
                <legend>{j.titre}</legend>
                {j.hors > 0 && <p className="q9-hors">{j.hors > 7 ? 'Cette date est loin de ton séjour. Elle est peut-être mal lue : corrige-la pour garder ce moment.' : 'Ce jour est en dehors du séjour. Je l\'ajoute au planning.'}</p>}
                <ul>
                  {j.activites.map(a => (
                    <Moment key={a.cle} a={a} garde={!retire.has(a.cle)} jours={trip ? null : tousJours} avecPrix={!!trip} metAJour={a.remplace && connues.find(x => x.id === a.remplace)?.title}
                      onGarde={() => bascule(a)} onChange={c => { remplace(a, [{ ...a, ...c }]); if (c.date) setRetire(r => new Set([...r].filter(x => x !== a.cle))) }}
                      onSepare={() => remplace(a, separe(a, CLES).map((x, i) => (i ? marque({ ...x, neuf: false }) : { ...x, cle: a.cle })))}
                      onSupprime={() => remplace(a, [])} />
                  ))}
                </ul>
                {j.libre && !j.activites.length && <p className="q9-libre">Jour libre, rien n'est prévu.</p>}
                <button type="button" className="q9-lien" onClick={() => ajouteMoment(j.ou)}>Ajouter un moment</button>
              </fieldset>
            ))}
            <fieldset className="q9-depenses">
              <legend>{total > 0 ? `${prix(total)} dans le budget` : 'Budget'}</legend>
              {lu.depenses.length > 0 && <p className="q9-note">Vérifie les montants, et choisis qui est concerné.</p>}
              <ul>{lu.depenses.map(d => <Depense key={d.cle} d={d} voyageurs={trip?.voyageurs} onChange={c => change(d, c)} onSupprime={() => enleve('depenses', d)} />)}</ul>
              <button type="button" className="q9-lien" onClick={() => setLu(l => ({ ...l, depenses: [...l.depenses, marque({ titre: '', montant: '', categorie: 'autre', date: '', ref: '', pour: 'perso', noms: [], gens: [], parts: null, payeur: vid, garde: true, neuf: true })] }))}>Ajouter une dépense</button>
            </fieldset>
            {(lu.adresse || !trip) && <div className="form-group"><label htmlFor="q9-logement">Logement</label><input id="q9-logement" value={lu.adresse} maxLength={200} onChange={e => setLu(l => ({ ...l, adresse: e.target.value }))} placeholder="Adresse, si tu la connais" /></div>}
            <ARanger titre="Billets et réservations" note="« Pour moi » : le groupe ne voit ni le billet, ni sa référence, ni son QR code." liste={lu.reservations || []} nom={r => r.titre} detail={r => [r.date && jourCourt(r.date), r.heure, r.ref].filter(Boolean).join(', ')} onChange={changeUn('reservations')} onRetire={r => enleve('reservations', r)} />
            <Jetons titre="À faire avant de partir" liste={lu.taches || []} nom={t => t.texte} onRetire={t => enleve('taches', t)} />
            <Jetons titre={trip ? 'Dans tes bagages' : 'Dans ta valise'} liste={lu.valise} nom={o => o.texte} onRetire={o => enleve('valise', o)} />
            <Jetons titre="Dans le sac à dos" liste={lu.sac} nom={o => o.texte} onRetire={o => enleve('sac', o)} />
            <ARanger titre="Dans la page Infos" liste={lu.infos} nom={b => b.titre} detail={b => (trip ? b.contenu : '')} onChange={changeUn('infos')} onRetire={b => enleve('infos', b)} />
          </>
        )}

        {erreur && <p className="q9-alerte" role="alert">{erreur}</p>}
        {etat !== 'lecture' && (
          <div className="modal-actions">
            <button className="btn" onClick={() => (etat === 'relecture' ? (setErreur(''), !trip && (setDebut(mienne), setAvant(null)), setEtat('saisie')) : onClose())}>{etat === 'relecture' ? 'Retour' : 'Annuler'}</button>
            <button className="btn btn-primary" disabled={etat === 'relecture' && vide} onClick={etat === 'relecture' ? enregistrer : lire}>{etat === 'relecture' ? (trip ? 'Ajouter au séjour' : 'Créer le séjour') : trip ? 'Lire et ranger' : 'Préparer mon séjour'}</button>
          </div>
        )}
      </div>
    </div>
  )

  // Avant et après le programme : des jours à soi, parfois dans une autre ville
  function autour() {
    const bloc = (id, titre, quand, v, set, ouvre) => (
      <div className="q9-autour">
        <Coche on={v} onChange={on => { set(on ? { date: '', lieu: '' } : null); setErreur('') }}><b>{titre}</b></Coche>
        {v && (
          <div className="form-row">
            <div className="form-group"><label htmlFor={id}>{quand}</label><ChampDate id={id} etiquette={quand} value={v.date} ouvre={ouvre} onChange={e => { set({ ...v, date: e.target.value }); setErreur('') }} /></div>
            <div className="form-group"><label htmlFor={id + '-lieu'}>Dans quelle ville ?</label><input id={id + '-lieu'} value={v.lieu} maxLength={60} onChange={e => set({ ...v, lieu: e.target.value })} placeholder="La même" /></div>
          </div>
        )}
      </div>
    )
    return (
      <>
        {bloc('q9-avant', "J'arrive avant le programme", "J'arrive le", avant, setAvant, debut)}
        {bloc('q9-apres', 'Je reste après le programme', 'Je repars le', apres, setApres, fin)}
        {(nAvant > 0 || nApres > 0) && <p className="q9-note">Des amis viennent seulement pour le programme ? En les invitant, choisis leurs jours{(avant?.lieu.trim() || apres?.lieu.trim()) ? ` ou l'étape « ${lu.ville || lu.nom} »` : ''}.</p>}
      </>
    )
  }

  function champLien() {
    return (
      <div className="form-group">
        <label htmlFor="q9-lien">Lien d'une page</label>
        <input id="q9-lien" inputMode="url" autoComplete="off" value={adresse} onChange={e => { setAdresse(e.target.value); setErreur('') }} placeholder={trip ? 'https://…' : 'https://www.ucpa.com/sejour/…'} />
        {!trip && liens.length > 1 && (
          <div className="q9-hesite">
            <p>Tu as collé {liens.length} liens. {liens.length > 2 ? 'Vous hésitez ?' : 'Vous hésitez entre les deux ?'}</p>
            <button className="q9-btn" onClick={comparer}>Comparer et voter entre amis</button>
            <small>Sinon, continue : je prépare un séjour pour chaque lien, l'un après l'autre.</small>
          </div>
        )}
      </div>
    )
  }
}
