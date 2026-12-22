import { useEffect, useRef, useState } from 'react'
import Logo from './Logo'
import AuthForm from './AuthForm'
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

// ─── LE CIEL : suit l'heure et la saison ────────────────────────────────────
const CIELS = {
  jour: { sky: 'linear-gradient(180deg,#1b629f 0%,#2570ad 55%,#9fd0ea 82%,#fdebc4 100%)', sun: '#fff3c9', snow: '#ffffff' },
  soir: { sky: 'linear-gradient(180deg,#2b2350 0%,#8a3465 45%,#b8446a 62%,#f59a4c 88%)', sun: '#ffdf9a', far: '#96456f', snow: '#ffc9a3', mid: '#5b2c5c', near: '#2a1b44' },
  nuit: { sky: 'linear-gradient(180deg,#080d26 0%,#18245a 60%,#3d4f8f 100%)', sun: '#f2f0dc', far: '#4a5b9b', snow: '#dfe6ff', mid: '#263573', near: '#0d1438' },
}
// De jour, les collines prennent la couleur de la saison
const COLLINES = {
  hiver: { far: '#8fb3d1', mid: '#5b86ad', near: '#1d4468' },
  printemps: { far: '#7db59a', mid: '#3f8a68', near: '#17503f' },
  ete: { far: '#7fb0cf', mid: '#3f7fa6', near: '#17486b' },
  automne: { far: '#c9956a', mid: '#99583a', near: '#4d2a2a' },
}
const saison = () => ['hiver', 'hiver', 'printemps', 'printemps', 'printemps', 'ete', 'ete', 'ete', 'automne', 'automne', 'automne', 'hiver'][new Date().getMonth()]
const moment = () => {
  const h = new Date().getHours()
  const coucher = { hiver: 17, printemps: 20, ete: 21, automne: 18 }[saison()]
  if (h < 7 || h >= coucher + 2) return 'nuit'
  return h >= coucher - 1 ? 'soir' : 'jour'
}
const LABELS = { jour: 'Jour', soir: 'Soir', nuit: 'Nuit' }

// ─── EXEMPLES ───────────────────────────────────────────────────────────────
const IDEES = [
  { t: 'Tour du lac', d: '6 km à plat, 2 h', h: '09:30' },
  { t: 'Visite de la fromagerie', d: 'Dégustation à la fin, 1 h', h: '14:30' },
  { t: 'Coucher de soleil au belvédère', d: '20 min à pied depuis le parking', h: '18:00' },
]
const JOUR = [
  { h: '09:00', t: 'Rando au lac', d: '8 km, 450 m de montée, prévoir une veste' },
  { h: '13:00', t: "Pique-nique au bord de l'eau", d: "Jo s'occupe des courses" },
  { h: '19:30', t: 'Fondue au village', d: 'Table pour quatre, prix ajouté au budget' },
]
const DETTES = [['Manon', '320 €'], ['Jo', '200 €'], ['Karim', '120 €']]
const SAC = ['Gourde', 'Veste de pluie', 'Crème solaire', 'Lampe frontale']

const ARCHES = [40, 150, 260, 370, 480, 590, 700, 810, 920, 1030, 1140].map(x => `M${x} 420V372A40 40 0 0 1 ${x + 80} 372V420Z`).join('')

function Paysage({ c }) {
  return (
    <svg className="q9-paysage" aria-hidden="true" viewBox="0 0 1280 420" preserveAspectRatio="xMidYMax slice">
      <circle cx="700" cy="150" r="58" fill={c.sun} />
      <path d="M0 270C90 230 130 170 210 150C260 138 290 190 350 200C430 210 470 96 560 84C620 78 650 160 730 176C810 190 850 110 930 100C1010 92 1060 190 1140 196C1200 200 1240 170 1280 160V420H0Z" fill={c.far} />
      <path d="M560 84C530 88 505 108 486 132L520 124L540 146L566 118L590 142L612 116C598 96 582 82 560 84ZM930 100C902 104 884 116 868 132L898 128L920 148L944 124L974 136L990 118C972 104 950 98 930 100Z" fill={c.snow} />
      <path d="M0 310C120 250 210 236 330 270C450 304 520 230 640 226C780 222 830 300 960 282C1080 266 1160 220 1280 244V420H0Z" fill={c.mid} />
      <path fillRule="evenodd" d={`M0 312H1280V420H0Z${ARCHES}`} fill={c.near} />
      <g className="q9-train">
        <path d="M452 310V272Q452 264 460 264H770C806 264 826 288 834 310Z" fill="#fff" />
        <path d="M452 296H828L834 310H452Z" fill="#d13f1f" />
        <path d="M472 274H502V288H472ZM512 274H542V288H512ZM552 274H582V288H552ZM604 274H634V288H604ZM644 274H674V288H644ZM684 274H714V288H684ZM758 273H774C788 274 798 280 805 288H758Z" fill={c.near} />
        <path d="M592 264V310M724 264V310" stroke={c.near} strokeWidth="2" />
      </g>
    </svg>
  )
}

