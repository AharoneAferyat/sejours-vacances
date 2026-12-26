import { useEffect, useMemo, useState } from 'react'
import { getTodayStr } from '../utils'
import { LIGNES } from '../utils/plan'
import { trouve } from '../utils/lieux'
import { cadre, dessinePays, garesDe, lieuxDuSejour, lisPays, paysDe, poseNoms, rail } from '../utils/reseau'
import { cap, ecart, jourMois } from '../utils/texte'
import { exemple } from '../utils/exemple'
import { loadUser, saveUser } from '../firebase'
import { Maison, useLargeur } from './Plan'
import './cartes.css'

let atlas
const chargePays = () => (atlas ||= import('../data/pays.json').then(m => lisPays(m.default), e => { atlas = null; throw e }))
const placee = l => typeof l.lat === 'number' && typeof l.lon === 'number'
const liste = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0])

// Les séjours d'avant n'ont pas toujours leur place sur la carte : on la cherche une fois, à partir du nom de la ville
function useLieux(trips) {
  const [vus, setVus] = useState({}), [cherche, setCherche] = useState(true)
  useEffect(() => {
    let la = true
    const noms = [...new Set(trips.flatMap(lieuxDuSejour).filter(l => !placee(l) && l.nom).map(l => l.nom))]
    if (exemple.actif || !noms.length) { setCherche(false); return }
    ;(async () => { for (const n of noms) { const p = await trouve(n); if (!la) return; if (p) setVus(v => ({ ...v, [n]: p })) } setCherche(false) })()
    return () => { la = false }
  }, [trips])
  return [t => lieuxDuSejour(t).map(l => (placee(l) ? l : vus[l.nom] ? { ...l, ...vus[l.nom], nom: l.nom } : l)).filter(placee), cherche]
}

function Depart({ uid, ville, onVille }) {
  const [ouvert, setOuvert] = useState(false), [nom, setNom] = useState(''), [etat, setEtat] = useState('')
  const envoie = async e => {
    e.preventDefault()
    if (!nom.trim()) return
    setEtat('cherche')
    const p = await trouve(nom)
    if (!p) return setEtat('rate')
    const v = { nom: cap(nom.trim()), lat: p.lat, lon: p.lon }
    try { await saveUser(uid, { ville: v }); onVille(v); setOuvert(false); setNom(''); setEtat('') } catch { setEtat('erreur') }
  }
  const efface = () => saveUser(uid, { ville: null }).then(() => { onVille(null); setOuvert(false) }, () => setEtat('erreur'))
  if (ville && !ouvert) return exemple.actif ? null : <button className="q9-lien" onClick={() => { setNom(ville.nom); setOuvert(true) }}>Changer ma ville de départ ({ville.nom})</button>
  return (
    <form className="q9-reseau-depart" onSubmit={envoie}>
      <label htmlFor="ville-depart">D'où pars-tu ?</label>
      <div><input id="ville-depart" value={nom} onChange={e => { setNom(e.target.value); setEtat('') }} placeholder="Ta ville" autoComplete="address-level2" maxLength={80} /><button className="q9-btn q9-jaune" disabled={etat === 'cherche'}>{etat === 'cherche' ? 'Recherche…' : 'Tracer mes lignes'}</button></div>
      <small role="status">{etat === 'rate' ? 'Ville introuvable. Vérifie son nom, ou ta connexion.' : etat === 'erreur' ? "Ta ville n'a pas pu être enregistrée. Réessaie dans un instant." : 'Toi seul la vois. La ville suffit, pas besoin de ton adresse.'}</small>
      {ville && <p><button type="button" className="q9-lien" onClick={() => setOuvert(false)}>Annuler</button> <button type="button" className="q9-lien" onClick={efface}>Effacer ma ville</button></p>}
    </form>
  )
}

