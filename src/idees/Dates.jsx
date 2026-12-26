import { useState } from 'react'
import Fenetre from '../components/Fenetre'
import { ChampDate, Choix } from '../components/Champs'
import { getDaysBetween, getTodayStr } from '../utils'
import { annulable, avertir, demander } from '../utils/dire'
import { aRepondu, MAX_JOURS, meilleures, poseDates } from '../utils/dispos'
import { presenceText, tripDates } from '../utils/presence'
import { enListe } from '../utils/repas'
import { cap, ecart, jourCourt, jourMois } from '../utils/texte'

const SEMAINE = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'], ENTIER = ['lundis', 'mardis', 'mercredis', 'jeudis', 'vendredis', 'samedis', 'dimanches']
const rang = d => (new Date(d + 'T12:00:00').getDay() + 6) % 7

// Ouvre la recherche de dates : entre quand et quand, et pour combien de jours
export function ChercheDates({ trip, moi, onChange, onClose }) {
  const dates = tripDates(trip), auj = getTodayStr(), etapes = trip.destinations?.length > 0
  const [du, setDu] = useState(''), [au, setAu] = useState(''), [jours, setJours] = useState(dates.length || 3)
  const valide = e => {
    e.preventDefault()
    if (!du || !au) return avertir('Choisis la période où chercher')
    if (du < auj) return avertir('La période commence dans le passé')
    if (ecart(du, au) + 1 < jours) return avertir(`Il faut au moins ${jours} jours entre les deux dates`)
    if (ecart(du, au) + 1 > MAX_JOURS) return avertir('Choisis une période de quatre mois au plus')
    onChange(() => ({ dispos: { du, au, jours: +jours, de: moi, oui: {} } }))
    onClose()
  }
  return (
    <Fenetre titre="Trouver une date ensemble" onClose={onClose} fermer="Annuler">
      <form onSubmit={valide}>
        <p style={{ marginBottom: '1rem' }}>Chacun coche les jours où il est libre, et Wagon 9 trouve la meilleure période.{dates.length > 0 && ' Les dates actuelles ne bougent pas tant que tu n\'as pas choisi.'}</p>
        <div className="form-row">
          <div className="form-group"><label htmlFor="cd-du">Pas avant le</label><ChampDate id="cd-du" etiquette="Pas avant le" value={du} du={du} au={au} ouvre={auj} onChange={e => setDu(e.target.value)} /></div>
          <div className="form-group"><label htmlFor="cd-au">Pas après le</label><ChampDate id="cd-au" etiquette="Pas après le" value={au} du={du} au={au} ouvre={du || auj} onChange={e => setAu(e.target.value)} /></div>
        </div>
        {!etapes && <div className="form-group"><label htmlFor="cd-jours">Combien de jours sur place ?</label><Choix id="cd-jours" etiquette="Nombre de jours" value={jours} onChange={e => setJours(+e.target.value)}>{[...new Set([...Array.from({ length: 21 }, (_, i) => i + 1), dates.length || 3])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n === 1 ? 'Une journée' : `${n} jours`}</option>)}</Choix></div>}
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Lancer la recherche</button>
      </form>
    </Fenetre>
  )
}

