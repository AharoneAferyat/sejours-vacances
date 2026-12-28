import { aEmporter, ditBagages, dansMesBagages } from '../utils/bagages'
import { useMemo, useState, useEffect } from 'react'
import { Fenetre, Coche } from './Elements'
import { typeDe } from '../data/defaults'
import { getTodayStr, genId, pluriel, nombre, plage, ecart, enLettres, prix } from '../utils/base'
import { estPoinconne, visitPhoto, tripPhoto, photoDest, photoUtilisee } from '../utils/images'
import { datesOf, tripDates, daysOf, meConcerne, calcBalances, avantHeure, resasDu, rdvDu, resteAFaire } from '../utils/sejour'
import { MonBillet } from './Infos'
import { OPTIONS } from '../options'
import { avertir, annulable } from '../utils/dire'
import { messagesDe } from '../utils/actions'

// ─── ticketImage ────────────────────────────────────────────────────────

export const loadImage = url => new Promise(resolve => {
  if (!url) return resolve(null)
  const img = new Image()
  img.crossOrigin = 'anonymous' // sans ça, le navigateur interdit d'enregistrer le dessin
  img.onload = () => resolve(img)
  img.onerror = () => resolve(null)
  img.src = url
})
const short = d => (d ? new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : '')

// Dessine le billet du séjour en image (1080 x 1350, bon pour un message ou une publication)
export async function ticketImage(trip) {
  await Promise.all([document.fonts.load("800 100px 'Big Shoulders Display'"), document.fonts.load('700 40px Figtree')]).catch(() => {})
  const photo = await loadImage(visitPhoto(trip.destination)?.url || trip.headerPhoto)
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 })
  const x = c.getContext('2d')
  const title = size => `800 ${size}px 'Big Shoulders Display', Impact, sans-serif`
  const text = (weight, size) => `${weight} ${size}px Figtree, sans-serif`
  const write = (t, px, py, font, color, max = 840) => { x.font = font; x.fillStyle = color; x.fillText(t, px, py, max) }

  const sky = x.createLinearGradient(0, 0, 0, 1350)
  sky.addColorStop(0, '#1b629f'); sky.addColorStop(.7, '#9fd0ea'); sky.addColorStop(1, '#fdebc4')
  x.fillStyle = sky; x.fillRect(0, 0, 1080, 1350)

  x.save()
  x.beginPath(); x.roundRect(70, 90, 940, 1050, 40); x.clip()
  x.fillStyle = '#fff'; x.fillRect(70, 90, 940, 1050)
  x.fillStyle = '#d13f1f'; x.fillRect(70, 90, 940, 110)
  write('Billet de séjour', 120, 160, text(700, 40), '#fff')
  x.textAlign = 'right'; write('Wagon 9', 960, 160, text(700, 40), '#fff'); x.textAlign = 'left'
  x.fillStyle = '#24505e'; x.fillRect(70, 200, 940, 500)
  if (photo) {
    const k = Math.max(940 / photo.width, 500 / photo.height), w = 940 / k, h = 500 / k
    x.drawImage(photo, (photo.width - w) / 2, (photo.height - h) / 2, w, h, 70, 200, 940, 500)
  }
  const shade = x.createLinearGradient(0, 420, 0, 700)
  shade.addColorStop(0, 'rgba(12,10,30,0)'); shade.addColorStop(1, 'rgba(12,10,30,.8)')
  x.fillStyle = shade; x.fillRect(70, 420, 940, 280)
  let size = 130
  for (x.font = title(size); size > 64 && x.measureText(trip.name).width > 840; x.font = title(size)) size -= 6
  write(trip.name, 120, 660, title(size), '#fff')

  ;[['Départ', short(trip.startDate), 120], ['Retour', short(trip.endDate), 540]].forEach(([l, v, px]) => {
    write(l, px, 780, text(500, 32), '#625d78'); write(v, px, 832, text(700, 44), '#1d1838', 400)
  })
  x.strokeStyle = '#bdb8cf'; x.lineWidth = 4; x.setLineDash([14, 12]); x.beginPath(); x.moveTo(120, 890); x.lineTo(960, 890); x.stroke(); x.setLineDash([])
  write('À bord', 120, 960, text(500, 32), '#625d78')
  const names = (trip.voyageurs || []).map(v => v.name)
  write(names.length > 5 ? `${names.slice(0, 4).join(', ')} et ${names.length - 4} autres` : names.join(', '), 120, 1012, text(700, 44), '#1d1838', 560)
  x.fillStyle = '#1d1838'
  ;[0, 14, 34, 46, 72, 86, 98, 124, 146, 158, 184, 198, 220, 234].forEach((p, i) => x.fillRect(716 + p, 940, i % 3 ? 7 : 11, 120))
  // Un trou de poinçon par journée passée
  const jours = (trip.days || []).filter(d => d.date), today = getTodayStr()
  if (jours.length && jours.length <= 21 && trip.startDate <= today) {
    const pas = 840 / jours.length
    jours.forEach((d, i) => {
      x.beginPath(); x.arc(120 + pas * (i + .5), 1098, 17, 0, 7)
      if (estPoinconne(d, today)) { x.fillStyle = '#1d4268'; x.fill() } else { x.strokeStyle = '#bdb8cf'; x.lineWidth = 3; x.stroke() }
    })
  }
  if (jours.length && jours.every(d => estPoinconne(d, today))) {
    x.save(); x.translate(800, 275); x.rotate(.12)
    x.font = title(52); const w = x.measureText('Voyage terminé').width
    x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.roundRect(-w / 2 - 24, -44, w + 48, 80, 14); x.stroke()
    write('Voyage terminé', -w / 2, 16, title(52), '#fff'); x.restore()
  }
  x.restore()

  x.font = title(88)
  const mot = x.measureText('Wagon').width, g = (1080 - mot - 104) / 2
  x.fillStyle = '#ffc552'; x.beginPath(); x.roundRect(g + mot + 20, 1190, 84, 96, 16); x.fill()
  write('Wagon', g, 1268, title(88), '#1d1838'); write('9', g + mot + 46, 1268, title(84), '#1d1838')
  return new Promise((resolve, reject) => c.toBlob(b => (b ? resolve(b) : reject(new Error('image'))), 'image/png'))
}

