import { useEffect, useMemo, useRef, useState } from 'react'
import { OPTIONS } from '../options'
import Langue from '../idees/Langue'
import Legal from '../idees/Legal'
import Logo from './Logo'
import AuthForm from './AuthForm'
import Film from './Film'
import Bagage from '../idees/Bagage'
import { Paysage, Train } from './Paysage'
import { decorDe } from '../utils/decor'
import { CIELS, couleurs, moment } from '../utils/ciel'
import { useIncline } from '../utils/incline'
import { useVisitPhotos, visitPhoto } from '../utils/photos'

// ─── LE BILLET : une autre destination à chaque visite ──────────────────────
const U = id => `https://images.unsplash.com/photo-${id}?w=1000&q=80&fit=crop`
const DESTINATIONS = [
  { nom: "Val d'Isère", nuits: 7, secours: U('1506905925346-21bda4d32df4') },
  { nom: 'Chamonix', nuits: 4, secours: U('1522926193341-e9ffd686c60f') },
  { nom: 'Annecy', nuits: 3, secours: U('1439066615861-d1af74d74000') },
  { nom: 'Biarritz', nuits: 5, secours: U('1507525428034-b723cf961d3e') },
  { nom: 'Rome', nuits: 4, secours: U('1552832230-c0197dd311b5') },
  { nom: 'Barcelone', nuits: 3, secours: U('1583422409516-2895a77efed6') },
]

function choisirDestination() {
  let last = null
  try { last = localStorage.getItem('q9_billet') } catch {}
  const list = DESTINATIONS.filter(d => d.nom !== last)
  const d = list[Math.floor(Math.random() * list.length)]
  // Départ un samedi, dans 3 semaines environ
  const depart = new Date()
  depart.setDate(depart.getDate() + 21 + (6 - depart.getDay()))
  const retour = new Date(depart)
  retour.setDate(retour.getDate() + d.nuits)
  const f = x => x.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
  return { ...d, depart: f(depart), retour: f(retour) }
}

const LABELS = { jour: 'Jour', soir: 'Soir', nuit: 'Nuit' }

// ─── EXEMPLES ───────────────────────────────────────────────────────────────
const IDEES = [
  { t: 'Tour du lac', d: '6 km à plat, 2 h', h: '09:30' },
  { t: 'Visite de la fromagerie', d: 'Dégustation à la fin, 1 h', h: '14:30' },
  { t: 'Coucher de soleil au belvédère', d: '20 min à pied depuis le parking', h: '18:00' },
]
const PANNEAU = [
  { h: '09:00', t: 'Rando au lac', e: 'Fait', c: 'fait' },
  { h: '13:00', t: "Pique-nique au bord de l'eau", e: 'En cours', c: 'cours' },
  { h: '14:30', t: 'Visite de la fromagerie', e: 'dans 40 min', c: 'suivant' },
  { h: '19:30', t: 'Fondue au village', e: "À l'heure" },
]
const PISTES = [
  { t: 'Quatre jours de ski', d: "Val d'Isère, matériel et cours compris", v: ['Karim'] },
  { t: 'Un week-end escalade', d: 'Chamonix, avec un moniteur', v: ['Jo', 'Manon'] },
]
const DETTES = [['Manon', '320 €'], ['Jo', '200 €'], ['Karim', '120 €']]
const QUESTIONS = [
  ['Ça marche sans réseau ?', "Oui. Une fois ton séjour ouvert sur ton téléphone, tu le retrouves dans le train ou en montagne. Tes changements partent quand le réseau revient."],
  ["C'est payant ?", 'Non. Il suffit de créer un compte.'],
  ['Mes amis doivent-ils avoir un compte ?', "Oui, un compte gratuit. Ils ouvrent ton lien ou scannent ton QR code, s'inscrivent, et le séjour les attend."],
  ['Je peux demander un horaire sans tout relire ?', "Oui. Écris « à quelle heure est mon train ? » ou « je dois combien ? » : l'IA cherche dans ce qui est noté dans ton séjour et te répond."],
  ['Mon séjour est déjà réservé, ça sert encore ?', "Oui. Donne à l'IA la page du séjour ou tes billets : elle prépare le planning et note les prix écrits, tu relis et tu corriges. Restent les valises et les amis à inviter."],
  ["Un ami ne vient que deux jours, c'est possible ?", 'Oui. Choisis ses jours en l\'invitant : il ne paie que sa part de ces jours-là.'],
  ["Peut-on se fier à l'IA ?", "Ce sont des idées, pas des certitudes. Vérifie les horaires et l'état des sentiers sur les sites officiels avant de partir."],
  ['Qui voit mon séjour ?', 'Les personnes que tu invites. Tes billets et tes dépenses « Pour moi » leur restent cachés. La personne qui gère le site peut aussi y accéder, pour dépanner.'],
]
// Quatre temps, comme quatre gares sur la ligne
const ARRETS = [
  ['Crée le séjour', "Une destination et des dates, ou le lien d'un séjour déjà organisé. Le décor, la photo et la météo suivent."],
  ["Laisse l'IA proposer", "Elle remplit les journées avec toi. Tu ajustes, elle ne repropose pas ce qui est déjà prévu."],
  ['Invite tes amis', 'Par e-mail, par lien ou en leur montrant un QR code. Pour tout le séjour ou seulement quelques jours.'],
  ['Poinçonne ton billet', 'Un trou par journée passée. Au retour, ta photo et tes chiffres font une image prête pour ta story, et une gare s\'ouvre sur ta carte.'],
]
const SAC = ['Gourde', 'Veste de pluie', 'Crème solaire', 'Lampe frontale']