export default function Reseau({ trips, uid, onOuvrir, onPays }) {
  const today = getTodayStr()
  const finis = useMemo(() => trips.filter(t => t.endDate && t.endDate < today).sort((a, b) => a.startDate.localeCompare(b.startDate)), [trips, today])
  const prochain = useMemo(() => trips.filter(t => t.startDate && t.endDate >= today && !t.options?.length).sort((a, b) => a.startDate.localeCompare(b.startDate))[0], [trips, today])
  const tous = useMemo(() => [...finis, ...(prochain ? [prochain] : [])], [finis, prochain])
  const [lieux, cherche] = useLieux(tous)
  const [pays, setPays] = useState(null)
  const [ville, setVille] = useState(exemple.actif ? { nom: 'Paris', lat: 48.8566, lon: 2.3522 } : undefined) // undefined : pas encore lue
  const [an, setAn] = useState(''), [touchee, setTouchee] = useState(''), [ref, L, haut] = useLargeur()
  useEffect(() => { chargePays().then(setPays).catch(e => console.warn('Carte :', e.message)) }, [])
  useEffect(() => { if (!exemple.actif) loadUser(uid).then(u => setVille(u?.ville || null)).catch(() => setVille(null)) }, [uid])

  const annees = [...new Set(finis.map(t => t.startDate.slice(0, 4)))], couleur = t => (t === prochain ? '#fff' : LIGNES[annees.indexOf(t.startDate.slice(0, 4)) % LIGNES.length])
  const montres = an ? finis.filter(t => t.startDate.startsWith(an)) : tous
  const { gares, trajets } = garesDe(montres, lieux)
  // Les pays visités, chez soi compris si on y a voyagé
  const cles = finis.flatMap(lieux).map(l => `${l.lat},${l.lon}`).join(';')
  useEffect(() => { if (pays) onPays?.(new Set(cles.split(';').filter(Boolean).map(c => { const [lat, lon] = c.split(',').map(Number); return paysDe(pays, { lat, lon }) }).filter(Boolean)).size) }, [pays, cles])

  const mini = L < 500 ? 420 : 560, H = Math.max(mini, haut), points = [...(ville ? [ville] : []), ...gares]
  const c = L && points.length ? cadre(points, L, H) : null, xy = p => ({ x: Math.round(c.x(p.lon)), y: Math.round(c.y(p.lat)) })
  const vue = c ? [c.k, c.x(0), c.y(0), L, H].join() : ''
  const terre = useMemo(() => (pays && c ? dessinePays(pays, c) : ''), [pays, vue])
  if (!tous.length) return null

  const attente = prochain && ecart(today, prochain.startDate), dans = !prochain ? '' : attente > 1 ? `dans ${attente} jours` : attente === 1 ? 'demain' : 'en ce moment'
  const seulProchain = g => g.trips.every(t => t === prochain)
  const chez = c && ville && xy(ville)
  const places = c ? gares.map(g => ({ g, ...xy(g), nom: g.nom, sous: g.trips.includes(prochain) ? dans : '' })) : []
  const cotes = c ? poseNoms([...(chez ? [{ ...chez, nom: 'Chez toi', maison: true }] : []), ...places], L, H, L < 500 ? 21 : 24) : []
  if (chez) cotes.push(cotes.shift()) // le nom de chez toi est posé en premier, et rangé en dernier
  // Un rail par paire de gares : le dernier voyage donne sa couleur
  const rails = new Map()
  if (c) for (const { trip, gares: l } of trajets) [...(ville ? [{ ...ville, id: 'chez' }] : []), ...l].forEach((g, i, t) => i && t[i - 1].id !== g.id && rails.set([t[i - 1].id, g.id].join('>'), { d: rail(xy(t[i - 1]), xy(g)), trip }))

  const gare = gares.find(g => g.id === touchee) || trajets.findLast(x => x.trip !== prochain)?.gares[0] || gares[0]
  const surGare = gare && [...gare.trips].sort((a, b) => (a === prochain) - (b === prochain) || b.startDate.localeCompare(a.startDate)), t = surGare?.[0]
  const autres = t && (t.voyageurs || []).filter(v => v.uid !== uid).map(v => v.name)

  return (
    <div className="q9-reseau">
      <div className="q9-reseau-texte">
        <h2>Ton réseau</h2>
        <p>Chaque séjour terminé ouvre une gare.{prochain ? ' Le prochain est en pointillés.' : ''}</p>
        {annees.length > 1 && <div className="q9-plan-puces" role="group" aria-label="Voir une seule année"><button aria-pressed={!an} onClick={() => { setAn(''); setTouchee('') }}>Tout</button>{[...annees].reverse().map(a => <button key={a} aria-pressed={an === a} onClick={() => { setAn(a); setTouchee('') }}><i style={{ background: LIGNES[annees.indexOf(a) % LIGNES.length] }} />{a}</button>)}</div>}
        {ville !== undefined && <Depart uid={uid} ville={ville} onVille={setVille} />}
      </div>
      <div className="q9-reseau-carte" ref={ref} style={{ minHeight: mini }}>
        {c && <>
          <svg width={L} height={H} viewBox={`0 0 ${L} ${H}`} aria-hidden="true">
            <path d={terre} fill="#26387a" stroke="#0b1137" strokeWidth="1.5" strokeLinejoin="round" />
            {[...rails].map(([k, { d, trip }]) => <path key={k} d={d} fill="none" stroke={couleur(trip)} strokeWidth={trip === prochain ? 5 : 6} strokeDasharray={trip === prochain ? '2 12' : undefined} strokeLinecap="round" />)}
            {places.map(({ g, x, y }) => <circle key={g.id} cx={x} cy={y} r={g === gare ? 12 : 10} fill={g === gare ? couleur(g.trips.at(-1)) : '#0b1137'} stroke={g === gare ? '#fff' : couleur(seulProchain(g) ? prochain : g.trips.filter(v => v !== prochain).at(-1))} strokeWidth={5} strokeDasharray={seulProchain(g) && g !== gare ? '5 4' : undefined} />)}
            {chez && <Maison {...chez} />}
          </svg>
          {chez && <b className={`q9-reseau-nom ${cotes.at(-1) || 'cache'}`} style={{ left: chez.x, top: chez.y, '--e': '28px' }}>Chez toi</b>}
          {places.map(({ g, x, y, sous }, i) => (
            <button key={g.id} className="q9-reseau-gare" aria-pressed={g === gare} aria-label={[g.nom, sous].filter(Boolean).join(', ')} style={{ left: x, top: y }} onClick={() => setTouchee(g.id)}>
              {(cotes[i] || g === gare) && <span className={`q9-reseau-nom ${cotes[i] || (x > L / 2 ? 'gauche' : 'droite')}${cotes[i] ? '' : ' dessus'}`}>{g.nom}{sous && <small>{sous}</small>}</span>}
            </button>
          ))}
        </>}
        {!points.length && !cherche && <p className="q9-reseau-vide">Aucune ville reconnue pour le moment. Donne une destination à tes séjours pour les voir ici.</p>}
      </div>
      {t && <div className="q9-reseau-billet" aria-live="polite">
        <b>{t === prochain ? cap(dans) : 'Billet poinçonné'}</b>
        <div>
          <h3>{t.name}</h3>
          <p>Du {t.startDate.slice(0, 7) === t.endDate.slice(0, 7) ? +t.startDate.slice(8) : jourMois(t.startDate)} au {jourMois(t.endDate)} {t.endDate.slice(0, 4)}{autres.length > 0 && `, avec ${liste(autres)}`}</p>
          <button className="q9-btn q9-jaune" onClick={() => onOuvrir(t.id)}>{t === prochain ? 'Ouvrir ce séjour' : 'Revoir ce séjour'}</button>
          {surGare.length > 1 && <p className="q9-reseau-aussi">Aussi ici : {surGare.slice(1).map(x => <button key={x.id} className="q9-lien" onClick={() => onOuvrir(x.id)}>{x.name}, {x === prochain ? dans : x.startDate.slice(0, 4)}</button>)}</p>}
        </div>
      </div>}
    </div>
  )
}