// ─── bilanImage ─────────────────────────────────────────────────────────

export const FORMATS = { story: { nom: 'Story', w: 1080, h: 1920 }, carre: { nom: 'Carré', w: 1080, h: 1080 } }
// Le ciel et les collines prennent la couleur de la saison du voyage
const SAISONS = {
  hiver: { ciel: ['#1b629f', '#9fd0ea', '#fdebc4'], loin: '#8fb3d1', pres: '#1d4468' },
  printemps: { ciel: ['#1b629f', '#a9dcd6', '#fdebc4'], loin: '#7db59a', pres: '#17503f' },
  ete: { ciel: ['#2b2350', '#b8446a', '#f59a4c'], loin: '#96456f', pres: '#2a1b44' },
  automne: { ciel: ['#8a3465', '#e0803f', '#ffd79a'], loin: '#c9956a', pres: '#4d2a2a' },
}
const saisonDe = d => ['hiver', 'hiver', 'printemps', 'printemps', 'printemps', 'ete', 'ete', 'ete', 'automne', 'automne', 'automne', 'hiver'][+d.slice(5, 7) - 1]

// Mes chiffres à moi : mes jours, et les activités faites pendant que j'étais là
export function chiffres(trip, moi) {
  const v = trip.voyageurs?.find(x => x.id === moi), dates = v ? datesOf(v, trip) : tripDates(trip)
  const jours = (trip.destinations?.length ? trip.destinations : [trip]).flatMap(e => e.days || []).filter(d => dates.includes(d.date)).sort((a, b) => a.date.localeCompare(b.date))
  const faites = jours.flatMap(d => (d.activities || []).filter(a => !a.skipped && meConcerne(a, moi))), somme = k => faites.reduce((t, a) => t + (parseFloat(a[k]) || 0), 0)
  // Les trajets et les repas ne sont pas des souvenirs à mettre en avant
  const sorties = faites.filter(a => !['voyage', 'repas', 'repos'].includes(typeDe(a.type))), km = somme('distanceKm'), montee = somme('dplus')
  const force = a => (parseFloat(a.distanceKm) || 0) + (parseFloat(a.dplus) || 0) / 50 + messagesDe(a, trip).length * 3
  return {
    dates,
    cases: [[dates.length, `jour${pluriel(dates.length)}`], km > 0 && [nombre(Math.round(km)), 'km parcourus'], montee > 0 && [nombre(Math.round(montee)), 'm de montée'], sorties.length > 0 && [sorties.length, `sortie${pluriel(sorties.length)}`], trip.voyageurs?.length > 1 && [trip.voyageurs.length, 'à bord']].filter(Boolean).slice(0, 4),
    moments: [...new Map([...sorties].sort((a, b) => force(b) - force(a)).map(a => [a.title.trim().toLowerCase(), a.title.trim()])).values()].slice(0, 12),
  }
}
// Le souvenir à partager. `photo` : adresse ou image du groupe. `credit` : auteur de la photo, si elle vient d'Unsplash.
export async function bilanImage(trip, { moi, format, photo, credit, moments, prenoms }) {
  await Promise.all([document.fonts.load("800 100px 'Big Shoulders Display'"), document.fonts.load('700 40px Figtree')]).catch(() => {})
  const image = await loadImage(photo), { w, h } = FORMATS[format], story = format === 'story', { dates, cases } = chiffres(trip, moi)
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), x = c.getContext('2d'), teinte = SAISONS[dates[0] ? saisonDe(dates[0]) : 'ete']
  const titre = n => `800 ${n}px 'Big Shoulders Display', Impact, sans-serif`, texte = (g, n) => `${g} ${n}px Figtree, sans-serif`
  const ecrit = (t, px, py, font, couleur, max = 840) => { x.font = font; x.fillStyle = couleur; x.fillText(t, px, py, max) }
  const coupe = (t, font, max) => { x.font = font; if (x.measureText(t).width <= max) return t; let r = t; while (r && x.measureText(r + '…').width > max) r = r.slice(0, -1); return r.trimEnd() + '…' }

  const ciel = x.createLinearGradient(0, 0, 0, h); teinte.ciel.forEach((k, i) => ciel.addColorStop(i / 2, k)); x.fillStyle = ciel; x.fillRect(0, 0, w, h)
  ;[[teinte.loin, .8, [.72, .86, .7, .84, .74]], [teinte.pres, .9, [.9, .82, .93, .85, .92]]].forEach(([k, , p]) => {
    x.fillStyle = k; x.beginPath(); x.moveTo(0, h); p.forEach((y, i) => x.lineTo(w * i / 4, h * y)); x.lineTo(w, h); x.fill()
  })

  // Dans une story, le haut et le bas sont cachés par les boutons de l'appli : le billet reste au milieu
  const X = story ? 70 : 60, Y = story ? 250 : 50, L = w - 2 * X, H = story ? 1290 : 880, P = story ? 620 : 420, M = X + 50, U = L - 100
  x.save(); x.beginPath(); x.roundRect(X, Y, L, H, 40); x.clip()
  x.fillStyle = '#fff'; x.fillRect(X, Y, L, H); x.fillStyle = '#d13f1f'; x.fillRect(X, Y, L, 90)
  ecrit('Voyage terminé', M, Y + 59, texte(700, 38), '#fff'); x.textAlign = 'right'; ecrit(plage(dates[0], dates.at(-1)), X + L - 50, Y + 59, texte(700, 34), '#fff', 520); x.textAlign = 'left'
  const py = Y + 90; x.fillStyle = teinte.pres; x.fillRect(X, py, L, P)
  if (image) { const k = Math.max(L / image.width, P / image.height), iw = L / k, ih = P / k; x.drawImage(image, (image.width - iw) / 2, (image.height - ih) * .4, iw, ih, X, py, L, P) }
  const ombre = x.createLinearGradient(0, py + P * .4, 0, py + P); ombre.addColorStop(0, 'rgba(12,10,30,0)'); ombre.addColorStop(1, 'rgba(12,10,30,.85)'); x.fillStyle = ombre; x.fillRect(X, py + P * .4, L, P * .6)
  let n = story ? 140 : 110; for (x.font = titre(n); n > 60 && x.measureText(trip.name).width > U; x.font = titre(n)) n -= 6
  ecrit(coupe(trip.name, titre(n), U), M, py + P - 40, titre(n), '#fff', U)
  if (credit && image) { x.textAlign = 'right'; ecrit(`Photo : ${credit}, Unsplash`, X + L - 24, py + 36, texte(500, 22), 'rgba(255,255,255,.9)', 500); x.textAlign = 'left' }

  let y = py + P + (story ? 140 : 112); const pas = U / cases.length
  cases.forEach(([v, l], i) => { ecrit(String(v), M + pas * i, y, titre(story ? 118 : 92), '#d13f1f', pas - 20); ecrit(l, M + pas * i, y + (story ? 44 : 38), texte(600, 30), '#1d1838', pas - 16) })
  y += story ? 92 : 72
  // La ligne à détacher, avec ses deux encoches
  x.strokeStyle = '#bdb8cf'; x.lineWidth = 4; x.setLineDash([14, 12]); x.beginPath(); x.moveTo(M, y); x.lineTo(X + L - 50, y); x.stroke(); x.setLineDash([])
  const noms = prenoms ? (trip.voyageurs || []).filter(v => v.id !== moi).map(v => v.name) : [], avec = noms.length > 4 ? `${noms.slice(0, 3).join(', ')} et ${noms.length - 3} autres` : noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}` : noms[0]
  y += story ? 70 : 54
  moments.slice(0, story ? 3 : 2).forEach(m => { x.fillStyle = '#ffc552'; x.beginPath(); x.arc(M + 14, y - 13, 14, 0, 7); x.fill(); ecrit(coupe(m, texte(700, story ? 40 : 34), U - 60), M + 48, y, texte(700, story ? 40 : 34), '#1d1838', U - 48); y += story ? 66 : 50 })
  if (avec) ecrit(coupe(`Avec ${avec}`, texte(500, story ? 36 : 30), U), M, y + (story ? 8 : 2), texte(500, story ? 36 : 30), '#514b69', U)
  // Un trou de poinçon par journée
  if (story && dates.length <= 21) { const t = Math.min(60, U / dates.length); dates.forEach((_, i) => { x.beginPath(); x.arc(M + 17 + t * i, Y + H - 52, 15, 0, 7); x.fillStyle = teinte.pres; x.fill() }) }
  x.restore()

  const ly = story ? Y + H + 130 : h - 46, g = story ? 88 : 64; x.font = titre(g); const q = x.measureText('Wagon').width, d = (w - q - g * 1.1) / 2
  ecrit('Wagon', d, ly, titre(g), '#fff'); x.fillStyle = '#ffc552'; x.beginPath(); x.roundRect(d + q + g * .22, ly - g * .88, g * .92, g * 1.05, 14); x.fill(); x.textAlign = 'center'; ecrit('9', d + q + g * .68, ly, titre(g * .95), '#1d1838')
  return new Promise((oui, non) => c.toBlob(b => (b ? oui(b) : non(new Error('image'))), 'image/png'))
}

// ─── Bilan ─────────────────────────────────────────────────────────────

// Le bilan du séjour en image, pour une story ou un message. Tout se fait sur l'appareil.
export function Bilan({ trip, moi, photos, onClose }) {
  const { moments } = useMemo(() => chiffres(trip, moi), [trip, moi])
  const paysage = tripPhoto(trip), auteur = visitPhoto(photoDest(trip))
  const [format, setFormat] = useState('story')
  const [photo, setPhoto] = useState(photos[0]?.data || paysage)
  const [choix, setChoix] = useState(moments.slice(0, 3))
  const [prenoms, setPrenoms] = useState(false)
  const [image, setImage] = useState(null)
  const [note, setNote] = useState('')

  useEffect(() => {
    let ici = true, url
    bilanImage(trip, { moi, format, photo, moments: choix, prenoms, credit: photo === auteur?.url ? auteur.credit : '' })
      .then(b => { if (ici) { url = URL.createObjectURL(b); setImage({ b, url }) } })
      .catch(() => ici && setNote("L'image n'a pas pu être créée. Essaie une autre photo."))
    return () => { ici = false; if (url) URL.revokeObjectURL(url) }
  }, [format, photo, choix, prenoms])

  const fichier = () => new File([image.b], `${trip.name.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'sejour'}-${format}.png`, { type: 'image/png' })
  const compte = () => photo === auteur?.url && photoUtilisee(auteur)
  const enregistre = () => { compte(); const f = fichier(), a = Object.assign(document.createElement('a'), { href: image.url, download: f.name }); a.click(); setNote('Image enregistrée. Ajoute-la à ta story depuis ta galerie.') }
  const partage = () => navigator.share({ files: [fichier()] }).then(compte).catch(e => { if (e.name !== 'AbortError') setNote("Le partage n'a pas marché. Enregistre l'image, puis envoie-la.") })
  const peut = image && navigator.canShare?.({ files: [fichier()] })
  const max = format === 'story' ? 3 : 2
  const bascule = m => setChoix(l => { const vus = l.slice(0, max); return vus.includes(m) ? vus.filter(k => k !== m) : [...vus, m].slice(-max) })

  return (
    <Fenetre titre="Ton souvenir à partager" onClose={onClose}>
      <div className="q9-onglets petit" role="group" aria-label="Format">{Object.entries(FORMATS).map(([id, f]) => <button key={id} type="button" aria-pressed={format === id} onClick={() => setFormat(id)}>{f.nom}</button>)}</div>
      <div className="q9-bilan-vue">{image ? <img src={image.url} alt={`Souvenir du séjour ${trip.name}`} /> : <p role="status">Je prépare l'image</p>}</div>
      <div className="q9-actions q9-bilan-boutons">
        {peut && <button className="q9-btn q9-jaune" onClick={partage}>Partager</button>}
        <button className={`q9-btn${peut ? '' : ' q9-jaune'}`} disabled={!image} onClick={enregistre}>Enregistrer l'image</button>
      </div>
      <p className="q9-bilan-note" role="status">{note}</p>
      <h3>La photo</h3>
      <div className="q9-bilan-photos">
        {[{ id: 'paysage', data: paysage }, ...photos].map((p, i) => <button key={p.id} aria-pressed={photo === p.data} aria-label={i ? `Photo ${i} du séjour` : 'Le paysage'} onClick={() => setPhoto(p.data)}><img src={p.data} alt="" /></button>)}
      </div>
      {!photos.length && <p>Ajoute des photos dans « Voir les photos » pour en mettre une à toi.</p>}
      {moments.length > 0 && <><h3>Les meilleurs moments</h3><p>{max === 3 ? 'Trois' : 'Deux'} au maximum sur l'image.</p><div className="q9-idees">{moments.map(m => <button key={m} aria-pressed={choix.slice(0, max).includes(m)} onClick={() => bascule(m)}>{m}</button>)}</div></>}
      {trip.voyageurs?.length > 1 && <div className="q9-bilan-noms"><Coche on={prenoms} onChange={setPrenoms}>Écrire les prénoms des autres</Coche></div>}
    </Fenetre>
  )
}

// ─── Moments ───────────────────────────────────────────────────────────

const TOUR = ['Les chargeurs dans les prises', 'La salle de bain et la douche', 'Sous le lit et dans les tiroirs', 'Le frigo et les placards', 'Les papiers et les clés']

// Où j'en suis, moi : quelqu'un qui part plus tôt a son propre dernier jour
export function momentDe(trip, vid) {
  const v = trip.voyageurs?.find(x => x.id === vid), d = v ? datesOf(v, trip) : tripDates(trip), today = getTodayStr()
  if (!d.length || trip.options?.length) return ''
  const avant = ecart(today, d[0]), reste = ecart(today, d.at(-1))
  if (avant === 1) return 'veille'
  if (reste < 0) return reste >= -14 ? 'retour' : ''
  // Une valise se refait souvent la veille au soir
  if (d.length > 1 && (reste === 0 || (reste === 1 && avant < 0 && new Date().getHours() >= 17))) return 'dernier'
  return avant < 0 ? 'sejour' : ''
}

function Billets({ resas, jaune }) {
  const [montre, setMontre] = useState(null)
  return <>
    {montre && <MonBillet r={montre} onClose={() => setMontre(null)} />}
    {resas.map(r => <li key={r.id}><span><b>{[r.heure, r.titre].filter(Boolean).join(' ')}</b><small>{[avantHeure(r) && `sois là à ${avantHeure(r)}`, r.lieu, r.place && `place ${r.place}`].filter(Boolean).join(', ')}</small></span>{(r.codes?.length > 0 || r.ref) && <button className={`q9-btn${jaune ? ' q9-jaune' : ''}`} onClick={() => setMontre(r)}>Mon billet</button>}</li>)}
  </>
}

function Veille({ trip, vid, setTab }) {
  const v = trip.voyageurs?.find(x => x.id === vid), jour = (v ? datesOf(v, trip) : tripDates(trip))[0], rdv = rdvDu(trip, jour), resas = resasDu(trip, jour, vid)
  const mien = trip.voyageurData?.[vid], valise = aEmporter(mien), manque = valise.filter(i => !i.done), taches = resteAFaire(trip, vid)
  return (
    <section className="q9-nuit q9-instant">
      <div className="q9-in">
        <h2>Tu pars demain</h2>
        <ul>
          {rdv && <li><span><b>Rendez-vous {rdv.heure && `à ${rdv.heure}`}</b>{rdv.lieu && <small>{rdv.lieu}</small>}</span></li>}
          <Billets resas={resas} jaune />
          {!rdv && !resas.length && <li><span><b>Personne n'a noté l'heure du départ</b><small>Ajoute ton billet ou un rendez-vous pour l'avoir sous la main demain.</small></span><button className="q9-btn q9-jaune" onClick={() => setTab('infos')}>Ouvrir les infos</button></li>}
          <li><span><b>{!valise.length ? ditBagages(mien, 'vide') : manque.length ? `${manque.length} affaire${pluriel(manque.length)} à mettre ${dansMesBagages(mien)}` : ditBagages(mien, 'prete')}</b>{manque.length > 0 && <small>{manque.slice(0, 4).map(i => i.text).join(', ')}{manque.length > 4 ? '…' : ''}</small>}</span>{(manque.length > 0 || !valise.length) && <button className="q9-btn q9-jaune" onClick={() => setTab('bagages')}>Finir mes bagages</button>}</li>
          {taches.length > 0 && <li><span><b>{taches.length} chose{pluriel(taches.length)} à faire avant de partir</b><small>{taches.slice(0, 3).map(t => t.texte).join(', ')}{taches.length > 3 ? '…' : ''}</small></span></li>}
        </ul>
      </div>
    </section>
  )
}

function Dernier({ trip, vid, onChange }) {
  const [tout, setTout] = useState(false)
  const v = trip.voyageurs?.find(x => x.id === vid), jour = (v ? datesOf(v, trip) : tripDates(trip)).at(-1), mien = trip.voyageurData?.[vid] || {}, fait = mien.retour || {}
  // Ce qui n'a pas été emporté ou a été consommé ne rentre pas
  const affaires = [...(mien.valise || []), ...(mien.sac || [])].filter(i => i.done && !i.consumed), lignes = [...TOUR.map((t, i) => ({ id: `tour${i}`, text: t })), ...affaires], reste = lignes.filter(i => !fait[i.id]).length
  const coche = (ids, on) => onChange(t => ({ voyageurData: { ...t.voyageurData, [vid]: { ...t.voyageurData?.[vid], retour: { ...t.voyageurData?.[vid]?.retour, ...Object.fromEntries(ids.map(id => [id, on])) } } } }))
  const resas = resasDu(trip, jour, vid).filter(r => r.type === 'transport')
  return (
    <section className="q9-soleil q9-instant">
      <div className="q9-in q9-duo q9-haut">
        <div>
          <h2>{jour === getTodayStr() ? 'On remballe' : 'Demain, on rentre'}</h2>
          <p>{reste ? `${reste === 1 ? 'Une' : enLettres(reste).replace(/^./, c => c.toUpperCase())} chose${pluriel(reste)} à vérifier avant de fermer la porte.` : 'Tout est vérifié, bon retour !'}</p>
          {resas.length > 0 && <ul><Billets resas={resas} /></ul>}
        </div>
        <div className="q9-carte">
          <h3>La valise du retour</h3>
          <div className="q9-retour">{(tout ? lignes : lignes.slice(0, 9)).map(i => <Coche key={i.id} on={!!fait[i.id]} onChange={on => coche([i.id], on)}>{i.text}</Coche>)}</div>
          <div className="q9-actions">
            {lignes.length > 9 && <button className="q9-lien" onClick={() => setTout(x => !x)}>{tout ? 'En montrer moins' : `Voir les ${lignes.length - 9} autres`}</button>}
            {affaires.some(i => !fait[i.id]) && <button className="q9-lien" onClick={() => coche(affaires.map(i => i.id), true)}>Toutes mes affaires y sont</button>}
          </div>
        </div>
      </div>
    </section>
  )
}

function Retour({ trip, vid, fini, photos, setTab, onPhotos, onBilan, onTicket }) {
  const { debts } = calcBalances(trip.expenses || [], trip.voyageurs || [], trip), dois = debts.filter(d => d.from.id === vid), attends = debts.filter(d => d.to.id === vid)
  const comptes = [...dois.map(d => `Tu dois ${prix(d.amount)} à ${d.to.name}`), ...attends.map(d => `${d.from.name} te doit ${prix(d.amount)}`)]
  return (
    <section className="q9-bleu q9-instant">
      <div className="q9-in">
        <h2>Bien rentré{trip.voyageurs?.length > 1 && fini ? 's' : ''} ?</h2>
        <ul>
          <li><span><b>{comptes.length ? 'Il reste des comptes à régler' : trip.expenses?.length ? 'Les comptes sont réglés pour toi' : 'Aucune dépense du groupe notée'}</b>{comptes.length > 0 && <small>{comptes.slice(0, 4).join('. ')}.</small>}</span>{!trip.closed || comptes.length > 0 ? <button className="q9-btn" onClick={() => setTab('budget')}>{comptes.length ? 'Régler' : 'Voir les comptes'}</button> : null}</li>
          {fini && <li><span><b>{photos.length ? `${photos.length} photo${pluriel(photos.length)} dans l'album` : 'L\'album est encore vide'}</b><small>Cinq photos au plus par journée, visibles par le groupe.</small></span><button className="q9-btn" onClick={onPhotos}>Ajouter mes photos</button></li>}
          {fini && onBilan && <li><span><b>Ton souvenir en image</b><small>Tes chiffres et ta photo, prêts pour une story.</small></span><button className="q9-btn" onClick={onBilan}>Le créer</button></li>}
          {fini && onTicket && <li><span><b>Le ticket de caisse du séjour</b><small>Ce que le groupe a dépensé, et qui doit combien.</small></span><button className="q9-btn" onClick={onTicket}>L'imprimer</button></li>}
        </ul>
      </div>
    </section>
  )
}

