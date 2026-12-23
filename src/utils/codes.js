// Les codes des billets (QR code, Aztec, PDF417…), lus sur l'appareil : rien n'est envoyé.
// On garde le dessin exact du code, case par case, pas une photo : { format, l, h, cases }.
import lecteurUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import ouvrierUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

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