function SacADos() {
  return (
    <svg className="q9-sac" role="img" aria-label="Un sac à dos de randonnée" viewBox="0 0 400 440">
      <ellipse cx="205" cy="418" rx="150" ry="14" fill="#e09f22" />
      <path d="M150 74C150 14 250 14 250 74" fill="none" stroke="#1d1838" strokeWidth="14" />
      <rect x="84" y="52" width="232" height="52" rx="26" fill="#2f7fc4" /><circle cx="110" cy="78" r="14" fill="#bfe0f3" /><path d="M150 52V104M250 52V104" stroke="#1d1838" strokeWidth="10" />
      <path d="M92 170C92 116 130 96 200 96C270 96 308 116 308 170V372C308 402 290 416 262 416H138C110 416 92 402 92 372Z" fill="#d13f1f" />
      <path d="M250 100C290 108 308 130 308 170V372C308 402 290 416 262 416H236C262 330 268 200 250 100Z" fill="#a82f14" />
      <path d="M84 176C84 120 130 96 200 96C270 96 316 120 316 176C316 214 270 226 200 226C130 226 84 214 84 176Z" fill="#ea6a45" />
      <path d="M150 196V262M250 196V262" stroke="#1d1838" strokeWidth="12" /><rect x="138" y="244" width="24" height="22" rx="4" fill="#fff" /><rect x="238" y="244" width="24" height="22" rx="4" fill="#fff" />
      <rect x="122" y="286" width="156" height="106" rx="18" fill="#ea6a45" /><path d="M136 312H264" stroke="#1d1838" strokeWidth="5" /><path d="M250 312V332" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M308 262h26a10 10 0 0 1 10 10v112a14 14 0 0 1-14 14h-22Z" fill="#1c5f98" /><rect x="312" y="236" width="24" height="28" rx="5" fill="#fff" />
    </svg>
  )
}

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

