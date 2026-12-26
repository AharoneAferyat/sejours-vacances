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
