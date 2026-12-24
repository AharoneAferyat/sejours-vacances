import { useState } from 'react'
import { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } from '../firebase'

const TITRES = {
  signup: ['Créer un compte', "C'est gratuit. Tu pourras préparer tes séjours et inviter tes amis."],
  login: ['Se connecter', 'Retrouve tes séjours et tes invitations.'],
  reset: ['Mot de passe oublié', 'Entre ton e-mail pour en choisir un nouveau.'],
}

// Créer un compte ou se connecter, avec un e-mail ou avec Google
export default function AuthForm({ mode: first = 'signup', invite }) {
  const [mode, setMode] = useState(first) // signup | login | reset
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [visible, setVisible] = useState(false)
  const [message, setMessage] = useState(null) // { error } ou { ok }
  const [busy, setBusy] = useState(false)
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const go = m => { setMode(m); setMessage(null) }

  const run = async action => {
    setBusy(true); setMessage(null)
    const { error } = await action()
    setBusy(false)
    if (error) setMessage({ error })
    return !error
  }
  const submit = async e => {
    e.preventDefault()
    if (mode === 'reset') {
      if (await run(() => resetPassword(form.email))) setMessage({ ok: 'Si un compte existe avec cet e-mail, tu vas recevoir un lien pour choisir un nouveau mot de passe. Regarde aussi dans les indésirables.' })
      return
    }
    if (mode === 'signup' && form.password.length < 8) return setMessage({ error: "Choisis un mot de passe d'au moins 8 caractères." })
    run(() => (mode === 'signup' ? signUpWithEmail(form.name, form.email, form.password) : signInWithEmail(form.email, form.password)))
  }

  return (
    <div className="q9-auth">
      <header className="q9-auth-tete">
        {invite && <b>{invite}</b>}
        <h2>{TITRES[mode][0]}</h2>
        <p>{TITRES[mode][1]}</p>
      </header>
      {mode !== 'reset' && <>
        <button type="button" className="q9-btn q9-google" disabled={busy} onClick={() => run(signInWithGoogle)}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z" /><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 31.900 47 24.600z" /><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z" /><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" /></svg>
          {mode === 'signup' ? "S'inscrire avec Google" : 'Se connecter avec Google'}
        </button>
        <p className="q9-ou">ou avec ton e-mail</p>
      </>}
      <form onSubmit={submit}>
        {mode === 'signup' && <label>Prénom<input required value={form.name} onChange={set('name')} autoComplete="given-name" maxLength={40} /></label>}
        <label>E-mail<input required type="email" value={form.email} onChange={set('email')} autoComplete="email" /></label>
        {mode !== 'reset' && (
          <label>Mot de passe
            <span className="q9-mdp">
              <input required type={visible ? 'text' : 'password'} value={form.password} onChange={set('password')} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />
              <button type="button" onClick={() => setVisible(v => !v)}>{visible ? 'Cacher' : 'Voir'}</button>
            </span>
            {mode === 'signup' && <small>8 caractères minimum</small>}
          </label>
        )}
        {message && <p className={message.error ? 'q9-erreur' : 'q9-ok'} role="alert">{message.error || message.ok}</p>}
        <button className="q9-btn q9-jaune" disabled={busy}>{busy ? 'Un instant…' : { signup: 'Créer mon compte', login: 'Se connecter', reset: 'Recevoir le lien' }[mode]}</button>
      </form>
      {mode === 'login' && <button type="button" className="q9-lien" onClick={() => go('reset')}>Mot de passe oublié ?</button>}
      {mode === 'reset' && <button type="button" className="q9-lien" onClick={() => go('login')}>Retour à la connexion</button>}
      {mode !== 'reset' && (
        <p className="q9-bascule">
          {mode === 'signup' ? 'Tu as déjà un compte ?' : 'Première fois sur Wagon 9 ?'}
          <button type="button" className="q9-btn" onClick={() => go(mode === 'signup' ? 'login' : 'signup')}>{mode === 'signup' ? 'Se connecter' : 'Créer un compte'}</button>
        </p>
      )}
    </div>
  )
}