export default function Dates({ trip, moi, chef, onChange }) {
  const d = trip.dispos, gens = trip.voyageurs || [], auj = getTodayStr()
  const [qui, setQui] = useState(moi)
  const la = gens.find(v => v.id === qui) || gens[0], jours = getDaysBetween(d.du, d.au), mes = new Set(d.oui?.[la?.id] || [])
  // Sans compte, personne ne peut répondre à sa place : le groupe le fait
  const pour = gens.filter(v => v.id === moi || !v.uid), manquent = gens.filter(v => !aRepondu(d, v.id)), repondu = gens.length - manquent.length
  const pose = l => onChange(t => ({ dispos: { ...t.dispos, oui: { ...t.dispos?.oui, [la.id]: jours.filter(x => l.has(x)) } } }))
  const bascule = l => { const n = new Set(mes), tous = l.every(x => n.has(x)); l.forEach(x => (tous ? n.delete(x) : n.add(x))); pose(n) }
  const libres = x => gens.filter(v => d.oui?.[v.id]?.includes(x)).length
  const top = meilleures(d, gens, auj), nom = v => (v.id === moi ? 'toi' : v.name)
  const mois = [...new Set(jours.map(x => x.slice(0, 7)))]
  const choisit = async p => {
    const billets = (trip.resas || []).some(r => r.date), bouge = tripDates(trip).length > 0
    if (!await demander(`Partir du ${jourMois(p.debut)} au ${jourMois(p.fin)} ? ${bouge ? 'Le programme et les repas suivent.' : 'Les journées du séjour sont créées.'}${p.partiels.length ? ` ${enListe(p.partiels.map(x => cap(nom(x.v))))} ${p.partiels.length > 1 ? 'seront notés présents' : 'sera là'} seulement les jours cochés.` : ''}${billets ? ' Tes billets déjà notés gardent leur date : vérifie-les.' : ''}`)) return
    annulable('Dates choisies', () => onChange(t => poseDates(t, p, d.jours)))
  }
  return (
    <section className="q9-bleu" id="dates"><div className="q9-in">
      <div className="q9-duo q9-haut">
        <div>
          <h2>On part quand ?</h2>
          <p>Touche les jours où tu es libre, entre le {jourMois(d.du)} et le {jourMois(d.au)}. On cherche {d.jours > 1 ? `${d.jours} jours de suite` : 'une journée'}.</p>
          <p aria-live="polite">{repondu === 0 ? 'Personne n\'a encore répondu.' : manquent.length ? `${repondu} réponse${repondu > 1 ? 's' : ''} sur ${gens.length}. On attend ${enListe(manquent.map(nom))}.` : 'Tout le monde a répondu.'}</p>
          {top.length > 0 && <ol className="q9-periodes">{top.map((p, i) => (
            <li key={p.debut} className={i ? undefined : 'tete'}>
              <span><b>{p.debut === p.fin ? cap(jourCourt(p.debut)) : `${cap(jourCourt(p.debut))} au ${jourCourt(p.fin)}`}</b>
                <small>{p.complets.length === gens.length ? 'Tout le monde est libre' : `${p.complets.length} sur ${gens.length} libre${p.complets.length > 1 ? 's' : ''} du début à la fin`}</small>
                {p.partiels.map(x => <small key={x.v.id}>{cap(nom(x.v))} : {presenceText(x.dates)}</small>)}{p.absents.length > 0 && <small>Sans {enListe(p.absents.map(nom))}</small>}</span>
              {chef && <button className={`q9-btn${i ? '' : ' q9-jaune'}`} onClick={() => choisit(p)} aria-label={`Choisir du ${jourMois(p.debut)} au ${jourMois(p.fin)}`}>Choisir</button>}
            </li>
          ))}</ol>}
          {repondu > 0 && !top.length && <p>Aucune date en commun pour l'instant.</p>}
          {!chef && top.length > 0 && <p><small>L'organisateur choisit à la fin.</small></p>}
          {chef && <button className="q9-lien" onClick={() => annulable('Recherche de dates arrêtée', () => onChange(() => ({ dispos: null })))}>Arrêter la recherche</button>}
        </div>
        <div className="q9-carte q9-dispos">
          {pour.length > 1 && <div className="q9-onglets petit" role="group" aria-label="Je réponds pour">{pour.map(v => <button key={v.id} aria-pressed={v.id === la.id} onClick={() => setQui(v.id)}>{v.id === moi ? 'Moi' : `Pour ${v.name}`}</button>)}</div>}
          <div className="q9-actions"><button className="q9-lien" onClick={() => pose(new Set(jours))}>Tout cocher</button><button className="q9-lien" onClick={() => pose(new Set())}>{mes.size ? 'Tout décocher' : aRepondu(d, la.id) ? 'Aucun jour possible' : `${la.id === moi ? 'Je ne peux' : 'Ne peut'} aucun jour`}</button></div>
          <div className="q9-dispos-mois">{mois.map(m => {
            const l = jours.filter(x => x.startsWith(m))
            return (
              <div key={m}><h3>{cap(new Date(m + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</h3>
                <div className="q9-dispos-jours">
                  {SEMAINE.map((s, i) => { const x = l.filter(j => rang(j) === i); return <button key={s} className="sem" disabled={!x.length} aria-label={`Tous les ${ENTIER[i]} du mois`} onClick={() => bascule(x)}>{s}</button> })}
                  {Array.from({ length: rang(l[0]) }, (_, i) => <i key={i} />)}
                  {l.map(x => { const n = libres(x); return <button key={x} disabled={x < auj} aria-pressed={mes.has(x)} aria-label={`${jourCourt(x)}, ${n} personne${n > 1 ? 's' : ''} libre${n > 1 ? 's' : ''}`} className={n === gens.length ? 'tous' : undefined} onClick={() => bascule([x])}><b>{+x.slice(8)}</b>{n > 0 && <small>{n}</small>}</button> })}
                </div></div>
            )
          })}</div>
          <p className="q9-note">Le petit chiffre dit combien de personnes sont libres. Touche « sam » pour cocher tous les samedis du mois.</p>
        </div>
      </div>
    </div></section>
  )
}