// ─── FENÊTRES : COMPTE ET CODE ──────────────────────────────────────────────
function Dialog({ onClose, label, children }) {
  const ref = useRef(null)
  useEffect(() => { if (!ref.current.open) ref.current.showModal() }, [])
  return (
    <dialog ref={ref} className="q9-dialog" aria-label={label} onClose={onClose} onMouseDown={e => e.target === ref.current && ref.current.close()}>
      <button type="button" className="q9-fermer" aria-label="Fermer" onClick={() => ref.current.close()}>×</button>
      {children}
    </dialog>
  )
}

function CodeForm({ onCode }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault()
    if (!code.trim()) return setError('Entre le code que tu as reçu.')
    setBusy(true); setError('')
    const err = await onCode(code.trim().toUpperCase())
    setBusy(false)
    if (err) setError(err)
  }
  return (
    <form onSubmit={submit}>
      <h2>Monte à bord</h2>
      <label htmlFor="q9-code">Le code que ton ami t'a envoyé</label>
      <input id="q9-code" className="q9-code" value={code} onChange={e => setCode(e.target.value)} placeholder="SHR-ABCD2345" autoComplete="off" autoCapitalize="characters" />
      <p className="q9-erreur" role="alert">{error}</p>
      <button className="q9-btn q9-jaune" disabled={busy}>{busy ? 'Vérification…' : 'Valider le code'}</button>
    </form>
  )
}

