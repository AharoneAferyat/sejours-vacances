import { useState, useEffect } from 'react'
import { Icon } from './Elements'
import { OPTIONS } from '../options'
import { getTodayStr, jourMois, pluriel, euros, sansAccents } from '../utils/base'
import { demander, avertir } from '../utils/dire'
import { daysOf } from '../utils/sejour'
import { getAllUsersWithTrips, deleteTripCloud, adminDeleteUser } from '../firebase'

// ─── Chiffres ──────────────────────────────────────────────────────────

const MOIS = 30 * 86400000

// L'activité du site en un coup d'œil, pour l'admin
export function Chiffres({ users, trips }) {
  const auj = getTodayStr(), t0 = Date.now()
  const enCours = trips.filter(t => t.startDate <= auj && t.endDate >= auj).length, aVenir = trips.filter(t => t.startDate > auj).length
  const l = [
    [users.filter(u => u.lastLoginAt > t0 - MOIS).length, 'venus ces 30 jours'], [users.filter(u => u.joinedAt > t0 - MOIS).length, 'nouveaux ces 30 jours'],
    [enCours, enCours > 1 ? 'séjours en cours' : 'séjour en cours'], [aVenir, `séjour${aVenir > 1 ? 's' : ''} à venir`],
  ]
  return <dl className="q9-chiffres">{l.map(([n, t]) => <div key={t}><dd>{n}</dd><dt>{t}</dt></div>)}</dl>
}

// ─── AdminPanel ────────────────────────────────────────────────────────

const PROVIDERS = { google: 'Google', email: 'e-mail et mot de passe' }
const le = ts => new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

// Qui est cette personne ? Son compte d'abord, sinon ce que disent ses anciens séjours
export function identite(u) {
  const ancien = u.oldTrips.map(t => t.voyageurs?.[0]).find(v => v?.name || v?.email), email = u.email || ancien?.email
  const surnom = !/^(Moi|Me)$/.test(ancien?.name || 'Moi') && ancien.name, nom = u.name || surnom || email || 'Compte sans nom'
  // Avant la connexion Google, chaque appareil recevait un identifiant user_… : personne ne peut plus s'y connecter
  return { nom, email: email !== nom ? email : null, essai: u.uid.startsWith('user_'), jamaisRevenu: !u.provider }
}

function Photo({ u, nom }) {
  const [casse, setCasse] = useState(false)
  return u.photo && !casse ? <img className="q9-avatar" src={u.photo} alt="" referrerPolicy="no-referrer" onError={() => setCasse(true)} /> : <span className="q9-avatar" aria-hidden="true">{nom[0].toUpperCase()}</span>
}

const dates = t => (t.startDate ? `du ${jourMois(t.startDate)} au ${jourMois(t.endDate)} ${t.endDate.slice(0, 4)}` : 'sans date')
export const etat = t => (t.closed ? 'clos' : !t.endDate ? '' : t.endDate < getTodayStr() ? 'terminé' : t.startDate <= getTodayStr() ? 'en cours' : 'à venir')

function Sejour({ t, role, onOuvrir, onSupprimer }) {
  const jours = daysOf(t), n = jours.reduce((x, d) => x + (d.activities?.length || 0), 0), commun = (t.expenses || []).filter(e => !e.settled).reduce((x, e) => x + (parseFloat(e.amount) || 0), 0), gens = t.voyageurs?.length || 0
  return (
    <li>
      <div><b>{t.name}</b>
        <small>{[role, dates(t), etat(t)].filter(Boolean).join(', ')}</small>
        <small>{[`${gens} voyageur${pluriel(gens)}`, `${jours.length} jour${pluriel(jours.length)}`, `${n} activité${pluriel(n)}`, commun > 0 && `${euros(commun)} en commun`].filter(Boolean).join(', ')}</small></div>
      <span className="q9-outils">
        {onOuvrir && <button className="q9-lien" onClick={onOuvrir} aria-label={`Ouvrir ${t.name}`}>Ouvrir</button>}
        <button className="q9-lien" onClick={onSupprimer} aria-label={`Supprimer ${t.name}`}>Supprimer</button>
      </span>
    </li>
  )
}

