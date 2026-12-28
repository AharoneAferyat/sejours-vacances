import lecteurUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import ouvrierUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { tauxDuJour, enEuros, enDevise } from './comptes'
import { sansDoublon } from '../ecrans/Bagage'
import { demandeIA, panneIA } from './ia'
import { genId, getTodayStr, ajouteJours, formatDate, getDaysBetween, jourSemaine, ecart } from './base'
import { etapesDe, bornes } from './actions'
import { MOI } from './sejour'
import { avertir } from './dire'
import { lesquels } from './pourQui'

// Les codes des billets (QR code, Aztec, PDF417…), lus sur l'appareil : rien n'est envoyé.
// On garde le dessin exact du code, case par case, pas une photo : { format, l, h, cases }.

// ─── codes ──────────────────────────────────────────────────────────────

const PAGES = 6
let pret = null
// Chargé seulement au premier billet : ces outils pèsent plus lourd que le reste du site
const lecteur = () => (pret ||= import('zxing-wasm/reader').then(m => { m.prepareZXingModule({ overrides: { locateFile: (f, base) => (f.endsWith('.wasm') ? lecteurUrl : base + f) } }); return m.readBarcodes }).catch(e => { pret = null; throw e }))

async function* images(file) {
  if (file.type !== 'application/pdf') {
    const img = await createImageBitmap(file), toile = document.createElement('canvas'), k = Math.min(1, 3000 / Math.max(img.width, img.height))
    toile.width = Math.round(img.width * k); toile.height = Math.round(img.height * k)
    const ctx = toile.getContext('2d', { willReadFrequently: true })
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, toile.width, toile.height); ctx.drawImage(img, 0, 0, toile.width, toile.height)
    return yield ctx.getImageData(0, 0, toile.width, toile.height)
  }
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.min.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = ouvrierUrl
  const tache = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }), pdf = await tache.promise
  try {
    for (let n = 1; n <= Math.min(PAGES, pdf.numPages); n++) {
      const page = await pdf.getPage(n), taille = page.getViewport({ scale: 1 })
      const vue = page.getViewport({ scale: Math.min(3, 2600 / Math.max(taille.width, taille.height)) }), toile = document.createElement('canvas')
      toile.width = Math.ceil(vue.width); toile.height = Math.ceil(vue.height)
      const ctx = toile.getContext('2d', { willReadFrequently: true })
      await page.render({ canvas: toile, canvasContext: ctx, viewport: vue, background: '#fff' }).promise
      yield ctx.getImageData(0, 0, toile.width, toile.height)
    }
  } finally { tache.destroy() }
}

// Un lien vers une appli ou une page d'aide n'est pas un billet
const PUB = /^https?:\/\/([^/]*\.)?(go\.link|app\.link|onelink\.me|page\.link|adj\.st|bit\.ly|apps\.apple\.com|itunes\.apple\.com|play\.google\.com|facebook\.com|instagram\.com)\//i

function dessin({ data, width, height }) {
  const octets = new Uint8Array(Math.ceil(width * height / 8))
  data.forEach((v, i) => { if (v < 128) octets[i >> 3] |= 128 >> (i & 7) })
  return { l: width, h: height, cases: btoa(String.fromCharCode(...octets)) }
}

// Renvoie les codes du fichier, dans l'ordre des pages. Une liste vide si on n'en trouve pas.
export async function lireCodes(file) {
  const lit = await lecteur(), trouves = new Map()
  for await (const image of images(file)) {
    const l = await lit(image, { tryHarder: true, maxNumberOfSymbols: 12 })
    for (const c of l.sort((a, b) => a.position.topLeft.y - b.position.topLeft.y)) {
      if (!c.isValid || !c.symbol?.width || c.symbol.width * c.symbol.height > 60000 || PUB.test(c.text) || trouves.has(c.text)) continue
      trouves.set(c.text, { format: c.format, texte: c.text.slice(0, 600), ...dessin(c.symbol) })
    }
  }
  return [...trouves.values()].slice(0, 10)
}

