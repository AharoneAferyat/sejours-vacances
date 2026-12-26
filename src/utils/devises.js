// Les autres monnaies. Le budget reste en euros : `amount` et `parts` sont toujours en euros, donc aucun calcul ne change.
// Une dépense payée ailleurs garde en plus : `devise`, `montantDevise`, `partsDevise` (si montants par personne) et `taux` (ce que vaut 1 €).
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
const garde = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {} } catch { return {} } }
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
    try { localStorage.setItem(CLE, JSON.stringify(Object.fromEntries([...Object.entries(l), [cle, t]].slice(-40)))) } catch { /* stockage plein : tant pis */ }
    return t
  } catch {
    const vieux = Object.entries(l).filter(([k]) => k.startsWith(code + ' ')).map(([, t]) => t).sort((a, b) => (a.date < b.date ? 1 : -1))[0]
    return vieux ? { ...vieux, ancien: true } : null
  }
}

// La monnaie de la dernière dépense notée : à Londres, on ne rechoisit pas la livre à chaque fois
export const derniereDevise = depenses => [...depenses].filter(e => !e.settled).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))[0]?.devise || 'EUR'
