import { useState, useEffect, useMemo, useId } from 'react'
import { OPTIONS } from '../options'
import { getTodayStr, cap, ecart, jourMois, enListe, nombre } from '../utils/base'
import { LIGNES, distanceKm, trouve, useLargeur, Maison } from './Plan'
import { exemple } from '../utils/exemple'
import { saveUser, loadUser } from '../firebase'
import { decorDe } from './Dessins'
import { datesOf, daysOf } from '../utils/sejour'
import { entreBillet } from '../utils/appareil'
import { tripPhoto } from '../utils/images'
import '../styles/cartes.css'

// « Ton réseau » : chaque séjour terminé ouvre une gare, à sa vraie place sur la carte

// ─── reseau ─────────────────────────────────────────────────────────────

const PAS = 50 // le fichier garde des cinquantièmes de degré, chaque point compté depuis le précédent
export const lisPays = brut => brut.map(([nom, ...anneaux]) => ({
  nom, anneaux: anneaux.map(l => {
    const pts = []
    let x = 0, y = 0, x0 = 999, x1 = -999, y0 = 999, y1 = -999
    for (let i = 0; i < l.length; i += 2) { x += l[i]; y += l[i + 1]; const a = x / PAS, b = y / PAS; pts.push([a, b]); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b) }
    return { pts, x0, x1, y0, y1 }
  }),
}))

const dedans = ({ pts }, x, y) => {
  let la = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) la = !la }
  return la
}
// Sur une côte, le contour allégé peut passer à côté de la ville : on regarde un peu autour
export function paysDe(pays, { lat, lon }) {
  for (const e of [0, .1, .3]) for (const [dx, dy] of e ? [[e, 0], [-e, 0], [0, e], [0, -e]] : [[0, 0]]) {
    const p = pays.find(c => c.anneaux.some(a => lon + dx >= a.x0 && lon + dx <= a.x1 && lat + dy >= a.y0 && lat + dy <= a.y1 && dedans(a, lon + dx, lat + dy)))
    if (p) return p.nom
  }
  return ''
}