export function Moments(p) {
  const m = momentDe(p.trip, p.vid)
  return m === 'veille' ? <Veille {...p} /> : m === 'dernier' ? <Dernier {...p} /> : m === 'retour' ? <Retour {...p} /> : null
}

// ─── Mots ──────────────────────────────────────────────────────────────

function Ecrire({ trip, moi, onChange, onClose }) {
  const [texte, setTexte] = useState(trip.message?.texte || '')
  const enregistre = e => {
    e.preventDefault()
    const t = texte.trim()
    // Un nouveau texte est à relire par tout le monde
    if (t && t !== trip.message?.texte) onChange(() => ({ message: { texte: t, de: moi, le: Date.now(), lu: { [moi]: true } } }))
    onClose()
  }
  return (
    <Fenetre titre="Un mot pour tout le monde" onClose={onClose} fermer="Annuler">
      <form onSubmit={enregistre}>
        <div className="form-group"><label htmlFor="mot">Il reste affiché en haut du séjour.</label><textarea id="mot" rows={4} maxLength={400} value={texte} onChange={e => setTexte(e.target.value)} placeholder="Rendez-vous à 7 h devant la gare. Pensez à vos papiers !" /></div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={!texte.trim()}>Épingler</button>
      </form>
    </Fenetre>
  )
}

