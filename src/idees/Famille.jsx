import Langue from './Langue'
import { useEffect, useState } from 'react'
import Logo from '../components/Logo'
import { Paysage, Train } from '../components/Paysage'
import { Ciel } from '../components/WeatherStrip'
import { useWeather } from '../hooks/useWeather'
import { getTodayStr } from '../utils'
import { couleurs } from '../utils/ciel'
import { decorDe } from '../utils/decor'
import { enListe } from '../utils/repas'
import { cap, ecart, jourMois, jourSemaine } from '../utils/texte'

const jour = d => `${jourSemaine(d)} ${jourMois(d)}`

// Ce que la page dit, avant, pendant et après
export function dit(p, today) {
  if (!p.du) return ['Pas encore de date', 'Reviens voir cette page : elle se met à jour toute seule.']
  const n = ecart(today, p.du), r = ecart(today, p.au), ici = p.etapes.filter(e => e.du <= today && e.au >= today).at(-1)
  if (n > 0) return [n === 1 ? 'Départ demain' : `Départ dans ${n} jours`, `Du ${jour(p.du)} au ${jour(p.au)}.`]
  if (r < 0) return ['Bien rentrés', `Le séjour s'est terminé ${jour(p.au)}.`]
  return [ici?.lieu ? `En ce moment : ${ici.lieu}` : 'En route', r === 0 ? 'Retour aujourd\'hui.' : r === 1 ? 'Retour demain.' : `Retour ${jour(p.au)}, dans ${r} jours.`]
}

const ERREURS = {
  INCONNU: ['Ce lien ne marche plus', 'Il a été coupé, ou il manque un morceau. Demande un nouveau lien à la personne qui te l\'a envoyé.'],
  FINI: ['Le séjour est terminé', 'Cette page s\'éteint une semaine après le retour.'],
  PANNE: ['La page ne répond pas', 'Vérifie ta connexion, puis réessaie.'],
}

export default function Famille({ lien }) {
  const [p, setP] = useState(null), [essai, setEssai] = useState(0)
  useEffect(() => {
    let la = true
    const lit = async () => {
      try {
        const r = await fetch(`/.netlify/functions/famille?lien=${encodeURIComponent(lien)}`), d = await r.json()
        if (la) setP(r.ok ? (d.fini ? { erreur: 'FINI' } : d) : { erreur: r.status === 404 ? 'INCONNU' : 'PANNE' })
      } catch { if (la) setP(x => (x && !x.erreur ? x : { erreur: 'PANNE' })) }
    }
    lit()
    // La page reste souvent ouverte : elle se relit quand on y revient
    const revient = () => document.visibilityState === 'visible' && lit()
    document.addEventListener('visibilitychange', revient)
    return () => { la = false; document.removeEventListener('visibilitychange', revient) }
  }, [lien, essai])
  useEffect(() => {
    const m = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' })
    document.head.append(m)
    return () => m.remove()
  }, [])
  const ok = p && !p.erreur, today = getTodayStr(), { weather } = useWeather(ok ? p.lat : null, ok ? p.lon : null)
  const c = couleurs(), ici = ok && p.etapes.find(e => e.du <= today && e.au >= today), [titre, phrase] = ok ? dit(p, today) : ERREURS[p?.erreur] || ['Un instant', 'La page arrive.']
  return (
    <div className="q9 q9-famille">
      <header className="q9-hero" style={{ background: c.sky }}>
        <Paysage c={c} decor={decorDe({ destination: (ici || p?.etapes?.[0])?.lieu || '' })}><Train c={c} /></Paysage>
        <div className="q9-in">
          <div className="q9-top"><Logo size={36} /></div>
          {ok && <p className="q9-lead">{p.nom}</p>}
          <h1 aria-live="polite">{titre}</h1>
          <p className="q9-lead">{phrase}</p>
          {p?.erreur === 'PANNE' && <button className="q9-btn" onClick={() => { setP(null); setEssai(n => n + 1) }}>Réessayer</button>}
        </div>
      </header>
      {ok && <section><div className="q9-in q9-duo q9-haut">
        <div>
          <h2>Où et quand</h2>
          <ul className="q9-famille-etapes">{p.etapes.map((e, i) => (
            <li key={i} className={e === ici ? 'la' : undefined}><b>{e.lieu || 'Le séjour'}</b><span>{e.du === e.au ? cap(jour(e.du)) : `Du ${jour(e.du)} au ${jour(e.au)}`}</span>
              {e.logement && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.logement)}`} target="_blank" rel="noreferrer">{e.logement}</a>}
              {e.tel && <a href={`tel:${e.tel.replace(/[^\d+]/g, '')}`}>{e.tel}</a>}</li>
          ))}</ul>
        </div>
        <div>
          {p.gens.length > 0 && <><h2>À bord</h2><p>{enListe(p.gens)}.</p></>}
          {weather && p.du && today <= p.au && p.etapes.length === 1 && <p className="q9-famille-ciel"><Ciel code={weather.wc ?? 3} nuit={weather.nuit} size={52} /><span><b>{weather.temp}° là-bas</b>{weather.label}</span></p>}
        </div>
      </div></section>}
      <footer className="q9-in"><p>Cette page se met à jour toute seule. Elle ne montre ni le budget, ni les réservations. <a href="/">Découvrir Wagon 9</a></p><Langue /></footer>
    </div>
  )
}
