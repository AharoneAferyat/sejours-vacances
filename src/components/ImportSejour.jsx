import { avertir } from '../utils/dire'
import { useEffect, useState } from 'react'
import { ChampDate, Choix } from './Champs'
import { Train } from './Paysage'
import Moment, { Jetons } from './Relecture'
import { separe } from '../utils/separe'
import { activitesDe, ajouteAuSejour, ajouteJours, construitSejour, joursHors, lirePistes, lireSejour, liensDans, MAX_FICHIERS, prepareFichier, sejourAComparer } from '../utils/importSejour'
import { cap, jourSemaine, jourCourt, periode } from '../utils/texte'

const euros = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })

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
export default function ImportSejour({ trip, vid, depart = '', onSave, onClose }) {
  const [adresse, setAdresse] = useState(depart)
  const [texte, setTexte] = useState('')
  const [fichiers, setFichiers] = useState([])
  const [debut, setDebut] = useState('')
  const [etat, setEtat] = useState('saisie') // saisie | lecture | relecture
  const [erreur, setErreur] = useState('')
  const [lu, setLu] = useState(null)
  const [nom, setNom] = useState('')
  const [retire, setRetire] = useState(() => new Set())
  const [budget, setBudget] = useState('perso')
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
      const r = await lireSejour({ liens: trip ? liens : liens.slice(0, 1), texte: texte.trim(), debut, fichiers, trip })
      // Une date très loin du séjour est sûrement mal lue : on ne la coche pas
      // Tous les moments dans une seule liste, avec leur jour, pour pouvoir les corriger
      const activites = (trip ? r.activites : r.jours.flatMap(j => j.activites.map(a => ({ ...a, jour: j.jour })))).map(marque)
      setLu({ ...r, activites }); setRetire(new Set(trip ? activites.filter(a => joursHors(trip, a.date) > 7).map(a => a.cle) : []))
      if (!trip) { setNom(r.nom); setDebut(d => d || r.debut || '') }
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
    if (trip) return onSave(t => ajouteAuSejour(t, { ...lu, activites }, { garde: new Set(activites), budget, vid }))
    if (!debut) return setErreur("Choisis la date d'arrivée.")
    const { trip: nouveau, bagages } = construitSejour({ ...lu, jours: tousJours.map(([jour]) => ({ jour, activites: parHeure(activites.filter(a => a.jour === jour)) })) }, { nom, debut, lien: liens[0] })
    onSave(nouveau, bagages, liens.slice(1).join(' '))
  }

  const bascule = a => setRetire(r => { const n = new Set(r); n.has(a.cle) ? n.delete(a.cle) : n.add(a.cle); return n })
  const enleve = (cle, o) => setLu(l => ({ ...l, [cle]: l[cle].filter(x => x !== o) }))
  const remplace = (a, liste) => setLu(l => ({ ...l, activites: l.activites.flatMap(x => (x.cle === a.cle ? liste : [x])) }))
  const ajouteMoment = jour => setLu(l => ({ ...l, activites: [...l.activites, marque({ titre: '', emoji: '📌', type: 'autre', debut: '', fin: '', dureeMin: 0, distanceKm: 0, dplus: 0, difficulte: 'facile', prix: 0, resume: '', description: '', conseil: '', materiel: [], neuf: true, ...jour })] }))
  // Une heure corrigée peut changer l'ordre ; sans heure, le moment garde sa place
  const parHeure = l => l.every(a => a.debut) ? [...l].sort((x, y) => x.debut.localeCompare(y.debut)) : l
  const choixDate = !trip && (
    <div className="form-group">
      <label htmlFor="q9-arrivee">Date d'arrivée{etat === 'saisie' && ' (si tu la connais)'}</label>
      <ChampDate id="q9-arrivee" etiquette="Date d'arrivée" value={debut} du={lu && debut} au={lu && debut && ajouteJours(debut, lu.nbJours - 1)} onChange={e => { setDebut(e.target.value); setErreur('') }} />
    </div>
  )
  const affaires = lu ? lu.valise.length + lu.sac.length : 0
  const connues = trip ? activitesDe(trip) : []
  const gardees = lu ? lu.activites.filter(a => !retire.has(a.cle)) : []
  const tousJours = lu && !trip ? Array.from({ length: lu.nbJours }, (_, i) => [i + 1, debut ? cap(jourSemaine(ajouteJours(debut, i))) + (lu.nbJours > 7 ? ` ${+ajouteJours(debut, i).slice(8)}` : '') : `Jour ${i + 1}`]) : []
  const groupes = !lu ? [] : trip
    ? [...new Set(lu.activites.map(a => a.date))].sort().map(d => ({ cle: d, ou: { date: d }, titre: cap(jourCourt(d)), activites: lu.activites.filter(a => a.date === d), hors: joursHors(trip, d) }))
    : tousJours.map(([n, titre]) => ({ cle: n, ou: { jour: n }, titre, activites: lu.activites.filter(a => a.jour === n) }))
  const prix = trip ? gardees.reduce((n, a) => n + a.prix, 0) : 0
  const vide = trip && lu && !affaires && !lu.infos.length && !lu.adresse && !gardees.length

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
              ? 'Billet de train, réservation, e-mail, programme : l\'IA range chaque chose au bon jour. Reviens autant de fois que tu veux.'
              : 'Un séjour UCPA, une agence, un club : l\'IA remplit le programme, la valise et les infos. Tu pourras compléter plus tard.'}</p>
            {!trip && champLien()}
            <div className="form-group">
              <span className="q9-etiquette">Billets, PDF, captures d'écran</span>
              <label className="q9-fichiers">
                <input type="file" multiple accept="application/pdf,image/*" onChange={e => { ajouteFichiers(e.target.files); e.target.value = '' }} />
                Choisir des fichiers
              </label>
              {fichiers.length > 0 && (
                <ul className="q9-joints">{fichiers.map((f, i) => <li key={i}><span>{f.nom}</span><button className="q9-lien" onClick={() => setFichiers(l => l.filter((_, n) => n !== i))} aria-label={`Retirer ${f.nom}`}>Retirer</button></li>)}</ul>
              )}
            </div>
            <div className="form-group">
              <label htmlFor="q9-texte">Texte</label>
              <textarea id="q9-texte" rows={trip ? 5 : 3} value={texte} onChange={e => { setTexte(e.target.value); setErreur('') }} placeholder={trip ? 'Colle un e-mail de confirmation, ou écris : « on dîne chez Paul mardi à 20 h »' : 'Programme reçu par e-mail, horaires de train…'} />
            </div>
            {trip && champLien()}
            {choixDate}
            <small className="q9-note">Ce que tu donnes est envoyé à l'IA de Google. Les fichiers ne sont pas gardés par Quai 9 : garde tes billets. Le résultat est visible par tout le groupe.</small>
          </>
        )}

        {etat === 'relecture' && (
          <>
            <p>Relis avant d'enregistrer : l'IA peut se tromper. Décoche ce que tu ne veux pas, touche le crayon pour corriger ou séparer.</p>
            {!trip && (
              <div className="form-group">
                <label htmlFor="q9-nom">Nom du séjour</label>
                <input id="q9-nom" value={nom} maxLength={60} onChange={e => setNom(e.target.value)} />
              </div>
            )}
            {choixDate}
            {!trip && debut && <p className="q9-dates">{periode(debut, ajouteJours(debut, lu.nbJours - 1))}</p>}
            {!trip && debut && lu.jourArrivee && jourSemaine(debut).toLowerCase() !== lu.jourArrivee && <p className="q9-alerte">D'après la page, l'arrivée se fait le {lu.jourArrivee}. Vérifie ta date.</p>}
            {groupes.map(j => (
              <fieldset key={j.cle}>
                <legend>{j.titre}</legend>
                {j.hors > 0 && <p className="q9-hors">{j.hors > 7 ? 'Cette date est loin de ton séjour. Elle est peut-être mal lue : corrige-la pour garder ce moment.' : 'Ce jour est en dehors du séjour. Je l\'ajoute au planning.'}</p>}
                <ul>
                  {j.activites.map(a => (
                    <Moment key={a.cle} a={a} garde={!retire.has(a.cle)} jours={trip ? null : tousJours} avecPrix={!!trip} metAJour={a.remplace && connues.find(x => x.id === a.remplace)?.title}
                      onGarde={() => bascule(a)} onChange={c => { remplace(a, [{ ...a, ...c }]); if (c.date) setRetire(r => new Set([...r].filter(x => x !== a.cle))) }}
                      onSepare={() => remplace(a, separe(a, CLES).map((x, i) => (i ? marque({ ...x, neuf: false }) : { ...x, cle: a.cle })))}
                      onSupprime={() => remplace(a, [])} />
                  ))}
                </ul>
                <button type="button" className="q9-lien" onClick={() => ajouteMoment(j.ou)}>Ajouter un moment</button>
              </fieldset>
            ))}
            {prix > 0 && (
              <div className="form-group">
                <label htmlFor="q9-budget">{euros(prix)} dans le budget</label>
                <Choix id="q9-budget" etiquette="Budget" value={budget} onChange={e => setBudget(e.target.value)}>
                  <option value="perso">Pour moi seulement</option>
                  <option value="common">J'ai payé pour le groupe</option>
                  <option value="">Ne pas compter</option>
                </Choix>
              </div>
            )}
            {(lu.adresse || !trip) && <div className="form-group"><label htmlFor="q9-logement">Logement</label><input id="q9-logement" value={lu.adresse} maxLength={200} onChange={e => setLu(l => ({ ...l, adresse: e.target.value }))} placeholder="Adresse, si tu la connais" /></div>}
            <Jetons titre={trip ? 'Dans tes bagages' : 'Dans ta valise'} liste={lu.valise} nom={o => o.texte} onRetire={o => enleve('valise', o)} />
            <Jetons titre="Dans le sac à dos" liste={lu.sac} nom={o => o.texte} onRetire={o => enleve('sac', o)} />
            {trip ? lu.infos.map((b, i) => <p key={i} className="q9-lignes-info"><b>{b.titre}</b><br />{b.contenu}<br /><button type="button" className="q9-lien" onClick={() => enleve('infos', b)}>Ne pas garder</button></p>)
              : <Jetons titre="Dans la page Infos" liste={lu.infos} nom={b => b.titre} onRetire={b => enleve('infos', b)} />}
          </>
        )}

        {erreur && <p className="q9-alerte" role="alert">{erreur}</p>}
        {etat !== 'lecture' && (
          <div className="modal-actions">
            <button className="btn" onClick={() => (etat === 'relecture' ? (setErreur(''), setEtat('saisie')) : onClose())}>{etat === 'relecture' ? 'Retour' : 'Annuler'}</button>
            <button className="btn btn-primary" disabled={etat === 'relecture' && vide} onClick={etat === 'relecture' ? enregistrer : lire}>{etat === 'relecture' ? (trip ? 'Ajouter au séjour' : 'Créer le séjour') : trip ? 'Lire et ranger' : 'Préparer mon séjour'}</button>
          </div>
        )}
      </div>
    </div>
  )

  function champLien() {
    return (
      <div className="form-group">
        <label htmlFor="q9-lien">Lien d'une page</label>
        <input id="q9-lien" inputMode="url" autoComplete="off" value={adresse} onChange={e => { setAdresse(e.target.value); setErreur('') }} placeholder={trip ? 'https://…' : 'https://www.ucpa.com/sejour/…'} />
        {!trip && liens.length > 1 && (
          <div className="q9-hesite">
            <p>Tu as collé {liens.length} liens. {liens.length > 2 ? 'Vous hésitez ?' : 'Vous hésitez entre les deux ?'}</p>
            <button className="q9-btn" onClick={comparer}>Comparer et voter entre amis</button>
            <small>Sinon, continue : je prépare un séjour pour chaque lien, l'un après l'autre.</small>
          </div>
        )}
      </div>
    )
  }
}