// Les lieux d'un séjour, dans l'ordre du voyage
export const lieuxDuSejour = t => (t.destinations?.length ? t.destinations.map(d => ({ nom: d.name || '', lat: d.lat, lon: d.lon })) : [{ nom: t.destination || t.name || '', lat: t.lat, lon: t.lon }])
const court = n => n.split(/[,(]/)[0].trim()

// Une gare par lieu. Revenir au même endroit ne crée pas une deuxième gare. `lieux(t)` : les lieux dont on connaît la place.
export function garesDe(trips, lieux) {
  const gares = [], trajets = []
  for (const t of trips) {
    const l = lieux(t).map(p => {
      let g = gares.find(x => distanceKm(x, p) < 12)
      if (!g) gares.push(g = { id: `${p.lat},${p.lon}`, nom: court(p.nom), lat: p.lat, lon: p.lon, trips: [] })
      if (!g.trips.includes(t)) g.trips.push(t)
      return g
    })
    if (l.length) trajets.push({ trip: t, gares: l })
  }
  return { gares, trajets }
}

const R = 180 / Math.PI, merc = lat => R * Math.log(Math.tan(Math.PI / 4 + Math.max(-80, Math.min(80, lat)) / R / 2))

// Le cadrage : toutes les gares visibles, sans zoomer jusqu'à la rue
export function cadre(points, L, H) {
  const xs = points.map(p => p.lon), ys = points.map(p => merc(p.lat)), marge = L < 500 ? 46 : 80
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  const k = Math.min((L - marge * 2) / Math.max(x1 - x0, .01), (H - marge * 2) / Math.max(y1 - y0, .01), L / 9), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  return { L, H, k, x: lon => L / 2 + (lon - cx) * k, y: lat => H / 2 - (merc(lat) - cy) * k }
}

export function dessinePays(pays, c) {
  const vu = a => c.x(a.x1) > -5 && c.x(a.x0) < c.L + 5 && c.y(a.y0) > -5 && c.y(a.y1) < c.H + 5
  return pays.map(p => p.anneaux.filter(vu).map(a => {
    let d = '', ax = 0, ay = 0
    a.pts.forEach(([lon, lat], i) => {
      const x = Math.round(c.x(lon) * 10) / 10, y = Math.round(c.y(lat) * 10) / 10
      if (i && Math.abs(x - ax) + Math.abs(y - ay) < 1) return // moins d'un pixel : ça ne se voit pas
      d += `${i ? 'L' : 'M'}${x} ${y}`; ax = x; ay = y
    })
    return d + 'Z'
  }).join('')).filter(Boolean).join('')
}

export function rail(a, b) {
  const k = .13, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
  return `M${a.x} ${a.y}Q${(mx - (b.y - a.y) * k).toFixed(1)} ${(my + (b.x - a.x) * k).toFixed(1)} ${b.x} ${b.y}`
}

// Un nom à côté de chaque gare, sans qu'ils se touchent. Un nom qui n'a pas de place attend qu'on touche sa gare.
export function poseNoms(points, L, H, police) {
  const pris = points.map(p => ({ x0: p.x - 15, x1: p.x + 15, y0: p.y - 15, y1: p.y + 15 })), libre = r => r.x0 > 4 && r.x1 < L - 4 && r.y0 > 4 && r.y1 < H - 4 && !pris.some(q => r.x0 < q.x1 && r.x1 > q.x0 && r.y0 < q.y1 && r.y1 > q.y0)
  return points.map(p => {
    const w = Math.max(p.nom.length * police * .47, (p.sous || '').length * 7.6) + 4, h = police + (p.sous ? 18 : 0), e = p.maison ? 28 : 17
    const essais = { droite: [p.x + e, p.y - h / 2], gauche: [p.x - e - w, p.y - h / 2], haut: [p.x - w / 2, p.y - e - h], bas: [p.x - w / 2, p.y + e], 'bas-gauche': [p.x + 10 - w, p.y + e], 'bas-droite': [p.x - 10, p.y + e], 'haut-gauche': [p.x + 10 - w, p.y - e - h], 'haut-droite': [p.x - 10, p.y - e - h] }
    for (const [cote, [x, y]] of Object.entries(essais)) { const r = { x0: x, x1: x + w, y0: y, y1: y + h }; if (libre(r)) { pris.push(r); return cote } }
    return ''
  })
}

// ─── Reseau ────────────────────────────────────────────────────────────

let atlas
const chargePays = () => (atlas ||= import('../data/pays.json').then(m => lisPays(m.default), e => { atlas = null; throw e }))
const placee = l => typeof l.lat === 'number' && typeof l.lon === 'number'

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

export function Reseau({ trips, uid, onOuvrir, onPays }) {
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
          <p>Du {t.startDate.slice(0, 7) === t.endDate.slice(0, 7) ? +t.startDate.slice(8) : jourMois(t.startDate)} au {jourMois(t.endDate)} {t.endDate.slice(0, 4)}{autres.length > 0 && `, avec ${enListe(autres)}`}</p>
          <button className="q9-btn q9-jaune" onClick={() => onOuvrir(t.id)}>{t === prochain ? 'Ouvrir ce séjour' : 'Revoir ce séjour'}</button>
          {surGare.length > 1 && <p className="q9-reseau-aussi">Aussi ici : {surGare.slice(1).map(x => <button key={x.id} className="q9-lien" onClick={() => onOuvrir(x.id)}>{x.name}, {x === prochain ? dans : x.startDate.slice(0, 4)}</button>)}</p>}
        </div>
      </div>}
    </div>
  )
}

// Les tampons du carnet : un par séjour terminé, un par exploit. Tout est recalculé d'après les séjours, rien n'est enregistré.

// ─── tampons ────────────────────────────────────────────────────────────

const EXPLOITS = [
  { id: 'premier', nom: 'Premier séjour', dessin: 'train', but: 1, de: x => x.sejours },
  { id: 'km', nom: '100 km parcourus', court: '100 km', dessin: 'pas', but: 100, de: x => x.km, unite: 'km' },
  { id: 'jours', nom: '30 jours ailleurs', court: '30 jours', dessin: 'soleil', but: 30, de: x => x.jours },
  { id: 'amis', nom: 'Dix compagnons', court: '10 amis', dessin: 'coeur', but: 10, de: x => x.amis.size },
  { id: 'dix', nom: 'Dix séjours', court: '10 séjours', dessin: 'billet', but: 10, de: x => x.sejours },
  { id: 'cinqPays', nom: 'Cinq pays', court: '5 pays', dessin: 'globe', but: 5, de: x => x.pays },
]

