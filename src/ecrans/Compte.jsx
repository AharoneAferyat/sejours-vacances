import { useState, useEffect } from 'react'
import { Coche, Langue } from './Elements'
import { OPTIONS } from '../options'
import { alertesPretes, etatAlertes, eteint, allume, essaie, useInstallation, estGrand, poseGrand } from '../utils/appareil'
import { avertir, demander } from '../utils/dire'
import { Visage, MonVisage } from './Dessins'
import { invitedDaysOf, acceptInvitation, declineInvitation, resendVerification, mailsPrets, loadUser, deleteAccount, changePrenom, saveUser, usesPassword } from '../firebase'
import { jourMois } from '../utils/base'
import { presenceText, tripDates, texteRdv, rdvDu } from '../utils/sejour'

// ─── SurTelephone ──────────────────────────────────────────────────────

const ETAPES = {
  iphone: ['Ouvre Wagon 9 dans Safari.', "Touche le bouton Partager : un carré avec une flèche vers le haut. S'il n'est pas visible, il est derrière les trois points.", "Choisis « Sur l'écran d'accueil », puis « Ajouter »."],
  android: ['Ouvre Wagon 9 dans Chrome.', 'Touche les trois points, en haut à droite.', "Choisis « Ajouter à l'écran d'accueil », puis « Installer »."],
  ordinateur: ['Ouvre Wagon 9 dans Chrome ou Edge.', "Clique sur la petite icône d'installation, à droite de l'adresse du site.", 'Confirme avec « Installer ».'],
}

export function Installer() {
  const { faite, installe, appareil } = useInstallation()
  if (faite) return null
  return (
    <div className="info-card" id="installer">
      <h3>Installer Wagon 9</h3>
      <p>{appareil === 'ordinateur' ? 'Il aura sa propre fenêtre et son icône.' : "Il aura son icône sur ton écran d'accueil, comme une appli."}{appareil === 'iphone' ? " Sur iPhone, c'est nécessaire pour recevoir les alertes." : ''}</p>
      {installe ? <button className="btn btn-primary" onClick={installe}>Installer Wagon 9</button>
        : <ol className="q9-etapes">{ETAPES[appareil].map(t => <li key={t}>{t}</li>)}</ol>}
    </div>
  )
}

