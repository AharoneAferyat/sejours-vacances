import { auth } from '../firebase'
import { formatDate, genId, getDaysBetween } from '.'
import { ecart } from './texte'

// Sépare les adresses collées, même quand deux liens se touchent
export const liensDans = texte => {
  const t = texte.trim()
  const liens = t.match(/https?:\/\/(?:(?!https?:\/\/)\S)+/g)
  return liens || (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? ['https://' + t] : [])
}

const ERREURS = {
  LIMITE_JOUR: "Tu as utilisé toutes tes demandes à l'IA pour aujourd'hui (30). Reviens demain.",
  PAGE: "L'IA n'arrive pas à ouvrir cette page. Enlève le lien, puis colle le texte de la page ou une capture d'écran.",
  PAS_UN_SEJOUR: "Je n'ai pas trouvé de séjour ici. Vérifie le lien, ou colle le texte du programme.",
  RIEN: "Je n'ai rien trouvé de nouveau à ajouter. Vérifie le document, ou écris l'info à la main.",
  FICHIER: "Ce fichier ne passe pas. Essaie avec un PDF ou une capture d'écran.",
  TROP_LOURD: 'Ces fichiers sont trop lourds ensemble. Envoie-les en plusieurs fois.',
  LIEN: "Ce lien n'est pas complet. Copie l'adresse entière de la page.",
  TROP_LONG: 'Ce texte est trop long. Garde seulement le programme et les infos pratiques.',
  CONNEXION: 'Ta connexion a expiré. Recharge la page puis réessaie.',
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
  if (file.type === 'application/pdf') {
    if (file.size > MAX_OCTETS) throw new Error(`« ${file.name} » est trop lourd (4 Mo maximum). Fais plutôt une capture d'écran.`)
    return { nom: file.name, type: file.type, octets: file.size, data: await lireFichier(file) }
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
    return { nom: file.name || 'Capture', type: 'image/jpeg', octets: blob.size, data: await lireFichier(blob) }
  } catch { throw new Error(`« ${file.name || 'Ce fichier'} » ne passe pas. Essaie avec un PDF ou une capture d'écran.`) }
}

// Toutes les activités du séjour, étapes comprises. Leur rang sert de numéro pour l'IA.
const etapesDe = trip => (trip.destinations?.length ? trip.destinations : [trip])
export const activitesDe = trip => etapesDe(trip).flatMap(e => (e.days || []).flatMap(d => (d.activities || []).map(a => ({ ...a, date: d.date }))))

const bornes = trip => {
  const l = etapesDe(trip)
  return { startDate: l.map(e => e.startDate).filter(Boolean).sort()[0], endDate: l.map(e => e.endDate).filter(Boolean).sort().at(-1) }
}

const contexte = trip => ({
  nom: trip.name, lieu: etapesDe(trip).map(e => (trip.destinations?.length ? e.name : e.destination)).filter(Boolean).join(', '), debut: bornes(trip).startDate, fin: bornes(trip).endDate,
  activites: activitesDe(trip).slice(0, 150).map(a => [a.date, a.startTime, a.title].filter(Boolean).join(' ')),
  infos: (trip.infoBlocks || []).map(b => b.title),
})

// Sans `trip` : un nouveau séjour. Avec `trip` : seulement ce qu'il faut y ajouter.
export async function lireSejour({ liens = [], texte, debut, fichiers = [], trip }) {
  if (fichiers.reduce((n, f) => n + f.octets, 0) > MAX_OCTETS) throw new Error(ERREURS.TROP_LOURD)
  let r
  try {
    r = await fetch('/.netlify/functions/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser?.getIdToken()}` },
      body: JSON.stringify({ liens, texte, debut, fichiers: fichiers.map(({ type, data }) => ({ type, data })), sejour: trip && contexte(trip) }),
    }).then(x => x.json())
  } catch { r = {} }
  if (!r.ok) throw new Error(ERREURS[r.error] || "L'IA ne répond pas pour le moment. Réessaie dans une minute.")
  if (!trip) return r.sejour
  // Le numéro donné par l'IA devient l'identifiant de l'activité : le groupe peut modifier le planning entre-temps
  const connues = activitesDe(trip)
  return { ...r.ajout, activites: r.ajout.activites.map(a => ({ ...a, remplace: connues[a.remplace - 1]?.id || null })) }
}