// `finis` : du plus ancien au plus récent. `pays` : le nombre de pays, compté par la carte.
export function exploits(finis, uid, pays = 0) {
  const x = { sejours: 0, km: 0, jours: 0, amis: new Set(), pays }, eus = {}
  for (const t of finis) {
    const moi = t.voyageurs?.find(v => v.uid === uid), dates = moi ? datesOf(moi, t) : null
    x.sejours++; x.jours += dates ? dates.length : daysOf(t).length
    x.km += daysOf(t).filter(d => !dates || dates.includes(d.date)).flatMap(d => d.activities || []).filter(a => !a.skipped && (!a.pour || a.pour === moi?.id)).reduce((s, a) => s + (parseFloat(a.distanceKm) || 0), 0)
    ;(t.voyageurs || []).filter(v => v !== moi && v.uid !== uid).forEach(v => x.amis.add(v.uid || v.name.trim().toLowerCase()))
    // Les pays viennent de la carte, sans la date où chacun a été atteint
    EXPLOITS.forEach(e => { if (!eus[e.id] && e.id !== 'cinqPays' && e.de(x) >= e.but) eus[e.id] = t.endDate })
  }
  return EXPLOITS.map(e => ({ ...e, eu: e.de(x) >= e.but, date: eus[e.id] || '', reste: Math.ceil(e.but - e.de(x)) }))
}

// ─── Tampons ───────────────────────────────────────────────────────────

const ENCRES = ['#c93a1b', '#1f5f94', '#6b48b5', '#25764d'], PENCHE = [-8, 6, -5, 9, -3, 7]
const chiffre = t => [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)
const T = "'Big Shoulders Display', Impact, sans-serif"
// Un dessin par décor et par exploit, dans une case de 70 sur 56 autour du centre
const DESSINS = {
  montagne: <path d="M-34 26L-10 -12L2 4L14 -8L36 26Z" />,
  falaise: <path d="M-32 26V-6L-24 -20H-8L-4 4H8L12 -14H28L34 26Z" />,
  mer: <path d="M-30 18Q0 30 30 18L22 4H-22ZM-2 0V-30L22 -2Z" />,
  ville: <path d="M-32 26V-4H-18V26ZM-14 26V-24H2V26ZM6 26V-10H18V26ZM22 26V4H34V26Z" />,
  campagne: <path d="M-34 26Q-14 6 6 16T36 10V26ZM12 8V-2A13 13 0 1 1 18 -2V8Z" />,
  train: <path fillRule="evenodd" d="M-36 18V-10Q-36 -16 -30 -16H8C26 -16 34 0 38 18ZM-28 -8V2H-16V-8ZM-10 -8V2H2V-8ZM8 -8V2H24Q18 -8 8 -8Z" />,
  pas: <path d="M-22 -28H4V0L26 8Q32 11 32 18H-22ZM-24 21H34V28H-24Z" />,
  soleil: <path d="M-14 0A14 14 0 1 0 14 0A14 14 0 1 0 -14 0ZM-3 -30H3V-19H-3ZM-3 19H3V30H-3ZM-30 -3H-19V3H-30ZM19 -3H30V3H19Z" />,
  coeur: <path d="M0 26C-40 0 -30 -26 -12 -24Q-3 -23 0 -13Q3 -23 12 -24C30 -26 40 0 0 26Z" />,
  billet: <path fillRule="evenodd" d="M-34 -18H34V-6A6 6 0 0 0 34 8V20H-34V8A6 6 0 0 0 -34 -6ZM12 -14V-6H15V-14ZM12 -2V6H15V-2ZM12 10V17H15V10Z" />,
  globe: <path d="M0 -28A28 28 0 1 0 0 28A28 28 0 1 0 0 -28ZM-28 0H28M0 -28C-18 -10 -18 10 0 28M0 -28C18 -10 18 10 0 28" fill="none" strokeWidth="4" />,
}

function Tampon({ nom, bas, dessin, n }) {
  const id = useId(), c = ENCRES[n % 4], haut = (nom.length > 24 ? nom.slice(0, 23).trimEnd() + '…' : nom).toUpperCase()
  // L'arc fait 190 de long : un long nom s'écrit plus petit
  return (
    <svg viewBox="-96 -96 192 192" aria-hidden="true" style={{ '--penche': `${PENCHE[n % 6]}deg` }}>
      <circle r="90" fill="none" stroke={c} strokeWidth="5" /><circle r="81" fill="none" stroke={c} strokeWidth="2" /><path id={id} d="M-60 0A60 60 0 0 1 60 0" fill="none" />
      <text fill={c} fontFamily={T} fontWeight="800" fontSize={Math.min(24, 330 / haut.length)} letterSpacing="1" textAnchor="middle"><textPath href={`#${id}`} startOffset="50%">{haut}</textPath></text>
      <g fill={c} stroke={c} strokeWidth="0">{DESSINS[dessin]}</g>
      <text y="56" fill={c} fontFamily="Figtree, sans-serif" fontWeight="700" fontSize="16" textAnchor="middle">{bas}</text>
    </svg>
  )
}