export default function Landing({ onCode, invited, inviteName, onCancelInvite }) {
  const [heure, setHeure] = useState(moment)
  const [billet] = useState(choisirDestination)
  const [dialog, setDialog] = useState(null) // null | 'signup' | 'login' | 'code'
  const [sac, setSac] = useState([true, true, true, false])
  const [ajouts, setAjouts] = useState([true, false, false])
  const [photoKo, setPhotoKo] = useState(false)

  useVisitPhotos([billet.nom])
  const photo = visitPhoto(billet.nom)
  const c = { ...CIELS[heure], ...(heure === 'jour' ? COLLINES[saison()] : {}) }

  useEffect(() => { try { localStorage.setItem('q9_billet', billet.nom) } catch {} }, [billet])

  const inscription = () => setDialog('signup')
  const bascule = (setter, i) => setter(l => l.map((v, j) => (j === i ? !v : v)))

  return (
    <div className="q9">
      <header className="q9-hero" style={{ background: c.sky }}>
        <Paysage c={c} />
        <div className="q9-in">
          <div className="q9-top">
            <Logo size={36} />
            <button className="q9-lien" onClick={() => setDialog('login')}>Se connecter</button>
          </div>
          <div className="q9-duo">
            <div>
              <h1><span>Rendez-vous</span> quai&nbsp;9</h1>
              <p className="q9-lead">Dis où vous partez : l'IA vous aide à bâtir le programme. Le budget, les valises et les invitations de votre séjour entre amis suivent, au même endroit.</p>
              <div className="q9-actions">
                <button className="q9-btn" onClick={inscription}>Créer un séjour</button>
                <button className="q9-btn q9-vide" onClick={() => setDialog('code')}>J'ai un code</button>
              </div>
            </div>
            <div className="q9-billet">
              <div className="q9-bande"><span>Billet de séjour</span><span>Quai 9</span></div>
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
          <span>Le ciel suit l'heure et la saison, comme dans l'appli.</span>
          <div>
            {Object.keys(CIELS).map(k => <button key={k} aria-pressed={k === heure} onClick={() => setHeure(k)}>{LABELS[k]}</button>)}
          </div>
          {photo?.credit && <small>Photo : <a href={`${photo.creditUrl}?utm_source=quai9&utm_medium=referral`} target="_blank" rel="noreferrer">{photo.credit}</a> sur <a href="https://unsplash.com/?utm_source=quai9&utm_medium=referral" target="_blank" rel="noreferrer">Unsplash</a></small>}
        </div>
      </div>

      <section className="q9-ia">
        <div className="q9-in q9-duo">
          <div>
            <h2>L'IA prépare le programme avec toi</h2>
            <p>Dis-lui ce que vous aimez, ou laisse-la remplir toute la semaine. Elle propose des activités adaptées à ta destination, avec la durée, la distance et le matériel à prévoir.</p>
            <p>Tu gardes ce qui te plaît, tu demandes autre chose pour le reste, et ça file dans le planning.</p>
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
            <h2>Chaque jour a sa page</h2>
            <p>Pose les activités, déplace-les quand la météo change, et garde les horaires, le dénivelé et le matériel sous la main.</p>
          </div>
          <div className="q9-jour">
            <div><strong>Mardi</strong><span>Soleil, 22°</span></div>
            <ul>{JOUR.map(a => <li key={a.h}><time>{a.h}</time><span><b>{a.t}</b><small>{a.d}</small></span></li>)}</ul>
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
            <p>Chacun note ce qu'il paie. Quai 9 partage les dépenses et indique les remboursements à faire à la fin.</p>
          </div>
        </div>
      </section>

      <section className="q9-soleil">
        <div className="q9-in q9-duo">
          <div>
            <h2>Rien n'est resté sur le lit</h2>
            <p>Une valise par voyageur, et un sac à dos qui change selon la sortie du jour.</p>
            <div className="q9-liste">
              <b>Le sac de Manon pour mardi</b>
              {SAC.map((t, i) => <label key={t}><input type="checkbox" checked={sac[i]} onChange={() => bascule(setSac, i)} /><span>{t}</span></label>)}
            </div>
          </div>
          <SacADos />
        </div>
      </section>

      <section className="q9-nuit">
        <div className="q9-in">
          <h2>Trois arrêts avant le départ</h2>
          <div className="q9-etapes">
            <div><h3>Crée le séjour</h3><p>Une destination, des dates. La photo et la météo arrivent toutes seules.</p></div>
            <div><h3>Laisse l'IA proposer</h3><p>Elle remplit les journées avec toi. Tu ajustes, elle ne repropose pas ce qui est déjà prévu.</p></div>
            <div><h3>Invite tes amis</h3><p>Par e-mail, par lien ou en leur montrant un QR code. L'invitation les attend dans leur compte.</p></div>
          </div>
          <button className="q9-btn q9-jaune" onClick={inscription}>Créer mon compte</button>
          <footer><Logo size={28} /><span>Organise tes séjours entre amis</span></footer>
        </div>
      </section>

      {dialog === 'code' && !invited && <Dialog label="Entrer un code" onClose={() => setDialog(null)}><CodeForm onCode={onCode} /></Dialog>}
      {(invited || dialog === 'signup' || dialog === 'login') && (
        <Dialog key={invited ? 'invitation' : dialog} label="Compte Quai 9" onClose={() => { setDialog(null); if (invited) onCancelInvite() }}>
          <AuthForm mode={dialog === 'login' ? 'login' : 'signup'}
            intro={invited && <p className="q9-intro"><strong>{inviteName ? `Tu es invité : ${inviteName}` : 'Tu es invité dans un séjour'}</strong>Crée ton compte ou connecte-toi pour monter à bord.</p>} />
        </Dialog>
      )}
    </div>
  )
}