// Le tracé SVG d'un code : une barre par suite de cases noires
export function trace({ l, h, cases }) {
  const o = atob(cases), noir = i => o.charCodeAt(i >> 3) & (128 >> (i & 7))
  let d = ''
  for (let y = 0; y < h; y++) for (let x = 0; x < l;) {
    if (!noir(y * l + x)) { x++; continue }
    const x0 = x
    while (x < l && noir(y * l + x)) x++
    d += `M${x0} ${y}h${x - x0}v1H${x0}Z`
  }
  return d
}

// Relie les codes d'un document aux réservations que l'IA y a lues
export function relieCodes(reservations, codesParFichier) {
  const pris = new Set()
  const l = reservations.map(r => ({ ...r }))
  codesParFichier.forEach((codes, i) => {
    const siennes = l.filter(r => r.document === i + 1)
    if (!codes.length || !siennes.length) return
    const garde = c => { pris.add(c); const { texte, ...dessin } = c; return dessin }
    // La référence écrite dans le code désigne la bonne réservation ; sinon, l'ordre des pages
    const chiffres = t => (t || '').replace(/[^a-z0-9]/gi, '').toLowerCase()
    for (const r of siennes) {
      const sien = r.ref && codes.filter(c => !pris.has(c) && chiffres(r.ref).length > 4 && chiffres(c.texte).includes(chiffres(r.ref)))
      if (sien?.length && siennes.filter(x => chiffres(x.ref) === chiffres(r.ref)).length === 1) r.codes = sien.map(garde)
    }
    const reste = codes.filter(c => !pris.has(c)), sans = siennes.filter(r => !r.codes)
    if (sans.length === 1) { if (reste.length) sans[0].codes = reste.map(garde) } else sans.forEach((r, n) => { if (reste[n]) r.codes = [garde(reste[n])] })
  })
  return l
}

// ─── importSejour ───────────────────────────────────────────────────────

const ERREURS = {
  PAGE: "Ce site ne laisse pas l'IA ouvrir la page. Sur la page, sélectionne tout (Ctrl + A), copie, puis colle ici à la place du lien. Une capture d'écran ou un PDF marche aussi.",
  PAS_UN_SEJOUR: "Je n'ai pas trouvé de séjour ici. Vérifie le lien, ou colle le texte du programme.",
  RIEN: "Je n'ai rien trouvé de nouveau à ajouter. Vérifie le document, ou écris l'info à la main.",
  FICHIER: "Ce fichier ne passe pas. Essaie avec un PDF ou une capture d'écran.",
  TROP_LOURD: 'Ces fichiers sont trop lourds ensemble. Envoie-les en plusieurs fois.',
  LIEN: "Ce lien n'est pas complet. Copie l'adresse entière de la page.",
  TROP_LONG: 'Ce texte est trop long. Garde seulement le programme et les infos pratiques.',
}

const lireFichier = blob => new Promise((ok, ko) => {
  const r = new FileReader()
  r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1))
  r.onerror = ko
  r.readAsDataURL(blob)
})

export const MAX_FICHIERS = 6
const MAX_OCTETS = 4_200_000

// Un PDF part tel quel ; une photo est réduite pour partir vite, en restant lisible
export async function prepareFichier(file) {
  // Le QR code du billet est cherché en même temps, sur l'appareil. S'il n'y en a pas, on continue.
  const codes = lireCodes(file).catch(e => { console.warn('Codes :', e?.message || e); return [] })
  if (file.type === 'application/pdf') {
    if (file.size > MAX_OCTETS) throw new Error(`« ${file.name} » est trop lourd (4 Mo maximum). Fais plutôt une capture d'écran.`)
    return { nom: file.name, type: file.type, octets: file.size, data: await lireFichier(file), codes }
  }
  try {
    const img = await createImageBitmap(file)
    const k = Math.min(1, 1800 / Math.max(img.width, img.height))
    const toile = document.createElement('canvas')
    toile.width = Math.round(img.width * k); toile.height = Math.round(img.height * k)
    const ctx = toile.getContext('2d')
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, toile.width, toile.height)
    ctx.drawImage(img, 0, 0, toile.width, toile.height)
    const blob = await new Promise(ok => toile.toBlob(ok, 'image/jpeg', 0.82))
    return { nom: file.name || 'Capture', type: 'image/jpeg', octets: blob.size, data: await lireFichier(blob), codes }
  } catch { throw new Error(`« ${file.name || 'Ce fichier'} » ne passe pas. Essaie avec un PDF ou une capture d'écran.`) }
}

