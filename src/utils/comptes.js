import { datesOf, nights, daysOf, meConcerne, sharesOf } from './sejour'
import { lis, retiens } from './base'

// Le budget prévu : trip.prevu = { poste: { m: montant, par: 'personne' | 'groupe' | 'jour' } }

// ─── prevu ──────────────────────────────────────────────────────────────

// Chaque poste regroupe les catégories des dépenses, pour comparer ce qui est prévu et ce qui est payé
export const POSTES = [
  ['transport', 'Le trajet', 'personne', ['transport']], ['hebergement', 'Le logement', 'groupe', ['hebergement']], ['repas', 'Les repas', 'jour', ['repas', 'courses']],
  ['activites', 'Les activités', 'personne', ['activites']], ['autre', 'Le reste', 'personne', ['autre']],
]
export const PAR = [['personne', 'Par personne'], ['groupe', 'Pour tout le groupe'], ['jour', 'Par jour et par personne']]
const nb = v => Math.max(0, parseFloat(v) || 0)

// Ce que chaque poste coûte à une personne : le logement suit ses nuits, les repas suivent ses jours
export function prevuDe(trip, vid) {
  const gens = trip.voyageurs || [], v = gens.find(x => x.id === vid), jours = Math.max(1, v ? datesOf(v, trip).length : 1)
  const l = POSTES.map(([id, , defaut]) => {
    const p = trip.prevu?.[id], m = nb(p?.m), par = p?.par || defaut
    if (!m) return [id, 0]
    if (par === 'jour') return [id, m * jours]
    if (par !== 'groupe') return [id, m]
    return [id, id === 'hebergement' && v ? m * nights(v, trip) / gens.reduce((s, x) => s + nights(x, trip), 0) : m / Math.max(1, gens.length)]
  })
  return { postes: Object.fromEntries(l), total: Math.round(l.reduce((s, [, n]) => s + n, 0) * 100) / 100 }
}
// Ce qui est déjà noté dans les dépenses, pour cette personne
export function notePar(trip, vid) {
  const l = [...(trip.voyageurData?.[vid]?.depenses || []).map(e => [e.category, parseFloat(e.amount) || 0]), ...(trip.expenses || []).filter(e => !e.settled).map(e => [e.category, sharesOf(e, trip.voyageurs || [], trip).find(p => p.id === vid)?.amount || 0])]
  return Object.fromEntries(POSTES.map(([id, , , cats]) => [id, l.filter(([c]) => cats.includes(c || 'autre')).reduce((s, [, n]) => s + n, 0)]))
}
// Les prix déjà écrits dans le planning, pour moi
export const prixPlanning = (trip, vid) => Math.round(daysOf(trip).flatMap(d => d.activities || []).filter(a => !a.skipped && meConcerne(a, vid)).reduce((s, a) => s + (parseFloat(a.price) || 0), 0))

// ─── paiement ───────────────────────────────────────────────────────────

// Comment rembourser quelqu'un : un lien de paiement ou un IBAN, rangés dans son compte (users/{uid}.paiement).
// Lu aussi par le serveur (netlify/functions/paiement.mjs), qui ne le donne qu'à la personne qui doit de l'argent.
const LONGUEUR = { FR: 27, BE: 16, CH: 21, LU: 20, DE: 22, ES: 24, IT: 27, PT: 25, NL: 18, GB: 22, MC: 27, IE: 22, AT: 20 }
export const colleIban = t => (t || '').replace(/[\s.-]/g, '').toUpperCase()
export const bonIban = t => {
  const i = colleIban(t)
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(i) || (LONGUEUR[i.slice(0, 2)] && LONGUEUR[i.slice(0, 2)] !== i.length)) return false
  let r = 0
  for (const c of (i.slice(4) + i.slice(0, 4)).replace(/[A-Z]/g, l => l.charCodeAt(0) - 55)) r = (r * 10 + +c) % 97
  return r === 1
}
export const ecritIban = t => colleIban(t).replace(/(.{4})(?=.)/g, '$1 ')

// Seulement une adresse web sûre, écrite en entier ou non (« paypal.me/nom »)
export function bonLien(t) {
  const brut = (t || '').trim()
  if (!brut) return ''
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(brut) ? brut : `https://${brut}`)
    return u.protocol === 'https:' && /^[a-z\d-]+(\.[a-z\d-]+)+$/i.test(u.hostname) && !u.username && !u.password && !u.port && u.href.length <= 300 ? u.href : ''
  } catch { return '' }
}
export const siteDe = lien => { try { return new URL(lien).hostname.replace(/^www\./, '') } catch { return '' } }
// PayPal accepte la somme au bout du lien : il n'y a plus qu'à valider
export function lienAvecSomme(lien, somme) {
  const u = new URL(lien)
  return /^(www\.)?paypal\.me$/.test(u.hostname) && /^\/[\w.-]+\/?$/.test(u.pathname) ? `https://paypal.me${u.pathname.replace(/\/$/, '')}/${somme.toFixed(2)}EUR` : lien
}
export const triPaiement = p => ({ lien: bonLien(p?.lien), iban: bonIban(p?.iban) ? colleIban(p.iban) : '', nom: String(p?.nom || '').trim().slice(0, 70) })

// Les autres monnaies. Le budget reste en euros : `amount` et `parts` sont toujours en euros, donc aucun calcul ne change.
// Une dépense payée ailleurs garde en plus : `devise`, `montantDevise`, `partsDevise` (si montants par personne) et `taux` (ce que vaut 1 €).