export const ajouteJours = (date, n) => {
  const d = new Date(date + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const champs = a => ({
  emoji: a.emoji, title: a.titre, type: a.type, difficulty: a.difficulte, subtitle: a.resume, startTime: a.debut, endTime: a.fin,
  durationMin: a.dureeMin, distanceKm: a.distanceKm, dplus: a.dplus, desc: a.description, tip: a.conseil, gear: a.materiel, price: a.prix ? String(a.prix) : '',
})
const nouvelleActivite = a => ({ id: genId('act'), ...champs(a), features: [], links: [], notes: [], done: false })
const nouvelleInfo = b => ({ id: genId('info'), icon: b.icone, title: b.titre, content: b.contenu })
const objets = l => l.map(o => ({ id: genId('it'), text: o.texte, category: o.categorie, qty: 1, done: false }))

// Le séjour lu par l'IA, au format de Quai 9. `retire` : activités décochées ("jour-numéro")
export function construitSejour(s, { nom, debut, lien, retire = new Set() }) {
  const jours = Array.from({ length: s.nbJours }, (_, i) => {
    const date = ajouteJours(debut, i)
    const activites = s.jours.flatMap(j => (j.jour === i + 1 ? j.activites.filter(a => !retire.has(a)) : []))
    return {
      id: genId('day'), date, label: formatDate(date), type: i === 0 || i === s.nbJours - 1 ? 'voyage' : 'rando', validated: false,
      activities: activites.map(nouvelleActivite),
    }
  })
  const infos = s.infos.map(nouvelleInfo)
  if (lien) infos.push({ id: genId('info'), icon: '🗺', title: 'Page du séjour', content: lien })
  return {
    trip: {
      id: genId('trip'), name: nom.trim() || s.nom, subtitle: s.sousTitre, destination: s.ville || s.nom, accommodation: s.adresse, accommodationPhone: s.telephone,
      startDate: debut, endDate: ajouteJours(debut, s.nbJours - 1), color: '#185FA5', lat: null, lon: null, days: jours, infoBlocks: infos,
    },
    bagages: { valise: objets(s.valise), sac: objets(s.sac) },
  }
}

const loinDe = ({ startDate, endDate }, date) => (date < startDate ? ecart(date, startDate) : date > endDate ? ecart(endDate, date) : 0)
export const joursHors = (trip, date) => loinDe(bornes(trip), date)

// Range l'ajout dans le séjour et renvoie seulement ce qui change.
// `garde` : activités cochées. `budget` : '' (rien), 'perso' ou 'common'. `vid` : le voyageur qui ajoute.
export function ajouteAuSejour(trip, ajout, { garde, budget, vid }) {
  const multi = trip.destinations?.length > 0
  const etapes = etapesDe(trip).map(e => ({ ...e, days: (e.days || []).map(d => ({ ...d, activities: [...(d.activities || [])] })) }))
  const connues = activitesDe(trip), depenses = []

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
    let act = nouvelleActivite(a), rang = null
    const ancienne = a.remplace && connues.find(x => x.id === a.remplace)
    if (ancienne) {
      const { date, ...avant } = ancienne
      act = { ...avant, ...Object.fromEntries(Object.entries(champs(a)).filter(([, v]) => (Array.isArray(v) ? v.length : v))) }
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
    if (budget && a.prix) depenses.push({ id: genId('exp'), label: act.title, amount: a.prix, category: a.type === 'voyage' ? 'transport' : a.type === 'repas' ? 'repas' : 'activites', type: budget, payerId: vid, participants: [], dayId: jour.id, date: jour.date, createdAt: Date.now(), activityId: act.id })
  }

  const changes = { ...bornes({ destinations: etapes }), ...(multi ? { destinations: etapes } : { days: etapes[0].days }) }

  const infos = ajout.infos.map(nouvelleInfo)
  if (ajout.adresse && !etapes[0].accommodation) {
    const logement = { accommodation: ajout.adresse, accommodationPhone: etapes[0].accommodationPhone || ajout.telephone }
    if (multi) changes.destinations = etapes.map((e, i) => (i ? e : { ...e, ...logement }))
    else Object.assign(changes, logement)
  } else if (ajout.adresse && !etapes.some(e => e.accommodation === ajout.adresse)) infos.push(nouvelleInfo({ icone: '🏠', titre: 'Autre adresse', contenu: [ajout.adresse, ajout.telephone].filter(Boolean).join('\n') }))
  if (infos.length) changes.infoBlocks = [...(trip.infoBlocks || []), ...infos]

  const mien = trip.voyageurData?.[vid] || {}
  const sansDoublon = (deja = [], l) => [...deja, ...objets(l).filter(o => !deja.some(d => d.text?.toLowerCase() === o.text.toLowerCase()))]
  const perso = budget === 'perso' ? depenses : []
  if (vid && (ajout.valise.length || ajout.sac.length || perso.length)) {
    changes.voyageurData = { ...trip.voyageurData, [vid]: { ...mien, valise: sansDoublon(mien.valise, ajout.valise), sac: sansDoublon(mien.sac, ajout.sac), depenses: [...(mien.depenses || []), ...perso] } }
  }
  if (budget === 'common' && depenses.length) changes.expenses = [...(trip.expenses || []), ...depenses]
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