export function AdminPanel({ uid, onOuvrir }) {
  const [vue, setVue] = useState('comptes')
  const [tout, setTout] = useState(null) // { users, trips } | 'erreur'
  const [cherche, setCherche] = useState('')
  const [ouverts, setOuverts] = useState({})

  const charge = () => getAllUsersWithTrips().then(setTout, e => { console.warn('Administration :', e.code); setTout('erreur') })
  useEffect(() => { charge() }, [])

  if (!tout) return <p role="status">Je charge les comptes…</p>
  if (tout === 'erreur') return <p className="q9-alerte" role="alert">Les comptes n'ont pas pu être chargés. Vérifie ta connexion et les règles Firebase. <button className="q9-lien" onClick={() => { setTout(null); charge() }}>Réessayer</button></p>

  const { users, trips } = tout, mot = sansAccents(cherche.trim()), chef = t => users.find(u => u.uid === t.ownerUid)
  const agit = async (question, action) => {
    if (!await demander(question)) return
    try { await action() } catch (e) { console.warn('Administration :', e.code); avertir("Ça n'a pas marché. Réessaie dans un instant.") }
    charge()
  }
  const effaceSejour = t => agit(`Supprimer « ${t.name} » pour ${t.voyageurs?.length > 1 ? `ses ${t.voyageurs.length} voyageurs` : 'son voyageur'} ? On ne peut pas revenir en arrière.`, () => deleteTripCloud(t.id, t.ownerUid))
  const effaceCompte = u => agit(`Supprimer le compte de ${identite(u).nom} ? Ses séjours en solo partent avec. Les séjours partagés continuent pour les autres. Pour bloquer aussi sa connexion, supprime son e-mail dans Firebase, Authentication.`, () => adminDeleteUser(u.uid))

  const gens = users.filter(u => !mot || [identite(u).nom, identite(u).email, ...u.trips.map(t => t.name)].some(x => sansAccents(x).includes(mot)))
  const sejours = trips.filter(t => !mot || [t.name, t.destination, ...(t.voyageurs || []).flatMap(v => [v.name, v.email])].some(x => sansAccents(x).includes(mot))).sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))

  return (
    <div className="q9-admin">
      {OPTIONS.chiffres && <Chiffres users={users} trips={trips} />}
      <div className="q9-admin-tete">
        <div className="q9-onglets" role="group" aria-label="Voir">
          <button aria-pressed={vue === 'comptes'} onClick={() => setVue('comptes')}>{users.length} compte{pluriel(users.length)}</button>
          <button aria-pressed={vue === 'sejours'} onClick={() => setVue('sejours')}>{trips.length} séjour{pluriel(trips.length)}</button>
        </div>
        <input name="q9-rechercher" className="q9-champ" type="search" aria-label="Rechercher" placeholder="Prénom, e-mail, séjour" value={cherche} onChange={e => setCherche(e.target.value)} />
      </div>

      {vue === 'comptes' ? (
        <ul className="q9-admin-liste">
          {gens.map(u => {
            const { nom, email, essai, jamaisRevenu } = identite(u), siens = u.trips.filter(t => t.ownerUid === u.uid).length, invite = u.trips.length - siens
            return (
              <li key={u.uid} className="q9-carte">
                <button className="q9-admin-compte" aria-expanded={!!ouverts[u.uid]} onClick={() => setOuverts(o => ({ ...o, [u.uid]: !o[u.uid] }))}>
                  <Photo u={u} nom={nom} />
                  <span><b>{nom}{u.uid === uid && ' (toi)'}</b>{email && <small>{email}</small>}
                    <small>{[siens > 0 && `organise ${siens} séjour${pluriel(siens)}`, invite > 0 && `invité dans ${invite}`, !u.trips.length && (u.oldTrips.length ? `${u.oldTrips.length} ancien${pluriel(u.oldTrips.length)} séjour${pluriel(u.oldTrips.length)}` : 'aucun séjour'), u.lastLoginAt && `vu le ${le(u.lastLoginAt)}`].filter(Boolean).join(', ')}</small></span>
                  <Icon name={ouverts[u.uid] ? 'moins' : 'bas'} size={22} />
                </button>
                {ouverts[u.uid] && <>
                  {jamaisRevenu && <p>{essai ? "Ancien essai sans compte, d'avant la connexion Google." : "Pas revenu depuis la nouvelle version : son nom et son e-mail s'afficheront à sa prochaine connexion."}{u.oldTrips.length > 0 && ` Anciens séjours : ${u.oldTrips.map(t => t.name || t.destination || 'sans nom').join(', ')}.`}</p>}
                  <ul className="q9-admin-sejours">{u.trips.map(t => <Sejour key={t.id} t={t} role={t.ownerUid === u.uid ? 'organise' : `invité par ${chef(t) ? identite(chef(t)).nom : 'un compte supprimé'}`} onOuvrir={() => onOuvrir(u, t.id)} onSupprimer={() => effaceSejour(t)} />)}</ul>
                  <p className="q9-admin-pied"><small>{[PROVIDERS[u.provider] && `Connexion par ${PROVIDERS[u.provider]}`, u.joinedAt && `inscrit le ${le(u.joinedAt)}`, `identifiant ${u.uid}`].filter(Boolean).join(', ')}</small>
                    {u.uid !== uid && <button className="q9-lien" onClick={() => effaceCompte(u)}>Supprimer ce compte</button>}</p>
                </>}
              </li>
            )
          })}
          {!gens.length && <li className="q9-vide-liste">Personne ne correspond.</li>}
        </ul>
      ) : (
        <ul className="q9-admin-sejours q9-carte">
          {sejours.map(t => { const u = chef(t) || users.find(x => t.memberUids?.includes(x.uid)); return <Sejour key={t.id} t={t} role={chef(t) ? `par ${identite(chef(t)).nom}` : 'organisateur introuvable'} onOuvrir={u && (() => onOuvrir(u, t.id))} onSupprimer={() => effaceSejour(t)} /> })}
          {!sejours.length && <li className="q9-vide-liste">Aucun séjour ne correspond.</li>}
        </ul>
      )}
    </div>
  )
}
