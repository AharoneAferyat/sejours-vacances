import { sansDoublon } from '../utils/doublons'
import { useEffect, useState } from 'react'
import { avantHeure, resasDu } from '../utils/resas'
import MonBillet from './MonBillet'
import { Reference } from './Reservations'
import { rdvDu, texteRdv } from '../utils/rendezvous'
import { aussiDu } from '../utils/aussi'
import { useWeather } from '../hooks/useWeather'

const minutes = h => { const [a, b] = h.split(':').map(Number); return a * 60 + (b || 0) }
const attente = m => (m < 1 ? 'maintenant' : m < 60 ? `dans ${m} min` : `dans ${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`)

function etats(activites, now) {
  const heures = activites.map(a => (a.startTime ? minutes(a.startTime) : null))
  const suivante = activites.findIndex((a, i) => !a.done && !a.skipped && heures[i] !== null && heures[i] >= now)
  return activites.map((a, i) => {
    if (a.skipped) return ['Annulé', 'annule']
    if (a.done) return ['Fait', 'fait']
    if (i === suivante) return [attente(heures[i] - now), 'suivant', heures[i] - now]
    if (heures[i] === null) return ['Quand vous voulez', '']
    if (heures[i] > now) return ['À l\'heure', '']
    const fin = a.endTime ? minutes(a.endTime) : heures[i] + (a.durationMin || 60)
    return fin > now ? ['En cours', 'cours'] : ['Passé', 'fait']
  })
}

// Le jour même : un panneau de gare avec la suite du programme, le temps et le sac à préparer
export default function JourJ({ trip, moi, jour, numero, total, sac, onOpen, onAjouter, onPlanning, onBord }) {
  const [montre, setMontre] = useState(null)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(id) }, [])
  const { weather } = useWeather(trip.lat, trip.lon)
  const m = now.getHours() * 60 + now.getMinutes()
  // Sans heure : à la fin du panneau
  const activites = [...jour.activities].sort((a, b) => (a.startTime || '99').localeCompare(b.startTime || '99'))
  const lignes = etats(activites, m)
  const suivant = lignes.findIndex(l => l[1] === 'suivant'), cours = lignes.findIndex(l => l[1] === 'cours')
  const reste = lignes.some(l => l[1] === '')
  const affaires = sansDoublon([...sac.filter(o => !o.done).map(o => o.text), ...activites.filter(a => !a.done && !a.skipped).flatMap(a => a.gear || [])], sac.filter(o => o.done).map(o => o.text))
  const resas = resasDu(trip, jour.date, moi)
  const pluie = weather?.rainProb >= 50

  return (
    <section className="q9-nuit q9-jourj">
      {montre && <MonBillet r={montre} onClose={() => setMontre(null)} />}
      <div className="q9-in">
        <h2>{suivant >= 0 ? `Prochain départ ${lignes[suivant][0]}` : cours >= 0 ? 'C\'est en cours' : reste ? 'La journée est à vous' : activites.length ? 'Terminus pour aujourd\'hui' : 'Rien de prévu aujourd\'hui'}</h2>
        <p>Jour {numero} sur {total}{weather ? `. Il fait ${weather.temp}°${weather.label ? `, ${weather.label.toLowerCase()}` : ''}, et ${weather.tempMax}° au plus chaud${pluie ? '. Prends de quoi t\'abriter' : ''}` : ''}.</p>
        {rdvDu(trip, jour.date) && <p className="q9-dansac"><b>Rendez-vous</b> {texteRdv(rdvDu(trip, jour.date))}.</p>}
        {aussiDu(trip, jour.date, moi).map(t => <p key={t} className="q9-dansac">{t}.</p>)}
        {resas.length > 0 && <ul className="q9-resas-jour">{resas.map(r => <li key={r.id}><span><b>{[r.heure, r.titre].filter(Boolean).join(' ')}</b>{(r.lieu || r.place || r.note) && <small>{[r.lieu, r.place, avantHeure(r) && `sois là à ${avantHeure(r)}`, r.note].filter(Boolean).join(', ')}</small>}</span>{r.codes?.length ? <button className="q9-btn q9-jaune" onClick={() => setMontre(r)} aria-label={`Montrer le billet ${r.titre}`}>Montrer mon billet</button> : <Reference r={r} />}</li>)}</ul>}
        {activites.length > 0 && (
          <div className="q9-panneau">
            <div className="q9-panneau-tete" aria-hidden="true"><span>Heure</span><span>Destination</span><span>{String(now.getHours()).padStart(2, '0')}:{String(now.getMinutes()).padStart(2, '0')}</span></div>
            <ul>
              {activites.map((a, i) => (
                <li key={a.id} className={lignes[i][1] || undefined} style={{ '--n': i }}>
                  <button onClick={() => onOpen(a, jour)}><time>{a.startTime || '--:--'}</time><b>{a.title}</b><span>{lignes[i][0]}</span></button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {affaires.length > 0 && <p className="q9-dansac"><b>À mettre dans le sac</b> {affaires.slice(0, 8).join(', ')}{affaires.length > 8 ? ` et ${affaires.length - 8} autres` : ''}.</p>}
        <div className="q9-actions">
          <button className="q9-btn q9-jaune" onClick={onPlanning}>Voir le planning</button>
          <button className="q9-btn q9-vide" onClick={onAjouter}>Ajouter un billet, une info</button>
          {onBord && <button className="q9-btn q9-vide" onClick={onBord}>Ouvrir l'écran de bord</button>}
        </div>
      </div>
    </section>
  )
}