// Toutes les activités du séjour, étapes comprises. Leur rang sert de numéro pour l'IA.
export const activitesDe = trip => etapesDe(trip).flatMap(e => (e.days || []).flatMap(d => (d.activities || []).map(a => ({ ...a, date: d.date }))))

const contexte = (trip, vid) => ({
  nom: trip.name, lieu: etapesDe(trip).map(e => (trip.destinations?.length ? e.name : e.destination)).filter(Boolean).join(', '), debut: bornes(trip).startDate, fin: bornes(trip).endDate,
  activites: activitesDe(trip).slice(0, 150).map(a => [a.date, a.startTime, a.title].filter(Boolean).join(' ')),
  infos: (trip.infoBlocks || []).map(b => b.title),
  valise: (trip.voyageurData?.[vid]?.valise || []).map(i => i.text), sac: (trip.voyageurData?.[vid]?.sac || []).map(i => i.text),
})

// Un détail dans une monnaie qu'on ne sait pas convertir ne doit pas passer pour des euros
const sansPrix = noms => noms?.map(n => ({ ...n, montant: null }))

// Sans `trip` : un nouveau séjour. Avec `trip` : seulement ce qu'il faut y ajouter.
export async function lireSejour({ liens = [], texte, debut, fichiers = [], trip, vid }) {
  if (fichiers.reduce((n, f) => n + f.octets, 0) > MAX_OCTETS) throw new Error(ERREURS.TROP_LOURD)
  const r = await demandeIA('import', { liens, texte, debut, fichiers: fichiers.map(({ type, data }) => ({ type, data })), sejour: trip && contexte(trip, vid) })
  if (!r.ok) throw new Error(ERREURS[r.error] || panneIA(r.error))
  if (r.pagesFermees) avertir(`Je n'ai pas pu ouvrir ${r.pagesFermees.length > 1 ? 'certains liens' : 'le lien'}. J'ai utilisé le reste, vérifie qu'il ne manque rien.`)
  const lu = trip ? r.ajout : r.sejour
  if (fichiers.length && lu.reservations?.length) lu.reservations = relieCodes(lu.reservations, await Promise.all(fichiers.map(f => f.codes || [])))
  // Un prix écrit dans une autre monnaie est converti au taux du jour. Sans taux, la personne écrit le montant en euros.
  if (lu.depenses?.some(d => d.devise)) lu.depenses = await Promise.all(lu.depenses.map(async d => {
    if (!d.devise || !d.montant) return { ...d, devise: undefined, noms: sansPrix(d.noms) }
    const t = await tauxDuJour(d.devise, d.date)
    return t ? { ...d, montantDevise: d.montant, taux: t.taux, montant: enEuros(d.montant, t.taux), noms: d.noms?.map(n => ({ ...n, montant: n.montant && enEuros(n.montant, t.taux) })) } : { ...d, devise: undefined, montant: null, noms: sansPrix(d.noms), ecrit: enDevise(d.montant, d.devise) }
  }))
  // Dans le doute, un billet est pour moi et le reste pour le groupe
  lu.reservations = (lu.reservations || []).map(x => ({ ...x, pour: x.pour || (x.type === 'logement' ? 'groupe' : 'moi') }))
  // Une seule de chaque, valise et sac compris : l'IA répète parfois la même affaire avec d'autres mots
  const deja = trip ? contexte(trip, vid) : { valise: [], sac: [] }, notees = [...deja.valise, ...deja.sac]
  lu.sac = sansDoublon(lu.sac, notees, o => o.texte)
  lu.valise = sansDoublon(lu.valise, [...notees, ...lu.sac.map(o => o.texte)], o => o.texte)
  if (!trip) return r.sejour
  // Il n'y avait que des affaires déjà dans les bagages
  if (!lu.adresse && !lu.telephone && !['activites', 'valise', 'sac', 'infos', 'taches', 'reservations', 'depenses'].some(k => lu[k]?.length)) throw new Error(ERREURS.RIEN)
  // Le numéro donné par l'IA devient l'identifiant de l'activité : le groupe peut modifier le planning entre-temps
  const connues = activitesDe(trip)
  return { ...r.ajout, activites: r.ajout.activites.map(a => ({ ...a, remplace: connues[a.remplace - 1]?.id || null })) }
}


