// Petites phrases du site : nombres en lettres, dates, durées
const MOTS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix']
export const enLettres = n => MOTS[n] || String(n)
export const cap = t => t.charAt(0).toUpperCase() + t.slice(1)
export const nombre = n => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n || 0)
export const euros = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0)

const fr = (date, options) => new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', options)
export const jourSemaine = date => fr(date, { weekday: 'long' })
export const jourNumero = date => cap(fr(date, { weekday: 'long', day: 'numeric' }))
export const jourMois = date => fr(date, { day: 'numeric', month: 'long' })
export const jourCourt = date => fr(date, { weekday: 'short', day: 'numeric', month: 'short' })
export const periode = (debut, fin) => `Du ${fr(debut, { weekday: 'long', day: 'numeric', month: 'long' })} au ${fr(fin, { weekday: 'long', day: 'numeric', month: 'long' })}`

// Nombre de jours entre deux dates AAAA-MM-JJ
export const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000)
