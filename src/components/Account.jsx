import { useEffect, useState } from 'react'
import { Coche } from './Champs'
import { OPTIONS } from '../options'
import { AlertesTel, Installer } from '../idees/SurTelephone'
import { eteint } from '../utils/alertesTel'
import { estGrand, poseGrand } from '../utils/grand'
import Prenom from '../idees/Prenom'
import { MonVisage, Visage } from '../idees/Avatar'
import Langue from '../idees/Langue'
import { avertir } from '../utils/dire'
import { changePrenom, deleteAccount, loadUser, mailsPrets, saveUser, usesPassword } from '../firebase'
import Invitations, { ConfirmEmail } from './Invitations'

export default function Account({ user, invitations, trips, onAccepted, visage, onVisage, onSignOut, onLegal }) {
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
    <div className="q9-compte">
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