function Demander({ moi, onChange, onClose }) {
  const [question, setQuestion] = useState('')
  const [choix, setChoix] = useState(['', ''])
  const pleins = choix.map(c => c.trim()).filter((c, i, l) => c && l.findIndex(x => x.toLowerCase() === c.toLowerCase()) === i)
  const envoie = e => {
    e.preventDefault()
    if (!question.trim() || pleins.length < 2) return avertir('Il faut une question et deux réponses différentes')
    onChange(t => ({ sondages: [...(t.sondages || []), { id: genId('sond'), question: question.trim(), de: moi, choix: pleins.map(texte => ({ id: genId('ch'), texte })), votes: {} }] }))
    onClose()
  }
  return (
    <Fenetre titre="Demander au groupe" onClose={onClose} fermer="Annuler">
      <form onSubmit={envoie}>
        <div className="form-group"><label htmlFor="sond-q">La question</label><input id="sond-q" maxLength={100} value={question} onChange={e => setQuestion(e.target.value)} placeholder="On mange où samedi ?" /></div>
        <div className="form-group"><label htmlFor="sond-0">Les réponses</label>
          {choix.map((c, i) => <input key={i} id={`sond-${i}`} aria-label={`Réponse ${i + 1}`} style={{ marginBottom: 8 }} maxLength={60} value={c} onChange={e => setChoix(l => l.map((x, k) => (k === i ? e.target.value : x)))} placeholder={['Au refuge', 'À la maison'][i] || 'Une autre réponse'} />)}
          {choix.length < 6 && <button type="button" className="q9-lien" onClick={() => setChoix(l => [...l, ''])}>Ajouter une réponse</button>}</div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Poser la question</button>
      </form>
    </Fenetre>
  )
}