export function AlertesTel({ uid }) {
  const [pret, setPret] = useState(false), [etat, setEtat] = useState(''), [occupe, setOccupe] = useState(false)
  useEffect(() => { alertesPretes().then(c => setPret(!!c)); etatAlertes(uid).then(setEtat) }, [uid])
  if (!OPTIONS.alertesTel || !pret || !etat || etat === 'impossible') return null
  const change = async on => {
    setOccupe(true)
    if (!on) { await eteint(uid); setEtat('off') } else {
      const r = await allume(uid)
      setEtat(r === 'erreur' ? 'off' : r)
      if (r === 'erreur') avertir("Les alertes n'ont pas pu s'allumer. Réessaie dans un instant.")
      if (r === 'on') await teste()
    }
    setOccupe(false)
  }
  const teste = async () => { const { envoye, limite } = await essaie(); if (!envoye) avertir(limite ? "Assez d'essais pour aujourd'hui." : "L'alerte d'essai n'est pas partie. Réessaie dans un instant.") }
  return (
    <div className="info-card">
      <h3>Alertes sur cet appareil</h3>
      <p>Une semaine avant, la veille, et deux heures avant un rendez-vous, un train ou un vol. Et aussi quand un ami change un horaire. Même quand Wagon 9 est fermé.</p>
      {etat === 'installer' ? <p>Sur iPhone, installe d'abord Wagon 9 : les étapes sont juste au-dessus. Ouvre-le ensuite avec son icône, et reviens ici.</p>
        : etat === 'bloque' ? <p>Les notifications de Wagon 9 sont bloquées sur cet appareil. Autorise-les dans les réglages du navigateur ou du téléphone, puis reviens ici.</p>
          : <><Coche on={etat === 'on'} onChange={v => !occupe && change(v)}>{occupe ? 'Un instant…' : 'Me prévenir sur cet appareil'}</Coche>
            {etat === 'on' && <button className="btn" onClick={teste}>Envoyer une alerte d'essai</button>}</>}
    </div>
  )
}

// ─── Prenom ────────────────────────────────────────────────────────────

// Changer un prénom, sur place
export function Prenom({ valeur, label, onSave }) {
  const [texte, setTexte] = useState(valeur), [etat, setEtat] = useState('')
  const enregistre = async e => { e.preventDefault(); const n = texte.trim(); if (!n || n === valeur) return; setEtat('…'); setEtat((await onSave(n)) === false ? "Ça n'a pas marché. Réessaie dans un instant." : 'Enregistré.') }
  return (
    <form className="q9-prenom" onSubmit={enregistre}><label>{label}<input name="q9-champ" maxLength={30} value={texte} onChange={e => { setTexte(e.target.value); setEtat('') }} /></label>
      {texte.trim() && texte.trim() !== valeur && <button className="btn btn-primary">Enregistrer</button>}<small role="status">{etat}</small></form>
  )
}

// ─── Invitations ───────────────────────────────────────────────────────

// Invitations reçues dans son compte
export function Invitations({ user, invitations, onAccepted }) {
  const [busy, setBusy] = useState(null)
  const act = async (trip, action, then) => {
    setBusy(trip.id)
    try { await action(); then?.() } catch (e) { console.warn('Invitation :', e.code); avertir("Ça n'a pas marché. Réessaie dans un instant.") }
    setBusy(null)
  }
  return invitations.map(t => {
    const from = (t.voyageurs?.find(v => v.uid && v.uid === t.ownerUid) || t.voyageurs?.[0])?.name
    return (
      <div key={t.id} className="q9-invitation">
        <p><strong>{t.name}</strong>
          {from && !/^(Moi|Me)$/.test(from) ? `${from} t'invite` : "Tu es invité"}{t.destination && t.destination !== t.name ? `, ${t.destination}` : ''}{t.startDate && `, du ${jourMois(t.startDate)} au ${jourMois(t.endDate)}`}{invitedDaysOf(t, user.email) && `. Tu es attendu : ${presenceText(invitedDaysOf(t, user.email))}`}{(r => r && `. Rendez-vous : ${texteRdv(r)}`)(rdvDu(t, (invitedDaysOf(t, user.email) || tripDates(t))[0]))}</p>
        <div className="q9-actions">
          <button className="q9-btn q9-jaune" disabled={busy === t.id} onClick={() => act(t, () => acceptInvitation(t, user), () => onAccepted?.(t.id))}>Monter à bord</button>
          <button className="q9-btn q9-vide" disabled={busy === t.id} onClick={async () => await demander(`Refuser l'invitation à « ${t.name} » ?`) && act(t, () => declineInvitation(t.id, user.email))}>Refuser</button>
        </div>
      </div>
    )
  })
}

// Tant que l'e-mail n'est pas confirmé, on ne peut pas montrer les invitations
export function ConfirmEmail({ user }) {
  const [sent, setSent] = useState('')
  if (user.emailVerified) return null
  return (
    <div className="q9-confirmer">
      <p><b>Confirme ton e-mail</b> pour voir les invitations de tes amis. Clique sur le lien envoyé à {user.email}, puis reviens ici.</p>
      <button className="btn" onClick={async () => { const { error } = await resendVerification(); setSent(error || 'E-mail renvoyé. Regarde aussi dans les indésirables.') }}>Renvoyer l'e-mail</button>
      {sent && <p role="status">{sent}</p>}
    </div>
  )
}

// ─── Account ───────────────────────────────────────────────────────────

export function Account({ user, invitations, trips, onAccepted, visage, onVisage, onSignOut, onLegal }) {
  const [rappels, setRappels] = useState(true)
  const [habille, setHabille] = useState(false), moi = { name: user.name || 'Voyageur', avatar: visage }
  const [grand, setGrand] = useState(estGrand)
  const [mails, setMails] = useState(false)
  useEffect(() => { mailsPrets().then(setMails) }, [])
  useEffect(() => { loadUser(user.uid).then(u => setRappels(u?.rappels !== false)).catch(() => {}) }, [user.uid])
  const [closing, setClosing] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const shared = trips.filter(t => t.memberUids?.length > 1)
  const alone = trips.filter(t => !shared.includes(t))

  const remove = async e => {
    e.preventDefault()
    setBusy(true); setError('')
    const res = await deleteAccount(password, eteint)
    if (res.error) { setBusy(false); setError(res.error) }
  }

  return (
    <div className="q9-compte" data-volets="">
      <div className="info-card">
        <h3>{user.name || 'Voyageur'}</h3>
        <p>{user.email}</p>
        {OPTIONS.prenoms && <Prenom key={user.name} label="Ton prénom, vu par les autres voyageurs" valeur={user.name} onSave={nom => changePrenom(user.uid, nom, trips.map(t => t.id)).then(() => avertir('Ton prénom est changé dans tous tes séjours.'), e => { console.warn('Prénom :', e.code); return false })} />}
        <button className="btn" onClick={onSignOut}>Se déconnecter</button>
      </div>
      {OPTIONS.avatars && <div className="info-card q9-mon-visage">
        <Visage v={moi} taille={84} /><div><h3>Ton visage à bord</h3><p>Il te suit partout : le train, les comptes et les valises.</p><button className="btn" onClick={() => setHabille(true)}>Le changer</button></div>
        {habille && <MonVisage voyageur={moi} moi onSave={onVisage} onClose={() => setHabille(false)} />}
      </div>}
      <ConfirmEmail user={user} />
      <div className="info-card">
        <h3>Mes invitations</h3>
        {invitations.length ? <Invitations user={user} invitations={invitations} onAccepted={onAccepted} />
          : <p>Aucune invitation en attente. Pour t'inviter, un ami entre ton e-mail ({user.email}) dans son séjour.</p>}
      </div>
      {OPTIONS.anglais && <div className="info-card">
        <h3>Langue du site</h3>
        <p>Le site, l'IA, les alertes et les e-mails passent dans cette langue. Ce que vous avez écrit dans vos séjours ne change pas.</p>
        <Langue className="btn" />
      </div>}
      {OPTIONS.grand && <div className="info-card">
        <h3>Grands caractères</h3>
        <p>Pour lire sans plisser les yeux, ou en plein soleil. Le réglage reste sur cet appareil.</p>
        <Coche on={grand} onChange={on => { poseGrand(on); setGrand(on) }}>Agrandir tout le texte</Coche>
      </div>}
      {OPTIONS.alertesTel && <><Installer /><AlertesTel uid={user.uid} /></>}
      {mails && <div className="info-card">
        <h3>Rappels par e-mail</h3>
        <Coche on={rappels} onChange={on => { setRappels(on); saveUser(user.uid, { rappels: on }).catch(() => setRappels(!on)) }}>Me prévenir une semaine avant et la veille du départ</Coche>
        {!user.emailVerified && <p>Confirme d'abord ton e-mail pour les recevoir.</p>}
      </div>}
      {OPTIONS.legal && <div className="info-card">
        <h3>Tes données</h3>
        <p>Ce que Wagon 9 garde, qui peut le voir, et comment demander une copie.</p>
        <button className="btn" onClick={onLegal}>Lire la page</button>
      </div>}
      <div className="info-card">
        <h3>Supprimer mon compte</h3>
        <p>Ton compte et tes réglages seront effacés pour toujours.</p>
        {alone.length > 0 && <p>{alone.length > 1 ? 'Ces séjours, où tu es seul, seront supprimés' : 'Ce séjour, où tu es seul, sera supprimé'} : {alone.map(t => t.name).join(', ')}.</p>}
        {shared.length > 0 && <p>{shared.length > 1 ? 'Ces séjours continuent' : 'Ce séjour continue'} pour tes amis : {shared.map(t => t.name).join(', ')}. Ton prénom y reste, sans ton e-mail. Si tu l'organises, un ami devient l'organisateur.</p>}
        {!closing ? <button className="btn btn-danger" onClick={() => setClosing(true)}>Supprimer mon compte</button> : (
          <form onSubmit={remove} className="form-group">
            {usesPassword() && <><label htmlFor="mdp-suppr">Ton mot de passe, pour confirmer</label>
              <input id="mdp-suppr" type="password" required value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" /></>}
            {error && <p role="alert" style={{ color: 'var(--red)' }}>{error}</p>}
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setClosing(false)}>Annuler</button>
              <button className="btn q9-suppr" disabled={busy}>{busy ? 'Suppression…' : 'Tout supprimer'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
