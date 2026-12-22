import { useEffect, useState } from 'react'
import { Train } from './Paysage'
import { activitesDe, ajouteAuSejour, ajouteJours, construitSejour, joursHors, lirePistes, lireSejour, liensDans, MAX_FICHIERS, prepareFichier, sejourAComparer } from '../utils/importSejour'
import { cap, jourSemaine, jourCourt, periode } from '../utils/texte'

const euros = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })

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
      setLu(r); setRetire(new Set(trip ? r.activites.filter(a => joursHors(trip, a.date) > 7) : []))
      if (!trip) { setNom(r.nom); setDebut(d => d || r.debut || '') }
      setEtat('relecture')
    } catch (e) { setErreur(e.message); setEtat('saisie') }
  }

  const comparer = async () => {
    setErreur(''); setEtat('lecture')
    const r = await lirePistes(liens)
    if (r.pistes.length < 2) { setErreur(r.erreur); return setEtat('saisie') }
    if (r.erreur) alert(r.erreur)
    onSave(sejourAComparer(r.pistes))
  }

  const enregistrer = () => {
    if (trip) return onSave(t => ajouteAuSejour(t, lu, { garde: new Set(lu.activites.filter(a => !retire.has(a))), budget, vid }))
    if (!debut) return setErreur("Choisis la date d'arrivée.")
    const { trip: nouveau, bagages } = construitSejour(lu, { nom, debut, lien: liens[0], retire })
    onSave(nouveau, bagages, liens.slice(1).join(' '))
  }

  const bascule = a => setRetire(r => { const n = new Set(r); n.has(a) ? n.delete(a) : n.add(a); return n })
  const choixDate = !trip && (
    <div className="form-group">
      <label htmlFor="q9-arrivee">Date d'arrivée{etat === 'saisie' && ' (si tu la connais)'}</label>
      <input id="q9-arrivee" type="date" value={debut} onChange={e => { setDebut(e.target.value); setErreur('') }} />
    </div>
  )
  const affaires = lu ? lu.valise.length + lu.sac.length : 0
  const connues = trip ? activitesDe(trip) : []
  const groupes = !lu ? [] : trip
    ? [...new Set(lu.activites.map(a => a.date))].sort().map(d => ({ titre: cap(jourCourt(d)), activites: lu.activites.filter(a => a.date === d), hors: joursHors(trip, d) }))
    : lu.jours.map(j => ({ titre: debut ? cap(jourSemaine(ajouteJours(debut, j.jour - 1))) : `Jour ${j.jour}`, activites: j.activites }))
  const prix = trip && lu ? lu.activites.filter(a => !retire.has(a)).reduce((n, a) => n + a.prix, 0) : 0
  const vide = trip && lu && !affaires && !lu.infos.length && !lu.adresse && lu.activites.every(a => retire.has(a))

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
            <p>Relis avant d'enregistrer : l'IA peut se tromper. Décoche ce que tu ne veux pas garder.</p>
            {!trip && (
              <div className="form-group">
                <label htmlFor="q9-nom">Nom du séjour</label>
                <input id="q9-nom" value={nom} maxLength={60} onChange={e => setNom(e.target.value)} />
              </div>
            )}
            {choixDate}
            {!trip && debut && <p className="q9-dates">{periode(debut, ajouteJours(debut, lu.nbJours - 1))}</p>}
            {!trip && debut && lu.jourArrivee && jourSemaine(debut).toLowerCase() !== lu.jourArrivee && <p className="q9-alerte">D'après la page, l'arrivée se fait le {lu.jourArrivee}. Vérifie ta date.</p>}
            {groupes.map((j, n) => (
              <fieldset key={n}>
                <legend>{j.titre}</legend>
                {j.hors > 0 && <p className="q9-hors">{j.hors > 7 ? 'Cette date est loin de ton séjour. Elle est peut-être mal lue.' : 'Ce jour est en dehors du séjour. Je l\'ajoute au planning.'}</p>}
                {j.activites.map((a, i) => (
                  <label key={i}>
                    <input type="checkbox" checked={!retire.has(a)} disabled={j.hors > 7} onChange={() => bascule(a)} />
                    <span>
                      <b>{a.debut && `${a.debut} `}{a.titre}</b>
                      {(a.resume || a.prix > 0) && <small>{[a.resume, trip && a.prix > 0 && euros(a.prix)].filter(Boolean).join(', ')}</small>}
                      {trip && a.description && <small>{a.description}</small>}
                      {a.remplace && <small className="q9-remplace">Met à jour « {connues.find(x => x.id === a.remplace)?.title} »</small>}
                    </span>
                  </label>
                ))}
              </fieldset>
            ))}
            {prix > 0 && (
              <div className="form-group">
                <label htmlFor="q9-budget">{euros(prix)} dans le budget</label>
                <select id="q9-budget" value={budget} onChange={e => setBudget(e.target.value)}>
                  <option value="perso">Pour moi seulement</option>
                  <option value="common">J'ai payé pour le groupe</option>
                  <option value="">Ne pas compter</option>
                </select>
              </div>
            )}
            {lu.adresse && <p><b>Logement</b><br />{lu.adresse}</p>}
            {trip && lu.infos.map((b, i) => <p key={i} className="q9-lignes-info"><b>{b.titre}</b><br />{b.contenu}</p>)}
            {(affaires > 0 || (!trip && lu.infos.length > 0)) && <p><b>Aussi ajouté</b><br />{[affaires > 0 && (trip ? `dans tes bagages : ${[...lu.valise, ...lu.sac].map(o => o.texte.toLowerCase()).join(', ')}` : `${affaires} affaires à emporter`), !trip && lu.infos.length > 0 && `dans Infos : ${lu.infos.map(b => b.titre.toLowerCase()).join(', ')}`].filter(Boolean).join(' ; ')}.</p>}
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