function Sondage({ q, gens, moi, chef, onChange }) {
  const maj = fn => onChange(t => ({ sondages: (t.sondages || []).map(x => (x.id === q.id ? { ...x, ...fn(x) } : x)) }))
  const la = Object.entries(q.votes || {}).filter(([v, c]) => c && gens.some(g => g.id === v)), max = Math.max(...q.choix.map(c => la.filter(([, x]) => x === c.id).length))
  const nom = v => (v === moi ? 'toi' : gens.find(g => g.id === v)?.name), gagne = q.choix.filter(c => la.filter(([, x]) => x === c.id).length === max)
  return (
    <div className="q9-carte q9-sondage">
      <h3 aria-level={2}>{q.question}</h3>
      <ul>{q.choix.map(c => {
        const pour = la.filter(([, x]) => x === c.id).map(([v]) => nom(v))
        return <li key={c.id}><button disabled={q.clos} aria-pressed={q.votes?.[moi] === c.id} onClick={() => maj(x => ({ votes: { ...x.votes, [moi]: x.votes?.[moi] === c.id ? null : c.id } }))}>
          <i style={{ width: `${gens.length ? pour.length / gens.length * 100 : 0}%` }} /><span><b>{c.texte}</b>{pour.length > 0 && <small>{pour.join(', ')}</small>}</span><b>{pour.length}</b></button></li>
      })}</ul>
      <p aria-live="polite">{q.clos ? (max && gagne.length === 1 ? `C'est décidé : ${gagne[0].texte}.` : 'Terminé, à égalité.') : la.length === gens.length ? 'Tout le monde a répondu.' : `${la.length} réponse${pluriel(la.length)} sur ${gens.length}.`}</p>
      {(chef || q.de === moi) && <p className="q9-outils"><button className="q9-lien" onClick={() => maj(x => ({ clos: !x.clos }))}>{q.clos ? 'Reprendre le vote' : 'Terminer'}</button><button className="q9-lien" onClick={() => annulable('Question supprimée', () => onChange(t => ({ sondages: t.sondages.filter(x => x.id !== q.id) })))}>Supprimer</button></p>}
    </div>
  )
}