export default function Landing({ inscrire, onExemple, onCode, invited, inviteName, onCancelInvite }) {
  const [heure, setHeure] = useState(moment)
  const [billet] = useState(choisirDestination)
  const [dialog, setDialog] = useState(inscrire ? 'signup' : null) // null | 'signup' | 'login' | 'code'
  const [sac, setSac] = useState([true, true, true, false])
  const [ajouts, setAjouts] = useState([true, false, false])
  const [votes, setVotes] = useState([false, false])
  const [photoKo, setPhotoKo] = useState(false), penche = useIncline()

  useVisitPhotos([billet.nom])
  const photo = visitPhoto(billet.nom)
  const c = couleurs(heure)

  useEffect(() => { try { localStorage.setItem('q9_billet', billet.nom) } catch {} }, [billet])

  const contenu = useMemo(() => SAC.map((text, i) => ({ id: text, text, done: sac[i] })), [sac])

  const inscription = () => setDialog('signup')
  const bascule = (setter, i) => setter(l => l.map((v, j) => (j === i ? !v : v)))

  return (
    <div className="q9">
      <header className="q9-hero" style={{ background: c.sky }}>
        <Paysage c={c} decor={decorDe({ destination: billet.nom })}><Train c={c} /></Paysage>
        <div className="q9-in">
          <div className="q9-top">
            <Logo size={36} />
            <div className="q9-acces">
              <button className="q9-lien" onClick={() => setDialog('login')}>Se connecter</button>
              <button className="q9-btn" onClick={inscription}>Créer un compte</button>
            </div>
          </div>
          <div className="q9-duo">
            <div>
              <h1><span>Rendez-vous</span> wagon&nbsp;9</h1>
              <p className="q9-lead">De « on part où ? » au dernier souvenir : l'IA vous aide à bâtir le programme, et le budget, les valises et les invitations suivent au même endroit.</p>
              <div className="q9-actions">
                <button className="q9-btn" onClick={inscription}>Créer un séjour</button>
                <button className="q9-btn q9-vide" onClick={() => setDialog('code')}>J'ai un code</button>
              </div>
              <div className="q9-voir">
                {onExemple && <button className="q9-lien" onClick={onExemple}>Visiter un séjour exemple</button>}
                <button className="q9-lien" onClick={() => setDialog('film')}>Voir la vidéo, une minute</button>
                <Langue />
              </div>
            </div>
            <div className="q9-billet" ref={penche}>
              <div className="q9-bande"><span>Billet de séjour</span><span>Wagon 9</span></div>
              <div className="q9-photo">
                {!photoKo && <img src={photo?.url || billet.secours} alt={`Vue de ${billet.nom}`} onError={() => setPhotoKo(true)} />}
                <strong>{billet.nom}</strong>
              </div>
              <dl>
                <div><dt>Départ</dt><dd>{billet.depart}</dd></div>
                <div><dt>Retour</dt><dd>{billet.retour}</dd></div>
                <div><dt>Durée</dt><dd>{billet.nuits} nuits</dd></div>
              </dl>
              <div className="q9-talon">
                <dl><div><dt>À bord</dt><dd>Léa, Karim, Jo, Manon</dd></div></dl>
                <svg aria-hidden="true" width="104" height="44" viewBox="0 0 104 44"><path d="M2 0V44M8 0V44M17 0V44M22 0V44M33 0V44M39 0V44M44 0V44M55 0V44M64 0V44M69 0V44M80 0V44M86 0V44M95 0V44M101 0V44" stroke="#1d1838" strokeWidth="3" /></svg>
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="q9-ciel" style={{ background: c.near }}>
        <div className="q9-in">
          <span>Le paysage suit la destination, l'heure et la saison, comme dans l'appli.</span>
          <div>
            {Object.keys(CIELS).map(k => <button key={k} aria-pressed={k === heure} onClick={() => setHeure(k)}>{LABELS[k]}</button>)}
          </div>
          {photo?.credit && <small>Photo : <a href={`${photo.creditUrl}?utm_source=wagon9&utm_medium=referral`} target="_blank" rel="noreferrer">{photo.credit}</a> sur <a href="https://unsplash.com/?utm_source=wagon9&utm_medium=referral" target="_blank" rel="noreferrer">Unsplash</a></small>}
        </div>
      </div>

      <section className="q9-parcours">
        <div className="q9-in">
          <h2>Quatre arrêts, du départ au retour</h2>
          <ol>{ARRETS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
        </div>
      </section>

      {onExemple && (
        <section className="q9-essai">
          <div className="q9-in q9-duo">
            <div>
              <h2>Monte à bord, sans compte</h2>
              <p>Quatre amis, cinq jours à Annecy. Fais rouler le train d'un écran à l'autre, coche la valise, ajoute une activité : c'est le vrai site, et rien n'est enregistré.</p>
              <p>Passe d'avant à après le départ : le séjour change avec toi. Chacun a son visage à la fenêtre du train, et le tien s'habille comme tu veux.</p>
              <button className="q9-btn q9-jaune" onClick={onExemple}>Ouvrir le séjour exemple</button>
            </div>
            <div className="q9-telephone"><iframe src="/?exemple" title="Aperçu du séjour exemple" loading="lazy" /></div>
          </div>
        </section>
      )}

      <section className="q9-ia">
        <div className="q9-in q9-duo">
          <div>
            <h2>L'IA prépare le programme avec toi</h2>
            <p>Dis-lui ce que vous aimez, ou laisse-la remplir toute la semaine. Elle propose des activités adaptées à ta destination, avec la durée, la distance et le matériel à prévoir.</p>
            <p>Tu as déjà réservé ? Donne-lui la page du séjour, un billet de train ou une capture d'écran : elle range tout au bon jour, et tu relis avant d'enregistrer. Le QR code du billet reste prêt à montrer, même sans réseau.</p>
            <p>Avant le départ, le contrôleur relit tout : un soir sans dîner, un trajet trop serré, une nuit sans logement.</p>
            <button className="q9-btn q9-jaune" onClick={inscription}>Essayer pour mon séjour</button>
          </div>
          <div className="q9-chat">
            <p className="q9-demande">Une journée tranquille à la montagne, sans trop marcher</p>
            <ul>
              {IDEES.map((a, i) => (
                <li key={a.t} className={ajouts[i] ? 'on' : ''}>
                  <span><b>{a.t}</b><small>{a.d}</small></span>
                  <button aria-pressed={ajouts[i]} aria-label={`${ajouts[i] ? 'Retirer' : 'Ajouter'} : ${a.t}`} onClick={() => bascule(setAjouts, i)}>{ajouts[i] ? `Ajouté, ${a.h}` : 'Ajouter'}</button>
                </li>
              ))}
            </ul>
            <p className="q9-note">Exemple de propositions</p>
          </div>
        </div>
      </section>

      <section>
        <div className="q9-in q9-duo">
          <div>
            <h2>Vous hésitez ? Votez</h2>
            <p>Colle les liens des séjours qui vous tentent. L'IA lit les pages et les met côte à côte, chacun vote.</p>
            <p>Celui que vous choisissez devient votre séjour, avec son programme et sa liste de valise.</p>
            <p>Et pour la date, chacun coche ses jours libres : Wagon 9 trouve la période où il y a le plus de monde.</p>
          </div>
          <div className="q9-chat">
            <ul>
              {PISTES.map((p, i) => {
                const pour = votes[i] ? ['Toi', ...p.v] : p.v
                return (
                  <li key={p.t} className={votes[i] ? 'on' : ''}>
                    <span><b>{p.t}</b><small>{p.d}</small><small>{pour.length} vote{pour.length > 1 ? 's' : ''} : {pour.join(', ')}</small></span>
                    <button aria-pressed={votes[i]} aria-label={`Voter : ${p.t}`} onClick={() => bascule(setVotes, i)}>{votes[i] ? 'Voté' : 'Je vote'}</button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </section>

      <section className="q9-nuit">
        <div className="q9-in q9-duo">
          <div>
            <h2>Le jour J, tout est affiché</h2>
            <p>Chaque journée a son planning. Sur place, Wagon 9 s'ouvre sur la suite : le prochain rendez-vous, le temps qu'il fait et ce qu'il faut mettre dans le sac. Un code, une adresse, un numéro de train ? La loupe les retrouve en trois lettres, même sans réseau.</p>
            <p>Deux heures avant un train ou un rendez-vous, ton téléphone te prévient. Et le plan du séjour dessine tes journées comme des lignes de métro, avec le logement au milieu. Pose une tablette sur la table : l'écran de bord affiche le prochain arrêt en grand.</p>
            <p>Un menu en italien ? Prends-le en photo : il est traduit, et les plats à éviter sont signalés. Tes parents, eux, ont une page à eux pour savoir où vous êtes.</p>
          </div>
          <div className="q9-panneau">
            <div className="q9-panneau-tete" aria-hidden="true"><span>Heure</span><span>Destination</span><span>13:50</span></div>
            <ul>{PANNEAU.map(a => <li key={a.h} className={a.c}><div><time>{a.h}</time><b>{a.t}</b><span>{a.e}</span></div></li>)}</ul>
          </div>
        </div>
      </section>

      <section className="q9-bleu">
        <div className="q9-in q9-duo q9-inverse">
          <div className="q9-budget">
            <div><strong>1 280 €</strong><span>soit 320 € par personne</span></div>
            <ul>{DETTES.map(([q, m]) => <li key={q}><span>{q} rembourse Léa</span><b>{m}</b></li>)}</ul>
          </div>
          <div>
            <h2>Qui doit combien, sans calculette</h2>
            <p>Chacun note ce qu'il paie, ou prend le ticket en photo et l'IA le remplit. En livres ou en yens, c'est converti en euros. Wagon 9 partage les dépenses et indique les remboursements à faire à la fin. Si Jo ne vient que deux jours, son partage en tient compte. À la fin, tout tient sur un ticket de caisse à envoyer au groupe.</p>
            <p>Vous n'avez pas payé le même prix ? Chacun voit son propre total. Tes billets et tes dépenses à toi restent cachés du groupe.</p>
            <p>Sur place, on sait aussi qui cuisine, qui fait la vaisselle et qui a une place dans sa voiture.</p>
          </div>
        </div>
      </section>

      <section className="q9-soleil">
        <div className="q9-in q9-duo">
          <div>
            <h2>Rien n'est resté sur le lit</h2>
            <p>Avant de partir, une liste dit qui réserve le train et qui paie l'acompte, et pour quand. Ensuite, une valise par voyageur, et un sac à dos qui change selon la sortie du jour. L'IA dit ce qu'il te manque, et à dix jours du départ, la météo prévue complète la liste. Touche une affaire : elle tombe dans la valise. Pour ce qui sert à tous, une seule personne s'en charge : Jo prend l'enceinte, Karim les cartes.</p>
            <div className="q9-liste">
              <b>Le sac de Manon pour mardi</b>
              {SAC.map((t, i) => <label key={t}><input type="checkbox" checked={sac[i]} onChange={() => bascule(setSac, i)} /><span>{t}</span></label>)}
            </div>
          </div>
          <Bagage type="sac" items={contenu} />
        </div>
      </section>

      <section>
        <div className="q9-in">
          <h2>Les questions qu'on se pose</h2>
          <div className="q9-questions q9-deux">{[0, 1].map(c => <div key={c}>{QUESTIONS.filter((_, i) => i < QUESTIONS.length / 2 === !c).map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>)}</div>
        </div>
      </section>

      <section className="q9-nuit">
        <div className="q9-in">
          <h2>On part quand ?</h2>
          <button className="q9-btn q9-jaune" onClick={inscription}>Créer mon compte</button>
          <footer><Logo size={28} /><span>Organise tes séjours entre amis</span>{OPTIONS.legal && <button className="q9-lien" onClick={() => setDialog('legal')}>Confidentialité et mentions légales</button>}<Langue /></footer>
        </div>
      </section>

      {dialog === 'film' && !invited && <Dialog label="Vidéo de présentation" onClose={() => setDialog(null)}><Film auto /></Dialog>}
      {OPTIONS.legal && dialog === 'legal' && !invited && <Dialog label="Confidentialité et mentions légales" onClose={() => setDialog(null)}><Legal /></Dialog>}
      {dialog === 'code' && !invited && <Dialog label="Entrer un code" onClose={() => setDialog(null)}><CodeForm onCode={onCode} /></Dialog>}
      {(invited || dialog === 'signup' || dialog === 'login') && (
        <Dialog key={invited ? 'invitation' : dialog} label="Compte Wagon 9" onClose={() => { setDialog(null); if (invited) onCancelInvite() }}>
          <AuthForm mode={dialog === 'login' ? 'login' : 'signup'}
            invite={invited && (inviteName ? `Invitation : ${inviteName}` : 'Tu es invité dans un séjour')} />
        </Dialog>
      )}
    </div>
  )
}