const champs = a => ({
  emoji: a.emoji, title: a.titre, type: a.type, difficulty: a.difficulte, subtitle: a.resume, startTime: a.debut, endTime: a.fin,
  durationMin: a.dureeMin, distanceKm: a.distanceKm, dplus: a.dplus, desc: a.description, tip: a.conseil, gear: a.materiel, price: a.prix ? String(a.prix) : '', ...(a.lieu && { lieu: a.lieu }),
})
// `vid` : mon voyageur, ou MOI tant que le séjour n'existe pas
const pourMoi = (a, vid) => (a.pour === 'moi' ? { pour: vid } : {})
const nouvelleActivite = a => ({ id: genId('act'), ...champs(a), features: [], links: [], notes: [], done: false })
const nouvelleInfo = b => ({ id: genId('info'), icon: b.icone, title: b.titre, content: b.contenu, ...(b.pour === 'moi' && { prive: true }) })
const objets = l => l.map(o => ({ id: genId('it'), text: o.texte, category: o.categorie, qty: 1, done: false }))

// Les départs à proposer autour de `date` : ceux écrits sur la page, sinon les prochains bons jours de la semaine
const joursDe = r => r.joursArrivee || [r.jourArrivee].filter(Boolean)
export const bonJour = (date, r) => !joursDe(r).length || joursDe(r).includes(jourSemaine(date).toLowerCase())
export const nomsJours = r => joursDe(r).map(j => `le ${j}`).join(' ou ')
export function departsPossibles(date, r) {
  const auj = getTodayStr(), ecrits = [...new Set([...(r.departs || []), r.debut])].filter(d => d && d >= auj).sort()
  const proches = (l, n) => [...l].sort((a, b) => Math.abs(ecart(date, a)) - Math.abs(ecart(date, b))).slice(0, n).sort()
  if (ecrits.length) return { ecrits: true, dates: date ? proches(ecrits, 4) : ecrits.slice(0, 4) }
  if (!date || !joursDe(r).length) return { dates: [] }
  const autour = Array.from({ length: 21 }, (_, i) => ajouteJours(date, i - 7)).filter(d => d >= auj && bonJour(d, r))
  return { dates: [...autour.filter(d => d < date).slice(-1), ...autour.filter(d => d >= date).slice(0, 3)] }
}

// Un programme commence rarement le jour où l'on arrive. `date` : celle donnée par la personne.
// On prend le départ qui suit, les jours d'avant restent libres, et on demande de confirmer si la date n'est pas la sienne.
export const joursAvant = (date, debut) => (date && ecart(date, debut) > 0 && ecart(date, debut) <= 21 ? { date, lieu: '' } : null)
export function caleProgramme(date, r) {
  const { dates } = departsPossibles(date, r)
  const debut = (date && dates.find(d => d >= date)) || (date ? dates.at(-1) : dates[0]) || date || ''
  return { debut, avant: debut ? joursAvant(date, debut) : null, sur: !dates.length || dates.includes(date) }
}

