// Plan B quand Google n'arrive pas à ouvrir une page : on lit nous-mêmes son texte.
// L'adresse vient d'une personne : seulement des sites publics, jamais une machine du réseau interne.
import dns from 'node:dns'
import http from 'node:http'
import https from 'node:https'
import { BlockList, isIP } from 'node:net'
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib'

const MAX_OCTETS = 4_000_000
const MAX_TEXTE = 30000
const interdites = new BlockList()
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) interdites.addSubnet(a, n, 'ipv4')

// En IPv6, seules les adresses publiques ordinaires (2000::/3) passent, hors tunnels vers l'IPv4
export const adressePublique = ip => (isIP(ip) === 4 ? !interdites.check(ip, 'ipv4') : isIP(ip) === 6 && /^[23]/.test(ip) && !/^(2002:|2001:0?:|2001::)/i.test(ip))

// La vérification porte sur l'adresse réellement utilisée pour se connecter
const cherche = (nom, options, fini) => dns.lookup(nom, { ...options, all: true }, (e, l) => {
  if (e) return fini(e)
  const bonnes = l.filter(x => adressePublique(x.address))
  if (!bonnes.length) return fini(new Error('adresse interdite'))
  return options.all ? fini(null, bonnes) : fini(null, bonnes[0].address, bonnes[0].family)
})

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç', ocirc: 'ô', ucirc: 'û', icirc: 'î', acirc: 'â', ugrave: 'ù', euml: 'ë', iuml: 'ï', oelig: 'œ', euro: '€', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', ndash: '–', mdash: '—', hellip: '…', deg: '°', bull: '•', Eacute: 'É', Agrave: 'À' }
const decode = t => t.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|\w+);/gi, (m, e) => {
  if (e[0] !== '#') return ENTITES[e] ?? m
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''
})

// Le texte visible d'une page, et ses données structurées (dates, prix) quand elle en a
export function texteDe(html) {
  const fiches = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1].trim()).join('\n').slice(0, 8000)
  const titre = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ''
  const visible = decode(html
    .replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/?(p|div|li|ul|ol|h[1-6]|br|tr|section|article|dt|dd|table|header|footer|nav|button|option)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' '))
    .replace(/[ \t\r\f\v\u00a0]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim()
  return { visible, texte: [decode(titre).trim(), visible, fiches].filter(Boolean).join('\n').slice(0, MAX_TEXTE) }
}

const deplie = { gzip: gunzipSync, 'x-gzip': gunzipSync, br: brotliDecompressSync, deflate: inflateSync }
function ouvre(adresse, { lookup, signal }) {
  return new Promise((ok, ko) => {
    const u = new URL(adresse), nu = u.hostname.replace(/^\[|\]$/g, '')
    if (!['http:', 'https:'].includes(u.protocol) || u.port || u.username || (isIP(nu) && !adressePublique(nu))) return ko(new Error('adresse interdite'))
    const req = (u.protocol === 'https:' ? https : http).get(u, {
      lookup, signal, agent: false,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Wagon9/1.0)', Accept: 'text/html,application/xhtml+xml', 'Accept-Language': 'fr-FR,fr;q=0.9', 'Accept-Encoding': 'gzip, br, deflate' },
    }, res => {
      const { statusCode: code, headers: h } = res
      if (code >= 300 && code < 400 && h.location) { res.destroy(); return ok({ vers: new URL(h.location, u).href }) }
      if (code !== 200 || !/text\/html|xhtml|text\/plain/i.test(h['content-type'] || '')) { res.destroy(); return ko(new Error(`réponse ${code}`)) }
      const morceaux = []
      let taille = 0
      res.on('data', d => { taille += d.length; if (taille > MAX_OCTETS) { res.destroy(); ko(new Error('page trop lourde')) } else morceaux.push(d) })
      res.on('error', ko)
      res.on('end', () => {
        try {
          const brut = Buffer.concat(morceaux), f = deplie[(h['content-encoding'] || '').toLowerCase()]
          const octets = f ? f(brut, { maxOutputLength: MAX_OCTETS * 3 }) : brut
          const jeu = h['content-type'].match(/charset=["']?([\w-]+)/i)?.[1] || octets.subarray(0, 2000).toString('latin1').match(/charset=["']?([\w-]+)/i)?.[1] || 'utf-8'
          let lecteur
          try { lecteur = new TextDecoder(jeu) } catch { lecteur = new TextDecoder() }
          ok({ html: lecteur.decode(octets) })
        } catch (e) { ko(e) }
      })
    })
    req.on('error', ko)
  })
}

// Le texte d'une page publique, ou null si elle ne s'ouvre pas ou n'affiche presque rien sans navigateur
export async function lisPage(adresse, { lookup = cherche, delai = 12000 } = {}) {
  const signal = AbortSignal.timeout(delai)
  try {
    let ici = adresse
    for (let i = 0; i < 5; i++) {
      const r = await ouvre(ici, { lookup, signal })
      if (r.vers) { ici = r.vers; continue }
      const { visible, texte } = texteDe(r.html)
      return visible.length > 400 ? texte : null
    }
  } catch (e) { console.log('[page]', e.message) }
  return null
}
