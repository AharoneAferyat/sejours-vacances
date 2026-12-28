import { EN } from '../langue'

// ─── dates ──────────────────────────────────────────────────────────────

export function getDaysBetween(start, end) {
  const s = new Date(start + 'T00:00:00')
  const e = new Date(end + 'T00:00:00')
  const days = []
  for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
    const y = d.getFullYear()
    const m = String(d.getMonth()+1).padStart(2,'0')
    const day = String(d.getDate()).padStart(2,'0')
    days.push(`${y}-${m}-${day}`)
  }
  return days
}

// "Lun 6 juil" — le format qu'on veut
export function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  const weekday = d.toLocaleDateString('fr-FR', { weekday: 'short' })
  const day = d.getDate()
  const month = d.toLocaleDateString('fr-FR', { month: 'short' })
  return `${weekday.charAt(0).toUpperCase() + weekday.slice(1)} ${day} ${month}`
}

// Date locale AAAA-MM-JJ (toISOString donnerait la veille en France juste après minuit)
export function dateToStr(d) {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

export const ajouteJours = (date, n) => {
  const d = new Date(date + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return dateToStr(d)
}

export function getTodayStr() {
  return dateToStr(new Date())
}

export function calcDayStats(activities) {
  const active = activities.filter(a => !a.skipped)
  const totalKm = active.reduce((s, a) => s + (a.distanceKm || 0), 0)
  const totalDplus = active.reduce((s, a) => s + (a.dplus || 0), 0)
  const totalMin = active.reduce((s, a) => s + (a.durationMin || 0), 0)
  return { totalKm, totalDplus, totalMin }
}

export function formatDuration(minutes) {
  if (!minutes) return null
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}min`
  if (m === 0) return `${h}h`
  return `${h}h${String(m).padStart(2, '0')}`
}

export function genId(prefix = 'id') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
}

// Petites phrases du site : nombres en lettres, prix, dates, heures

// ─── texte ──────────────────────────────────────────────────────────────

const MOTS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix']
export const enLettres = n => MOTS[n] || String(n)
export const cap = t => t.charAt(0).toUpperCase() + t.slice(1)
// Un prix exact : les centimes n'apparaissent que s'il y en a
export const prix = (n, centimes = Number.isInteger(+n) ? 0 : 2) => (+n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: centimes })
export const cents = n => Math.round(n * 100) / 100
export const pluriel = n => (n > 1 ? 's' : '')
export const enListe = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0] || '')

// Pour comparer deux textes : sans accents ni majuscules, puis aussi sans œ ni apostrophes
export const sansAccents = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const simplifie = t => sansAccents(t).replace(/œ/g, 'oe').replace(/['’]/g, ' ')

export const nombre = n => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n || 0)
export const euros = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0)

const fr = (date, options) => new Date(date + 'T00:00:00').toLocaleDateString('fr-FR', options)
export const jourSemaine = date => fr(date, { weekday: 'long' })
export const jourNumero = date => cap(fr(date, { weekday: 'long', day: 'numeric' }))
export const jourMois = date => fr(date, { day: 'numeric', month: 'long' })
export const jourCourt = date => fr(date, { weekday: 'short', day: 'numeric', month: 'short' })
export const jourLong = date => (date ? fr(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '')
export const periode = (debut, fin) => `Du ${fr(debut, { weekday: 'long', day: 'numeric', month: 'long' })} au ${fr(fin, { weekday: 'long', day: 'numeric', month: 'long' })}`

// Nombre de jours entre deux dates AAAA-MM-JJ
export const ecart = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000)
// « 3 au 8 mars 2026 »
export const plage = (debut, fin) => {
  const jour = { day: 'numeric', month: 'long', year: 'numeric' }
  return !debut ? '' : !fin || fin === debut ? fr(debut, jour) : `${fr(debut, debut.slice(0, 7) === fin.slice(0, 7) ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} au ${fr(fin, jour)}`
}

export const enMinutes = h => { const [a, b] = h.split(':').map(Number); return a * 60 + (b || 0) }
// « 14 h 30 », ou « 14:30 » en anglais
export const heureDite = h => { const m = /^(\d{1,2}):(\d{2})/.exec(h || ''); return EN ? h || '' : m ? `${+m[1]} h${m[2] === '00' ? '' : ` ${m[2]}`}` : '' }

// Sépare les adresses collées, même quand deux liens se touchent
export const liensDans = texte => {
  const t = texte.trim()
  const liens = t.match(/https?:\/\/(?:(?!https?:\/\/)\S)+/g)
  return liens || (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? ['https://' + t] : [])
}

// ─── safe ───────────────────────────────────────────────────────────────

// Les textes et liens d'une activité peuvent venir de l'IA ou d'un autre voyageur :
// on ne laisse jamais passer de code dans la page.
export const escapeHtml = (text = '') =>
  String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export const safeUrl = url => (/^https?:\/\//i.test(String(url || '').trim()) ? url : undefined)

// ─── merge ──────────────────────────────────────────────────────────────

// Fusion à trois versions : ce que j'avais reçu (base), ce que j'ai modifié (local),
// et ce que les autres ont enregistré entre-temps (remote). Personne n'écrase personne.
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const hasIds = a => Array.isArray(a) && a.every(x => isObj(x) && x.id !== undefined)

export function same(a, b) {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]))
  if (isObj(a) && isObj(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => same(a[k], b[k]))
  return false
}

export function merge3(base, local, remote) {
  if (same(local, base) || same(local, remote)) return remote
  if (same(remote, base)) return local
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {}
    const out = {}
    for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
      const v = merge3(b[k], local[k], remote[k])
      if (v !== undefined) out[k] = v
    }
    return out
  }
  if (hasIds(local) && hasIds(remote)) {
    const by = list => new Map((Array.isArray(list) ? list : []).map(x => [x.id, x]))
    const B = by(base), L = by(local), R = by(remote)
    const reordered = !same([...L.keys()].filter(id => B.has(id)), [...B.keys()].filter(id => L.has(id)))
    const [first, second] = reordered ? [L, R] : [R, L]
    const out = []
    for (const id of new Set([...first.keys(), ...second.keys()])) {
      const removed = B.has(id) && (!L.has(id) || !R.has(id))
      if (!removed) out.push(L.has(id) && R.has(id) ? merge3(B.get(id), L.get(id), R.get(id)) : L.get(id) || R.get(id))
    }
    return out
  }
  return local
}

// ─── memoire ────────────────────────────────────────────────────────────

// La mémoire de l'appareil. Elle peut manquer (navigation privée) ou être pleine : le site continue sans elle.
export const lisTexte = cle => { try { return localStorage.getItem(cle) || '' } catch { return '' } }
export const lis = (cle, sinon = null) => { try { return JSON.parse(localStorage.getItem(cle)) || sinon } catch { return sinon } }
// Un texte est gardé tel quel, le reste en JSON. Une valeur vide efface.
export const retiens = (cle, v) => { try { v ? localStorage.setItem(cle, typeof v === 'string' ? v : JSON.stringify(v)) : localStorage.removeItem(cle) } catch { /* tant pis */ } }
