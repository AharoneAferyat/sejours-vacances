// « Chercher dans tout le séjour » : tout se passe sur l'appareil, sans l'IA, même sans réseau.
// On ne trouve que ce que la personne voit déjà dans les écrans.
import { rangeResas } from './resas'
import { cuisiniers, enListe, nomMoment } from './repas'
import { nomSens } from './voitures'
import { jourCourt } from './texte'

const plat = t => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/[’']/g, ' ')
const euros = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })
const court = (t, n = 110) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t)

function tout(trip, moi) {
  const gens = trip.voyageurs || [], nom = id => gens.find(v => v.id === id)?.name || '', mien = trip.voyageurData?.[moi] || {}
  const etapes = trip.destinations?.length ? trip.destinations : [trip]
  const l = []
  const pose = (groupe, tab, id, titre, detail, plus = {}, ...caches) => titre && l.push({ cle: `${groupe}-${id}`, groupe, tab, id, titre: String(titre), detail: detail || '', ...plus, foin: plat([titre, detail, ...caches].filter(Boolean).join(' ')) })
  etapes.forEach((e, i) => {
    if (e.accommodation) pose('Infos', 'infos', `logement${i}`, e.accommodation, 'Le logement', { copie: e.accommodation, etape: i }, 'hôtel adresse', e.accommodationPhone, etapes.length > 1 && e.name)
    if (e.accommodationPhone) pose('Infos', 'infos', `tel${i}`, e.accommodationPhone, 'Téléphone du logement', { copie: e.accommodationPhone, etape: i })
    ;(e.days || []).forEach(d => (d.activities || []).forEach(a => pose('Planning', 'planning', a.id, a.title, [d.date && jourCourt(d.date), a.startTime, a.lieu, a.pour && a.pour !== moi && `pour ${nom(a.pour)}`].filter(Boolean).join(', '), { jour: d.id, pour: a.pour, ...(a.lieu && { copie: a.lieu }) },
      a.subtitle, a.desc, a.tip, ...(a.gear || []), ...(a.notes || []).map(n => n.texte))))
  })
  rangeResas(trip.resas || []).forEach(r => pose('Billets', 'infos', r.id, r.titre, [r.ref, r.date && jourCourt(r.date), r.heure, r.place, r.lieu].filter(Boolean).join(', '), { copie: r.ref || r.lieu }, r.ligne, r.note, 'billet réservation référence'))
  ;(trip.infoBlocks || []).forEach(b => pose('Infos', 'infos', b.id, b.title, '', { texte: (b.content || '').replace(/\*\*/g, '') }, b.content))
  ;[...(trip.expenses || []).filter(e => !e.settled), ...(mien.depenses || [])].forEach(e => pose('Budget', 'budget', e.id, e.label, [euros(parseFloat(e.amount) || 0), e.type === 'perso' ? 'pour toi seul' : nom(e.payerId) && `payé par ${nom(e.payerId)}`, e.date && jourCourt(e.date)].filter(Boolean).join(', ')))
  ;[['valise', 'Dans ta valise'], ['sac', 'Dans ton sac à dos']].forEach(([k, ou]) => (mien[k] || []).forEach(i => pose('Bagages', 'bagages', i.id, i.text, i.done ? `${ou}, déjà prêt` : `${ou}, à mettre`)))
  ;(trip.partage || []).forEach(o => pose('Bagages', 'bagages', o.id, o.text, nom(o.vid) ? `Pour le groupe, ${o.vid === moi ? 'tu l\'apportes' : `${nom(o.vid)} l'apporte`}` : 'Pour le groupe, personne pour l\'instant'))
  ;(trip.courses || []).forEach(c => pose('Bagages', 'bagages', c.id, c.texte, c.pris ? 'Dans les courses, déjà pris' : 'Dans les courses, à acheter'))
  ;(trip.repas || []).forEach(r => pose('Repas', 'planning', r.id, r.plat || 'Repas à décider', [nomMoment(r), enListe(cuisiniers(trip, r, moi)) && `par ${enListe(cuisiniers(trip, r, moi))}`].filter(Boolean).join(', '), {}, r.ingredients, 'repas cuisine dîner'))
  ;(trip.voitures || []).forEach(v => pose('Voitures', 'infos', v.id, v.vid === moi ? 'Ta voiture' : `La voiture de ${nom(v.vid)}`, [nomSens(v.sens), v.date && jourCourt(v.date), v.heure, v.lieu].filter(Boolean).join(', '), v.lieu ? { copie: v.lieu } : {}, ...(v.passagers || []).flatMap(p => [nom(p.vid), p.ou]), 'covoiturage'))
  ;(trip.corvees?.tours || []).forEach(t => pose('Corvées', 'planning', t.id, trip.corvees.liste?.find(c => c.id === t.corvee)?.nom, [t.vid === moi ? 'Toi' : nom(t.vid), jourCourt(t.date)].filter(Boolean).join(', '), {}, 'corvée'))
  ;(trip.taches || []).forEach(t => pose('À faire', 'dashboard', t.id, t.texte, t.vid === 'chacun' ? 'Chacun doit le faire' : nom(t.vid)))
  return l
}

// Le bout de texte autour du mot trouvé
function extrait(texte, mots) {
  const lignes = texte.split('\n').map(x => x.trim()).filter(Boolean)
  return court(lignes.find(x => mots.some(m => plat(x).includes(m))) || lignes[0] || '')
}

export function cherche(trip, moi, question, max = 30) {
  const mots = plat(question).split(/\s+/).filter(Boolean)
  if (mots.join('').length < 2) return []
  const note = x => { const t = plat(x.titre); return (t.startsWith(mots[0]) ? 0 : mots.every(m => t.includes(m)) ? 1 : 2) }
  return tout(trip, moi).filter(x => mots.every(m => x.foin.includes(m))).map((x, i) => [note(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, max)
    .map(([, , x]) => ({ ...x, detail: x.texte ? extrait(x.texte, mots) : court(x.detail) }))
}

// Va jusqu'à la ligne trouvée, une fois son écran affiché, et la montre un instant
export function montreLigne(id, essais = 14) {
  const e = document.querySelector(`[data-ligne="${CSS.escape(id)}"]`)
  if (!e || !e.getClientRects().length) return essais > 0 && setTimeout(() => montreLigne(id, essais - 1), 120)
  const calme = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  e.scrollIntoView({ behavior: calme ? 'auto' : 'smooth', block: 'center' })
  e.classList.add('q9-trouve')
  setTimeout(() => e.classList.remove('q9-trouve'), 3200)
}