// ─── Dépenses lues dans les billets et les factures ───────────────────────────
export const montantDe = v => Math.round((parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')) || 0) * 100) / 100
const motsDe = t => (t || '').toLowerCase().match(/[\p{L}\d]{4,}/gu) || []
const depensesDe = (trip, vid) => [...(trip.expenses || []).filter(e => !e.settled), ...(trip.voyageurData?.[vid]?.depenses || [])]

// Prêtes à relire. Celle qui est déjà dans le budget reste visible, mais décochée, comme celle d'une date très loin du séjour.
export function depensesALire(lu, trip, vid) {
  // Si l'IA n'a donné que le prix d'une activité à ajouter, on part de là
  const lues = lu.depenses?.length || !trip ? lu.depenses || [] : lu.activites.filter(a => a.prix > 0).map(a => ({ titre: a.titre, montant: a.prix, categorie: { voyage: 'transport', repas: 'repas' }[a.type] || 'activites', date: a.date, ref: '' }))
  const libres = trip ? depensesDe(trip, vid) : []
  return lues.map(d => {
    const i = !d.montant ? -1 : libres.findIndex(e => (d.devise ? e.devise === d.devise && e.montantDevise === d.montantDevise : Math.abs(montantDe(e.amount) - d.montant) < 0.01) && ((d.ref && e.ref === d.ref) || (d.date && e.date === d.date) || motsDe(e.label).some(m => motsDe(d.titre).includes(m))))
    if (i >= 0) libres.splice(i, 1) // deux billets au même prix : une seule dépense connue n'en cache qu'un
    const qui = lesquels({ ...d, pour: d.pour === 'groupe' ? 'common' : 'perso' }, trip?.voyageurs, vid)
    return { ...d, ...qui, ...ecritParts(qui, d.montant), garde: i < 0 && !(trip && d.date && joursHors(trip, d.date) > 7), deja: i >= 0 }
  })
}
export const ecrit = n => (!n ? '' : (Number.isInteger(n) ? String(n) : n.toFixed(2)).replace('.', ','))
// Avec un montant par personne, le total est leur somme
export const sommeParts = p => Math.round(Object.values(p || {}).reduce((s, v) => s + montantDe(v), 0) * 100) / 100
export const ecritParts = ({ parts }, montant) => ({ parts: parts && Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, ecrit(v)])), montant: ecrit(parts ? sommeParts(parts) : montant) })
export const aCompter = l => (l || []).filter(d => d.garde && d.titre.trim() && montantDe(d.montant) > 0)
const noteDepenses = (l, jours, vid) => aCompter(l).map(d => {
  const jour = jours.find(j => j.date === d.date)
  const certains = d.pour === 'certains', parts = certains && d.parts && Object.fromEntries(Object.entries(d.parts).map(([k, v]) => [k, montantDe(v)]).filter(([, v]) => v > 0))
  return { id: genId('exp'), label: d.titre.trim(), amount: montantDe(d.montant), category: d.categorie, type: d.pour === 'perso' ? 'perso' : 'common', payerId: (d.pour !== 'perso' && d.payeur) || vid, participants: parts ? Object.keys(parts) : certains ? d.gens : [], ...(parts && { parts }), ...(d.devise && { devise: d.devise, montantDevise: d.montantDevise, taux: d.taux }), dayId: jour?.id || '', date: d.date || '', ref: d.ref || '', createdAt: Date.now(), activityId: jour?.activities.find(a => montantDe(a.price) === montantDe(d.montant))?.id || '' }
})

// `avant`, `apres` : { date, lieu } si la personne arrive plus tôt ou repart plus tard. Avec un lieu, c'est une étape à part.
// Dans `s.jours`, le jour 1 est le début du programme : la veille est le jour 0.
// Le séjour lu par l'IA, au format de Wagon 9.
export function construitSejour(s, { nom, debut, lien, avant, apres }) {
  const fin = ajouteJours(debut, s.nbJours - 1), n0 = avant ? ecart(avant.date, debut) : 0, n1 = apres ? ecart(fin, apres.date) : 0
  const tous = Array.from({ length: n0 + s.nbJours + n1 }, (_, k) => {
    const i = k - n0, date = ajouteJours(debut, i)
    const activites = s.jours.flatMap(j => (j.jour === i + 1 ? j.activites : []))
    return {
      id: genId('day'), date, label: formatDate(date), type: k === 0 || k === n0 + s.nbJours + n1 - 1 ? 'voyage' : 'rando', validated: false,
      activities: activites.map(a => ({ ...nouvelleActivite(a), ...pourMoi(a, MOI) })),
    }
  })
  const infos = s.infos.map(nouvelleInfo)
  if (lien) infos.push({ id: genId('info'), icon: '🗺', title: 'Page du séjour', content: lien })
  const lieuA = n0 > 0 && avant.lieu.trim(), lieuB = n1 > 0 && apres.lieu.trim()
  const jours = tous.slice(lieuA ? n0 : 0, lieuB ? n0 + s.nbJours : undefined)
  const etape = (name, days, color, plus) => ({ id: genId('dest'), name, startDate: days[0].date, endDate: days.at(-1).date, color, lat: null, lon: null, headerPhoto: null, accommodation: '', accommodationPhone: '', days, ...plus })
  const etapes = lieuA || lieuB ? {
    destinations: [
      lieuA && etape(lieuA, tous.slice(0, n0), '#BA7517'),
      etape(s.ville || s.nom, jours, '#185FA5', { accommodation: s.adresse, accommodationPhone: s.telephone }),
      lieuB && etape(lieuB, tous.slice(n0 + s.nbJours), '#7C3AED'),
    ].filter(Boolean),
  } : {}
  // Le voyageur n'existe pas encore : addTrip met son nom sur ce qui est payé pour le groupe
  const depenses = noteDepenses(s.depenses, tous, '')
  return {
    trip: {
      id: genId('trip'), name: nom.trim() || s.nom, subtitle: s.sousTitre, destination: s.ville || s.nom, accommodation: s.adresse, accommodationPhone: s.telephone,
      startDate: tous[0].date, endDate: tous.at(-1).date, color: '#185FA5', lat: null, lon: null, days: jours, infoBlocks: infos, taches: (s.taches || []).map(nouvelleTache(debut)), resas: (s.reservations || []).map(nouvelleResa(MOI)), expenses: depenses.filter(e => e.type === 'common'), ...etapes,
    },
    bagages: { valise: objets(s.valise), sac: objets(s.sac), depenses: depenses.filter(e => e.type === 'perso') },
  }
}