// Le mot épinglé et les questions au groupe, en haut du séjour
export function Mots({ trip, moi, chef, onChange, onDates }) {
  const [ouvert, setOuvert] = useState(null)
  const gens = trip.voyageurs || [], m = OPTIONS.message && trip.message, questions = OPTIONS.sondage ? trip.sondages || [] : []
  if (gens.length < 2 && !m && !questions.length) return null
  const ecrit = OPTIONS.message && chef, demande = OPTIONS.sondage
  if (!m && !questions.length && !ecrit && !demande && !onDates) return null
  const vus = m ? gens.filter(v => m.lu?.[v.id]) : [], auteur = m && gens.find(v => v.id === m.de)
  return (
    <section className="q9-mots"><div className="q9-in">
      {m && <div className="q9-epingle">
        <p>{m.texte}</p>
        <small>{[auteur && (m.de === moi ? 'Écrit par toi' : `Écrit par ${auteur.name}`), gens.length > 1 && `lu par ${vus.length === gens.length ? 'tout le monde' : `${vus.length} sur ${gens.length}`}`].filter(Boolean).join(', ')}</small>
        <div className="q9-actions">
          {!m.lu?.[moi] && <button className="q9-btn q9-jaune" onClick={() => onChange(t => ({ message: { ...t.message, lu: { ...t.message?.lu, [moi]: true } } }))}>J'ai lu</button>}
          {chef && <><button className="q9-lien" onClick={() => setOuvert('mot')}>Changer</button><button className="q9-lien" onClick={() => annulable('Message enlevé', () => onChange(() => ({ message: null })))}>Enlever</button></>}
        </div>
      </div>}
      {questions.length > 0 && <div className="q9-sondages">{questions.map(q => <Sondage key={q.id} q={q} gens={gens} moi={moi} chef={chef} onChange={onChange} />)}</div>}
      {((ecrit && !m) || demande || onDates) && <div className="q9-actions q9-mots-plus">
        {ecrit && !m && <button className="q9-btn" onClick={() => setOuvert('mot')}>Épingler un message</button>}
        {demande && <button className="q9-btn" onClick={() => setOuvert('question')}>Poser une question au groupe</button>}
        {onDates && <button className="q9-btn" onClick={onDates}>Trouver une date ensemble</button>}
      </div>}
    </div>
      {ouvert === 'mot' && <Ecrire trip={trip} moi={moi} onChange={onChange} onClose={() => setOuvert(null)} />}
      {ouvert === 'question' && <Demander moi={moi} onChange={onChange} onClose={() => setOuvert(null)} />}
    </section>
  )
}

// Le ticket de caisse du séjour : les dépenses du groupe, le total, qui doit quoi. L'image se fait sur l'appareil.

// ─── ticketSejour ───────────────────────────────────────────────────────

const argent = n => n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, ' ')
const MAX = 10