const mois = d => (d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }) : '')
const VUS = 9

// Un carnet ouvert : les destinations à gauche, les exploits à droite
export function Tampons({ finis, uid, pays, onOuvrir }) {
  const [tout, setTout] = useState(false), l = tout ? finis : finis.slice(0, VUS)
  const faits = exploits([...finis].reverse(), uid, pays)
  return (
    <section className="q9-tampons">
      <h2>Ton carnet de tampons</h2><p>Un tampon par destination, et un pour chaque exploit.</p>
      <div className="q9-tampons-pages">
        <div><h3>Destinations</h3>
          <ul>{l.map(t => { const lieu = t.destination || t.name; return <li key={t.id}><button onClick={() => onOuvrir(t.id)} aria-label={`${t.name}, ${mois(t.startDate)}`}><Tampon nom={lieu} bas={mois(t.startDate)} dessin={decorDe(t)} n={chiffre(t.id + lieu)} /></button></li> })}</ul>
          {finis.length > VUS && <button className="q9-lien" onClick={() => setTout(x => !x)}>{tout ? 'En montrer moins' : `Voir les ${finis.length - VUS} autres`}</button>}
        </div>
        <div><h3>Exploits</h3>
          <ul>{faits.map((e, i) => <li key={e.id}>{e.eu ? <><Tampon nom={e.nom} bas={mois(e.date)} dessin={e.dessin} n={i} /><span className="q9-cache">{e.nom}, obtenu</span></> : <div className="q9-tampon-vide"><b>{e.court}</b><small>{`encore ${e.reste}${e.unite ? ` ${e.unite}` : ''}`}</small></div>}</li>)}</ul>
        </div>
      </div>
    </section>
  )
}

// ─── Carnet ────────────────────────────────────────────────────────────

// Tous mes voyages terminés, comme un carnet de billets
export function Carnet({ trips, uid, onOuvrir, onNew }) {
  const [pays, setPays] = useState(0)
  const finis = trips.filter(t => t.endDate && t.endDate < getTodayStr()).sort((a, b) => b.startDate.localeCompare(a.startDate))
  const moi = t => t.voyageurs?.find(v => v.uid === uid)
  const jours = finis.reduce((s, t) => s + (moi(t) ? datesOf(moi(t), t).length : daysOf(t).length), 0)
  const faites = finis.flatMap(t => daysOf(t).flatMap(d => d.activities || [])).filter(a => !a.skipped), km = faites.reduce((s, a) => s + (parseFloat(a.distanceKm) || 0), 0)
  const amis = new Set(finis.flatMap(t => (t.voyageurs || []).filter(v => v.uid !== uid).map(v => v.uid || v.name.trim().toLowerCase()))).size
  const reseau = OPTIONS.reseau && <Reseau trips={trips} uid={uid} onOuvrir={onOuvrir} onPays={setPays} />
  if (!finis.length) return <div className="q9-carnet">{reseau}<h2>Ton carnet est encore vide</h2><p>Chaque séjour terminé y laisse son billet, même archivé.</p><button className="q9-btn q9-jaune" onClick={onNew}>Préparer un séjour</button></div>
  const annees = [...new Set(finis.map(t => t.startDate.slice(0, 4)))]
  return (
    <div className="q9-carnet" data-volets="">
      {reseau}
      <dl className="q9-chiffres">{[[finis.length, `voyage${finis.length > 1 ? 's' : ''}`], [jours, `jour${jours > 1 ? 's' : ''} ailleurs`], pays > 0 && [pays, 'pays'], amis > 0 && [amis, amis > 1 ? 'compagnons de route' : 'compagnon de route'], km > 0 && [nombre(km), 'km à pied, à ski, à vélo']].filter(Boolean).map(([n, t]) => <div key={t}><dd>{n}</dd><dt>{t}</dt></div>)}</dl>
      {OPTIONS.tampons && <Tampons finis={finis} uid={uid} pays={pays} onOuvrir={onOuvrir} />}
      {annees.map(an => <section key={an}><h2>{an}</h2><ul>{finis.filter(t => t.startDate.startsWith(an)).map(t => (
        <li key={t.id}><button onClick={e => entreBillet(e.currentTarget, { photo: tripPhoto(t), nom: t.name }, () => onOuvrir(t.id))}><img src={tripPhoto(t)} alt="" /><span><b>{t.name}</b><small>{jourMois(t.startDate)} au {jourMois(t.endDate)}</small><small>{(t.voyageurs || []).map(v => v.name).join(', ')}</small></span></button></li>))}</ul></section>)}
    </div>
  )
}