// Une date écrite, sinon un délai avant le départ
const nouvelleTache = depart => t => ({ id: genId('tache'), texte: t.texte, vid: t.chacun ? 'chacun' : '', pour: t.pour || (t.joursAvant && depart ? ajouteJours(depart, -t.joursAvant) : ''), fait: false })
const nouvelleResa = vid => r => ({ id: genId('resa'), type: r.type, titre: r.titre, ref: r.ref, date: r.date || '', heure: r.heure, lieu: r.lieu, note: r.note, lien: '', vid: r.pour === 'moi' ? vid : '', ...(r.pour === 'moi' && { prive: true }), place: r.place || '', ligne: r.ligne || '', avance: r.avance || '', codes: r.codes || [] })

const loinDe = ({ startDate, endDate }, date) => (date < startDate ? ecart(date, startDate) : date > endDate ? ecart(endDate, date) : 0)
export const joursHors = (trip, date) => loinDe(bornes(trip), date)

// Range l'ajout dans le séjour et renvoie seulement ce qui change.
// `garde` : activités cochées. `ajout.depenses` : relues par la personne. `vid` : le voyageur qui ajoute.
export function ajouteAuSejour(trip, ajout, { garde, vid }) {
  const multi = trip.destinations?.length > 0
  const etapes = etapesDe(trip).map(e => ({ ...e, days: (e.days || []).map(d => ({ ...d, activities: [...(d.activities || [])] })) }))
  const connues = activitesDe(trip)

  for (const a of ajout.activites.filter(x => garde.has(x))) {
    // Un billet la veille du départ : on ajoute les jours manquants à l'étape la plus proche
    let etape = etapes.find(e => e.days.some(d => d.date === a.date))
    if (!etape) {
      etape = [...etapes].sort((x, y) => loinDe(x, a.date) - loinDe(y, a.date))[0]
      const dates = new Set(etape.days.map(d => d.date))
      etape.startDate = a.date < etape.startDate ? a.date : etape.startDate
      etape.endDate = a.date > etape.endDate ? a.date : etape.endDate
      for (const date of getDaysBetween(etape.startDate, etape.endDate)) if (!dates.has(date)) etape.days.push({ id: genId('day'), date, label: formatDate(date), type: 'voyage', validated: false, activities: [] })
      etape.days.sort((x, y) => x.date.localeCompare(y.date))
    }
    let act = { ...nouvelleActivite(a), ...pourMoi(a, vid) }, rang = null
    const ancienne = a.remplace && connues.find(x => x.id === a.remplace)
    if (ancienne) {
      const { date, ...avant } = ancienne
      act = { ...avant, ...Object.fromEntries(Object.entries(champs(a)).filter(([, v]) => (Array.isArray(v) ? v.length : v))), ...pourMoi(a, vid) }
      for (const d of etapes.flatMap(e => e.days)) {
        const i = d.activities.findIndex(x => x.id === avant.id)
        if (i >= 0) { d.activities.splice(i, 1); rang = i }
      }
    }
    const jour = etape.days.find(d => d.date === a.date)
    // Une activité mise à jour garde sa place, sauf si la nouvelle heure la contredit
    const bonOrdre = rang === null || !act.startTime || jour.activities.every((x, i) => !x.startTime || (i < rang ? x.startTime <= act.startTime : x.startTime >= act.startTime))
    const place = ancienne?.date === a.date && bonOrdre ? rang : act.startTime ? jour.activities.findIndex(x => x.startTime && x.startTime > act.startTime) : -1
    jour.activities.splice(place < 0 ? jour.activities.length : place, 0, act)
  }

  const changes = { ...bornes({ destinations: etapes }), ...(multi ? { destinations: etapes } : { days: etapes[0].days }) }

  const infos = ajout.infos.map(nouvelleInfo)
  if (ajout.adresse && !etapes[0].accommodation) {
    const logement = { accommodation: ajout.adresse, accommodationPhone: etapes[0].accommodationPhone || ajout.telephone }
    if (multi) changes.destinations = etapes.map((e, i) => (i ? e : { ...e, ...logement }))
    else Object.assign(changes, logement)
  } else if (ajout.adresse && !etapes.some(e => e.accommodation === ajout.adresse)) infos.push(nouvelleInfo({ icone: '🏠', titre: 'Autre adresse', contenu: [ajout.adresse, ajout.telephone].filter(Boolean).join('\n') }))
  if (infos.length) changes.infoBlocks = [...(trip.infoBlocks || []), ...infos]

  const taches = sansDoublon(ajout.taches, (trip.taches || []).map(t => t.texte), t => t.texte).map(nouvelleTache(bornes(trip).startDate))
  if (taches.length) changes.taches = [...(trip.taches || []), ...taches]
  // Le même billet donné deux fois met à jour la réservation au lieu d'en créer une autre
  const resas = [...(trip.resas || [])]
  for (const r of (ajout.reservations || []).map(nouvelleResa(vid))) {
    const i = r.ref ? resas.findIndex(x => x.ref === r.ref && (x.titre.toLowerCase() === r.titre.toLowerCase() || (r.date && x.date === r.date))) : -1
    if (i < 0) resas.push(r); else resas[i] = { ...resas[i], ...Object.fromEntries(Object.entries(r).filter(([k, v]) => (Array.isArray(v) ? v.length : v) && k !== 'id')) }
  }
  if (ajout.reservations?.length) changes.resas = resas

  const mien = trip.voyageurData?.[vid] || {}
  // La liste a pu changer pendant la relecture
  const notees = [...(mien.valise || []), ...(mien.sac || [])].map(i => i.text), complete = (deja = [], l) => [...deja, ...objets(sansDoublon(l, notees, o => o.texte))]
  const depenses = noteDepenses(ajout.depenses, etapes.flatMap(e => e.days), vid), perso = depenses.filter(e => e.type === 'perso'), communes = depenses.filter(e => e.type === 'common')
  if (vid && (ajout.valise.length || ajout.sac.length || perso.length)) {
    changes.voyageurData = { ...trip.voyageurData, [vid]: { ...mien, valise: complete(mien.valise, ajout.valise), sac: complete(mien.sac, ajout.sac), depenses: [...(mien.depenses || []), ...perso] } }
  }
  if (communes.length) changes.expenses = [...(trip.expenses || []), ...communes]
  return changes
}

// Plusieurs pages lues en même temps, pour les comparer
export async function lirePistes(liens) {
  const lus = await Promise.allSettled(liens.slice(0, 5).map(lien => lireSejour({ liens: [lien] })))
  const rates = lus.filter(r => r.status === 'rejected')
  return {
    pistes: lus.flatMap((r, i) => (r.status === 'fulfilled' ? [{ id: genId('piste'), lien: liens[i], sejour: r.value }] : [])),
    erreur: rates.length ? (rates.length < lus.length ? `${rates.length} page${rates.length > 1 ? 's n\'ont' : ' n\'a'} pas pu être lue${rates.length > 1 ? 's' : ''}. ` : '') + rates[0].reason.message : '',
  }
}

// Un séjour encore à choisir : pas de dates, seulement des pistes et des votes
export const sejourAComparer = pistes => ({ id: genId('trip'), name: 'Où on part ?', subtitle: '', destination: '', accommodation: '', accommodationPhone: '', startDate: '', endDate: '', color: '#185FA5', lat: null, lon: null, days: [], infoBlocks: [], options: pistes, votes: {} })