export function lignesDuTicket(trip) {
  const l = (trip.expenses || []).filter(e => !e.settled && e.type !== 'perso' && parseFloat(e.amount) > 0), somme = x => x.reduce((s, e) => s + parseFloat(e.amount), 0)
  // Deux fois « Courses » : une seule ligne, « Courses ×2 »
  const groupes = [...l.reduce((m, e) => { const k = (e.label || 'Dépense').trim(), c = k.toLowerCase(), g = m.get(c) || { nom: k, n: 0, total: 0 }; g.n++; g.total += parseFloat(e.amount); return m.set(c, g) }, new Map()).values()].sort((a, b) => b.total - a.total)
  const vus = groupes.length > MAX ? groupes.slice(0, MAX - 1) : groupes, reste = groupes.slice(vus.length)
  const gens = trip.voyageurs || [], { balances, debts } = calcBalances(trip.expenses || [], gens, trip), total = somme(l)
  const faites = daysOf(trip).flatMap(d => d.activities || []).filter(a => !a.pour && !a.skipped), km = faites.reduce((s, a) => s + (parseFloat(a.distanceKm) || 0), 0), montee = faites.reduce((s, a) => s + (parseFloat(a.dplus) || 0), 0)
  return {
    achats: [...vus.map(g => [g.nom + (g.n > 1 ? ` ×${g.n}` : ''), argent(g.total)]), ...(reste.length ? [[`${reste.length} autres achats`, argent(reste.reduce((s, g) => s + g.total, 0))]] : [])],
    total: argent(total) + ' €', chacun: gens.length > 1 ? argent(total / gens.length) + ' €' : '',
    dettes: gens.length > 1 && total > 0 ? [...debts.map(d => [`${d.from.name} doit à ${d.to.name}`, argent(d.amount)]), ...gens.filter(v => !debts.some(d => d.from.id === v.id || d.to.id === v.id) && Math.abs(balances[v.id] || 0) <= .05).map(v => [v.name, 'à jour'])].slice(0, 12) : [],
    exploits: [km > 0 && ['Km parcourus', String(Math.round(km))], montee > 0 && ['Mètres de montée', String(Math.round(montee))], ['Activités', String(faites.length)], ['Fous rires', 'trop']].filter(Boolean),
  }
}


