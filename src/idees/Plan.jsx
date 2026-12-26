import { EN } from '../langue'
import { useEffect, useMemo, useState } from 'react'
import { cap, jourMois, jourSemaine } from '../utils/texte'
import { getTodayStr } from '../utils'
import { dessine, lignesDe, pagesDe, placeTrain, prochainArret } from '../utils/plan'
import { avecVille, depuisLogement, itineraire, surLaCarte } from '../utils/lieux'
import { exemple } from '../utils/exemple'
import { useFuseau } from './SurPlace'
import Icon from '../components/Icon'
import './cartes.css'

export const heureDite = h => { const m = /^(\d{1,2}):(\d{2})/.exec(h || ''); return EN ? h || '' : m ? `${+m[1]} h${m[2] === '00' ? '' : ` ${m[2]}`}` : '' }
const abrege = d => cap(jourSemaine(d).slice(0, 3)) + '.'
// « Chalet des Pins, 12 rue du Lac » : le nom suffit sur le plan. Une adresse seule devient « Le logement ».
const nomLogement = a => { const n = (a || '').split(/[,;\n(]| - | – /)[0].trim(); return !n || /^\d/.test(n) ? 'Le logement' : n }

export function useLargeur() {
  // L'élément peut apparaître plus tard, ou disparaître : on suit celui qui est là
  const [el, ref] = useState(null), [[L, H], setTaille] = useState([0, 0])
  useEffect(() => {
    if (!el) return
    const o = new ResizeObserver(([e]) => setTaille([Math.round(e.contentRect.width), Math.round(e.contentRect.height)]))
    o.observe(el)
    return () => o.disconnect()
  }, [el])
  return [ref, L, H]
}

export const PetitTrain = ({ x, y, dos, k = 1 }) => (
  <g className="q9-plan-train" style={{ transform: `translate(${x}px, ${y}px) scale(${dos ? -k : k}, ${k})` }}>
    <g transform="translate(-26 -14)"><path d="M2 20V5Q2 2 5 2H34C43 2 48 10 50 20Z" fill="#ffc552" stroke="#0b1137" strokeWidth="2" /><path d="M7 7H14V12H7ZM18 7H25V12H18ZM29 7H35C38 7 41 9 42 12H29Z" fill="#0b1137" /></g>
  </g>
)
export const Maison = ({ x, y, r = 24 }) => <g><circle cx={x} cy={y} r={r} fill="#fff" /><path d={`M${x - 11} ${y + 1}L${x} ${y - 10}L${x + 11} ${y + 1}V${y + 11}H${x - 11}Z`} fill="#1d1838" /></g>

function Carte({ trip, monDebut, lieu, choisi, prochain, onDetail }) {
  const { ligne, arret } = choisi, [pied, setPied] = useState('')
  const ou = arret.lieu?.trim()
  useEffect(() => {
    let la = true
    setPied('')
    if (ou && !exemple.actif) depuisLogement(ou, trip.accommodation, lieu).then(t => la && setPied(t))
    return () => { la = false }
  }, [ou, trip.accommodation, lieu])
  const quand = `${jourSemaine(ligne.date)}${arret.startTime ? ` ${heureDite(arret.startTime)}` : ''}`
  return (
    <div className="q9-plan-fiche" aria-live="polite">
      <small>{prochain ? `Prochain arrêt, ${quand}` : arret.done ? `${cap(quand)}, déjà fait` : cap(quand)}</small>
      <h3>{arret.title}</h3>
      {(ou || arret.subtitle) && <p>{ou || arret.subtitle}</p>}
      {(pied || (exemple.actif && arret.pied)) && <p>{pied || arret.pied}</p>}
      <div>
        {ou ? <a className="q9-btn q9-jaune" href={itineraire(avecVille(ou, arret.type === 'voyage' ? '' : lieu))} target="_blank" rel="noreferrer">Y aller</a>
          : arret.type !== 'voyage' && <a className="q9-btn q9-jaune" href={surLaCarte(avecVille(arret.title, lieu))} target="_blank" rel="noreferrer">Chercher sur la carte</a>}
        <button className="q9-btn" onClick={() => onDetail(arret, ligne)}>Voir le détail</button>
      </div>
    </div>
  )
}

// `monDebut` : mon premier jour, où le trajet arrive au logement
export default function Plan({ trip, monDebut, lieu, onDetail, onJour }) {
  const [ref, L] = useLargeur()
  const lignes = useMemo(() => lignesDe(trip.days), [trip.days])
  const zone = useFuseau(trip.lat, trip.lon, '')
  const [, tic] = useState(0)
  useEffect(() => { const id = setInterval(() => tic(n => n + 1), 60000); return () => clearInterval(id) }, [])
  const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: zone || undefined })
  const suivant = prochainArret(lignes, getTodayStr(), heure)

  const large = L >= 620, date0 = trip.days?.some(d => d.date === monDebut) ? monDebut : trip.days?.[0]?.date
  const pages = useMemo(() => pagesDe(lignes, date0, large), [lignes, date0, large])
  const pageDe = id => Math.max(0, pages.findIndex(p => p.some(b => b.ligne.id === id)))
  const [page, setPage] = useState(null) // null : celle du prochain arrêt
  const n = Math.min(page ?? pageDe(suivant?.ligne.id), pages.length - 1)
  const [jour, setJour] = useState('')
  const [touche, setTouche] = useState(null) // { jour, id }

  const plan = useMemo(() => (L && pages[n] ? dessine(pages[n], L) : null), [pages, n, L])
  if (!lignes.length) return null

  const jours = [...new Set((pages[n] || []).map(b => b.ligne))]
  const trouveArret = t => { const ligne = t && jours.find(l => l.id === t.jour), arret = ligne?.arrets.find(a => a.id === t.id); return arret && { ligne, arret } }
  const premier = l => { const libre = l.arrets.find(a => !a.done) || l.arrets[0]; return { ligne: l, arret: suivant?.ligne === l ? suivant.arret : libre } }
  const actif = jours.some(l => l.id === jour) ? jour : ''
  const choisi = trouveArret(touche) || (actif ? premier(jours.find(l => l.id === actif)) : jours.includes(suivant?.ligne) ? suivant : premier(jours[0]))
  const train = plan && suivant && placeTrain(plan, suivant.arret.id)
  const va = p => { setPage(p); setJour(''); setTouche(null) }
  const nomJour = l => (lignes.length > 6 ? `${abrege(l.date)} ${+l.date.slice(8)}` : cap(jourSemaine(l.date)))

  return (
    <section className="q9-plan" id="plan">
      <svg className="q9-plan-monts" aria-hidden="true" viewBox="0 0 1280 300" preserveAspectRatio="xMidYMax slice"><path d="M0 210L170 90L260 150L430 20L560 150L700 70L860 190L1010 60L1140 160L1280 100V300H0Z" fill="#182257" /><path d="M0 260C200 190 340 250 520 220S900 200 1280 250V300H0Z" fill="#26387a" /></svg>
      <div className="q9-in">
        <div className="q9-plan-texte">
          <h2>Le plan du séjour</h2>
          <p>Chaque jour est une ligne. Le logement est la correspondance.</p>
          {pages.length > 1 && (
            <div className="q9-plan-pages">
              <button aria-label="Les jours d'avant" disabled={!n} onClick={() => va(n - 1)}><Icon name="gauche" size={20} /></button>
              <span>{jours.length > 1 ? `${jours[0].date.slice(0, 7) === jours.at(-1).date.slice(0, 7) ? +jours[0].date.slice(8) : jourMois(jours[0].date)} au ${jourMois(jours.at(-1).date)}` : jourMois(jours[0].date)}</span>
              <button aria-label="Les jours d'après" disabled={n === pages.length - 1} onClick={() => va(n + 1)}><Icon name="droite" size={20} /></button>
            </div>
          )}
          {jours.length > 1 && (
            <div className="q9-plan-puces" role="group" aria-label="Voir un seul jour">
              <button aria-pressed={!actif} onClick={() => { setJour(''); setTouche(null) }}>Tout</button>
              {jours.map(l => <button key={l.id} aria-pressed={actif === l.id} onClick={() => { setJour(l.id); setTouche(null) }}><i style={{ background: l.couleur }} />{nomJour(l)}</button>)}
            </div>
          )}
        </div>
        <div className="q9-plan-carte" ref={ref} style={{ height: plan?.H || 440 }}>
          {plan && <>
            <svg width={plan.L} height={plan.H} viewBox={`0 0 ${plan.L} ${plan.H}`} aria-hidden="true">
              {plan.branches.map((b, i) => <path key={i} className={actif && b.ligne.id !== actif ? 'pale' : undefined} d={b.d} fill="none" stroke={b.ligne.couleur} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />)}
              {plan.branches.flatMap((b, i) => b.arrets.map((a, k) => <circle key={`${i}-${k}`} className={actif && b.ligne.id !== actif ? 'pale' : undefined} cx={a.x} cy={a.y} r={choisi.arret === a.arret ? 13 : 10} fill={a.arret?.done || choisi.arret === a.arret ? b.ligne.couleur : '#0b1137'} stroke={choisi.arret === a.arret ? '#fff' : b.ligne.couleur} strokeWidth="5" />))}
              <Maison {...plan.hub} />
              {train && !(actif && suivant.ligne.id !== actif) && <PetitTrain {...train} k={plan.large ? 1.25 : 1} />}
            </svg>
            <b className={`q9-plan-hub ${plan.nomHub.cote}`} style={{ left: plan.nomHub.x, top: plan.nomHub.y, maxWidth: plan.nomHub.w }}>{nomLogement(trip.accommodation)}</b>
            {plan.branches.flatMap((b, i) => b.arrets.map((a, k) => (
              <button key={`${i}-${k}`} className={`q9-plan-arret ${a.cote}${actif && b.ligne.id !== actif ? ' pale' : ''}`} style={{ left: a.x, top: a.y, '--w': `${a.w}px` }} aria-pressed={a.arret ? choisi.arret === a.arret : undefined}
                onClick={() => (a.arret ? setTouche({ jour: b.ligne.id, id: a.arret.id }) : onJour(b.ligne.id))}>
                <span>{a.arret ? a.arret.title : `Et ${a.reste} autres`}</span>
                <small>{a.arret ? [abrege(b.ligne.date), heureDite(a.arret.startTime)].filter(Boolean).join(' ') : 'Voir le jour'}</small>
              </button>
            )))}
          </>}
        </div>
        <Carte trip={trip} lieu={lieu} choisi={choisi} prochain={choisi.arret === suivant?.arret} onDetail={onDetail} />
      </div>
    </section>
  )
}