// ─── devises ────────────────────────────────────────────────────────────

export const DEVISES = [
  ['EUR', 'Euro', '€'], ['GBP', 'Livre sterling', '£'], ['CHF', 'Franc suisse', 'CHF'], ['USD', 'Dollar américain', '$ US'], ['CAD', 'Dollar canadien', '$ CA'],
  ['MAD', 'Dirham marocain', 'MAD'], ['TND', 'Dinar tunisien', 'TND'], ['DZD', 'Dinar algérien', 'DZD'], ['EGP', 'Livre égyptienne', 'EGP'], ['TRY', 'Livre turque', '₺'],
  ['CZK', 'Couronne tchèque', 'Kč'], ['PLN', 'Zloty polonais', 'zł'], ['HUF', 'Forint hongrois', 'Ft'], ['RON', 'Leu roumain', 'lei'], ['RSD', 'Dinar serbe', 'RSD'], ['ALL', 'Lek albanais', 'ALL'],
  ['SEK', 'Couronne suédoise', 'kr SE'], ['NOK', 'Couronne norvégienne', 'kr NO'], ['DKK', 'Couronne danoise', 'kr DK'], ['ISK', 'Couronne islandaise', 'kr IS'],
  ['JPY', 'Yen japonais', '¥'], ['KRW', 'Won sud-coréen', '₩'], ['CNY', 'Yuan chinois', 'CNY'], ['HKD', 'Dollar de Hong Kong', 'HKD'], ['TWD', 'Dollar taïwanais', 'TWD'],
  ['THB', 'Baht thaïlandais', '฿'], ['VND', 'Dong vietnamien', '₫'], ['IDR', 'Roupie indonésienne', 'IDR'], ['MYR', 'Ringgit malaisien', 'MYR'], ['SGD', 'Dollar de Singapour', 'SGD'], ['PHP', 'Peso philippin', 'PHP'],
  ['INR', 'Roupie indienne', '₹'], ['LKR', 'Roupie du Sri Lanka', 'LKR'], ['AED', 'Dirham des Émirats', 'AED'], ['ILS', 'Shekel israélien', '₪'], ['JOD', 'Dinar jordanien', 'JOD'],
  ['AUD', 'Dollar australien', '$ AU'], ['NZD', 'Dollar néo-zélandais', '$ NZ'], ['MXN', 'Peso mexicain', '$ MX'], ['BRL', 'Real brésilien', 'R$'], ['ARS', 'Peso argentin', '$ AR'], ['CLP', 'Peso chilien', '$ CL'], ['COP', 'Peso colombien', '$ CO'], ['PEN', 'Sol péruvien', 'S/'],
  ['XOF', 'Franc CFA (Ouest)', 'F CFA'], ['XAF', 'Franc CFA (Centre)', 'F CFA'], ['MUR', 'Roupie mauricienne', 'MUR'], ['ZAR', 'Rand sud-africain', 'ZAR'], ['KES', 'Shilling kényan', 'KES'], ['XPF', 'Franc pacifique', 'F'],
]
export const connue = code => DEVISES.some(d => d[0] === code)
export const nomDevise = code => DEVISES.find(d => d[0] === code)?.[1] || code
export const signe = code => DEVISES.find(d => d[0] === code)?.[2] || code

export const nombreDe = v => parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')) || 0
const cents = n => Math.round(n * 100) / 100
export const enEuros = (n, taux) => (taux > 0 ? cents(nombreDe(n) / taux) : 0)
export const enDevise = (n, code) => `${cents(+n || 0).toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(cents(+n || 0)) ? 0 : 2 })} ${signe(code)}`
export const ecritTaux = t => String(Number(t.toPrecision(6))).replace('.', ',')

// Le dernier taux connu reste sur l'appareil : on peut noter une dépense sans réseau
const CLE = 'q9-taux'
const garde = () => lis(CLE, {})
const aujourdhui = () => new Date().toLocaleDateString('sv-SE')

// Ce que vaut 1 € dans cette monnaie, le jour de la dépense. Renvoie { taux, date, ancien } ou null.
// Seules la monnaie et la date partent chez Frankfurter (taux de référence des banques centrales, sans clé).
export async function tauxDuJour(code, date) {
  const jour = date && date < aujourdhui() ? date : aujourdhui(), cle = `${code} ${jour}`, l = garde()
  if (l[cle]) return l[cle]
  try {
    const r = await fetch(`https://api.frankfurter.dev/v2/rate/EUR/${code}${jour < aujourdhui() ? `?date=${jour}` : ''}`, { signal: AbortSignal.timeout(8000) })
    const { rate, date: du } = await r.json()
    if (!r.ok || !(rate > 0)) throw new Error('taux')
    const t = { taux: rate, date: du || jour }
    retiens(CLE, Object.fromEntries([...Object.entries(l), [cle, t]].slice(-40)))
    return t
  } catch {
    const vieux = Object.entries(l).filter(([k]) => k.startsWith(code + ' ')).map(([, t]) => t).sort((a, b) => (a.date < b.date ? 1 : -1))[0]
    return vieux ? { ...vieux, ancien: true } : null
  }
}

// La monnaie de la dernière dépense notée : à Londres, on ne rechoisit pas la livre à chaque fois
export const derniereDevise = depenses => [...depenses].filter(e => !e.settled).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0]?.devise || 'EUR'