export async function imageTicket(trip) {
  await Promise.all([document.fonts.load("800 60px 'Big Shoulders Display'"), document.fonts.load('600 30px Figtree')]).catch(() => {})
  const t = lignesDuTicket(trip), W = 1080, X = 130, L = W - 2 * X, M = X + 56, D = X + L - 56, N = '#1d1838', titre = n => `800 ${n}px 'Big Shoulders Display', Impact, sans-serif`, texte = (g, n) => `${g} ${n}px Figtree, sans-serif`
  const blocs = [t.achats, t.dettes, t.exploits].filter(l => l.length), H = 330 + blocs.reduce((s, l) => s + l.length * 50 + 66, 0) + (t.chacun ? 200 : 136) + 330
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d')
  x.fillStyle = '#c93a1b'; x.fillRect(0, 0, W, H); x.fillStyle = N; x.fillRect(0, 0, W, 86)
  const bas = H - 70, dents = 20, pas = L / dents
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(X, 56); x.lineTo(X + L, 56); x.lineTo(X + L, bas); for (let i = 1; i <= dents; i++) x.lineTo(X + L - i * pas, bas + (i % 2 ? -22 : 0)); x.fill()
  x.fillStyle = N
  const coupe = (s, max) => { if (x.measureText(s).width <= max) return s; let r = s; while (r && x.measureText(r + '…').width > max) r = r.slice(0, -1); return r.trimEnd() + '…' }
  const centre = (s, y, police) => { x.font = police; x.textAlign = 'center'; x.fillText(coupe(s, L - 112), W / 2, y); x.textAlign = 'left' }
  const ligne = (a, b, y, police) => { x.font = police; const w = x.measureText(b).width; x.fillText(coupe(a, D - M - w - 30), M, y); x.textAlign = 'right'; x.fillText(b, D, y); x.textAlign = 'left' }
  const tirets = y => { x.strokeStyle = N; x.lineWidth = 3; x.setLineDash([12, 9]); x.beginPath(); x.moveTo(M, y); x.lineTo(D, y); x.stroke(); x.setLineDash([]) }
  centre('Wagon 9', 150, titre(84)); centre(trip.name, 204, texte(700, 34)); centre(plage(trip.startDate, trip.endDate), 250, texte(500, 30))
  let y = 290
  const bloc = l => { tirets(y); y += 58; l.forEach(([a, b]) => { ligne(a, b, y, texte(500, 32)); y += 50 }); y += 8 }
  if (t.achats.length) bloc(t.achats)
  tirets(y); y += 74; ligne('Total du groupe', t.total, y, titre(54)); y += 64
  if (t.chacun) { ligne('En moyenne par personne', t.chacun, y, titre(44)); y += 64 }
  y -= 22
  if (t.dettes.length) bloc(t.dettes)
  bloc(t.exploits)
  y += 8
  for (let i = 0, p = M; p < D - 12; i++) { const w = [6, 12, 9, 4, 15][i * 7 % 5]; x.fillRect(p, y, w, 110); p += w + [6, 9, 5][i % 3] }
  centre('Merci de votre visite, à bientôt sur le quai.', y + 160, texte(500, 28))
  return new Promise((oui, non) => c.toBlob(b => (b ? oui(b) : non(new Error('image'))), 'image/png'))
}

// ─── TicketSejour ──────────────────────────────────────────────────────

// Le ticket sort de la caisse, puis se partage ou s'enregistre
export function TicketSejour({ trip, onClose }) {
  const [image, setImage] = useState(null), [note, setNote] = useState(''), [t] = useState(() => lignesDuTicket(trip))
  useEffect(() => {
    let la = true, url
    imageTicket(trip).then(b => { if (la) { url = URL.createObjectURL(b); setImage({ b, url }) } }).catch(() => la && setNote("Le ticket n'a pas pu être imprimé. Réessaie."))
    return () => { la = false; if (url) URL.revokeObjectURL(url) }
  }, [])
  const fichier = () => new File([image.b], 'ticket-du-sejour.png', { type: 'image/png' })
  const enregistre = () => { Object.assign(document.createElement('a'), { href: image.url, download: 'ticket-du-sejour.png' }).click(); setNote('Ticket enregistré.') }
  const partage = () => navigator.share({ files: [fichier()] }).catch(e => { if (e.name !== 'AbortError') setNote("Le partage n'a pas marché. Enregistre le ticket, puis envoie-le.") })
  const peut = image && navigator.canShare?.({ files: [fichier()] })
  return (
    <Fenetre titre="Le ticket du séjour" onClose={onClose}>
      <div className="q9-caisse">{image ? <img src={image.url} alt={`Ticket de caisse. ${[...t.achats.map(l => l.join(' ')), `Total du groupe ${t.total}`, t.chacun && `En moyenne ${t.chacun} par personne`, ...t.dettes.map(l => l.join(' '))].filter(Boolean).join('. ')}`} /> : !note && <p role="status">La caisse imprime…</p>}</div>
      <div className="q9-actions q9-bilan-boutons">
        {peut && <button className="q9-btn q9-jaune" onClick={partage}>Partager</button>}
        <button className={`q9-btn${peut ? '' : ' q9-jaune'}`} disabled={!image} onClick={enregistre}>Enregistrer</button>
      </div>
      <p className="q9-bilan-note" role="status">{note}</p>
    </Fenetre>
  )
}
