import { getTodayStr } from '.'
import { estPoinconne } from './billet'
import { visitPhoto } from './photos'

export const loadImage = url => new Promise(resolve => {
  if (!url) return resolve(null)
  const img = new Image()
  img.crossOrigin = 'anonymous' // sans ça, le navigateur interdit d'enregistrer le dessin
  img.onload = () => resolve(img)
  img.onerror = () => resolve(null)
  img.src = url
})
const short = d => (d ? new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : '')

// Dessine le billet du séjour en image (1080 x 1350, bon pour un message ou une publication)
export async function ticketImage(trip) {
  await Promise.all([document.fonts.load("800 100px 'Big Shoulders Display'"), document.fonts.load('700 40px Figtree')]).catch(() => {})
  const photo = await loadImage(visitPhoto(trip.destination)?.url || trip.headerPhoto)
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 })
  const x = c.getContext('2d')
  const title = size => `800 ${size}px 'Big Shoulders Display', Impact, sans-serif`
  const text = (weight, size) => `${weight} ${size}px Figtree, sans-serif`
  const write = (t, px, py, font, color, max = 840) => { x.font = font; x.fillStyle = color; x.fillText(t, px, py, max) }

  const sky = x.createLinearGradient(0, 0, 0, 1350)
  sky.addColorStop(0, '#1b629f'); sky.addColorStop(.7, '#9fd0ea'); sky.addColorStop(1, '#fdebc4')
  x.fillStyle = sky; x.fillRect(0, 0, 1080, 1350)

  x.save()
  x.beginPath(); x.roundRect(70, 90, 940, 1050, 40); x.clip()
  x.fillStyle = '#fff'; x.fillRect(70, 90, 940, 1050)
  x.fillStyle = '#d13f1f'; x.fillRect(70, 90, 940, 110)
  write('Billet de séjour', 120, 160, text(700, 40), '#fff')
  x.textAlign = 'right'; write('Wagon 9', 960, 160, text(700, 40), '#fff'); x.textAlign = 'left'
  x.fillStyle = '#24505e'; x.fillRect(70, 200, 940, 500)
  if (photo) {
    const k = Math.max(940 / photo.width, 500 / photo.height), w = 940 / k, h = 500 / k
    x.drawImage(photo, (photo.width - w) / 2, (photo.height - h) / 2, w, h, 70, 200, 940, 500)
  }
  const shade = x.createLinearGradient(0, 420, 0, 700)
  shade.addColorStop(0, 'rgba(12,10,30,0)'); shade.addColorStop(1, 'rgba(12,10,30,.8)')
  x.fillStyle = shade; x.fillRect(70, 420, 940, 280)
  let size = 130
  for (x.font = title(size); size > 64 && x.measureText(trip.name).width > 840; x.font = title(size)) size -= 6
  write(trip.name, 120, 660, title(size), '#fff')

  ;[['Départ', short(trip.startDate), 120], ['Retour', short(trip.endDate), 540]].forEach(([l, v, px]) => {
    write(l, px, 780, text(500, 32), '#625d78'); write(v, px, 832, text(700, 44), '#1d1838', 400)
  })
  x.strokeStyle = '#bdb8cf'; x.lineWidth = 4; x.setLineDash([14, 12]); x.beginPath(); x.moveTo(120, 890); x.lineTo(960, 890); x.stroke(); x.setLineDash([])
  write('À bord', 120, 960, text(500, 32), '#625d78')
  const names = (trip.voyageurs || []).map(v => v.name)
  write(names.length > 5 ? `${names.slice(0, 4).join(', ')} et ${names.length - 4} autres` : names.join(', '), 120, 1012, text(700, 44), '#1d1838', 560)
  x.fillStyle = '#1d1838'
  ;[0, 14, 34, 46, 72, 86, 98, 124, 146, 158, 184, 198, 220, 234].forEach((p, i) => x.fillRect(716 + p, 940, i % 3 ? 7 : 11, 120))
  // Un trou de poinçon par journée passée
  const jours = (trip.days || []).filter(d => d.date), today = getTodayStr()
  if (jours.length && jours.length <= 21 && trip.startDate <= today) {
    const pas = 840 / jours.length
    jours.forEach((d, i) => {
      x.beginPath(); x.arc(120 + pas * (i + .5), 1098, 17, 0, 7)
      if (estPoinconne(d, today)) { x.fillStyle = '#1d4268'; x.fill() } else { x.strokeStyle = '#bdb8cf'; x.lineWidth = 3; x.stroke() }
    })
  }
  if (jours.length && jours.every(d => estPoinconne(d, today))) {
    x.save(); x.translate(800, 275); x.rotate(.12)
    x.font = title(52); const w = x.measureText('Voyage terminé').width
    x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.roundRect(-w / 2 - 24, -44, w + 48, 80, 14); x.stroke()
    write('Voyage terminé', -w / 2, 16, title(52), '#fff'); x.restore()
  }
  x.restore()

  x.font = title(88)
  const mot = x.measureText('Wagon').width, g = (1080 - mot - 104) / 2
  x.fillStyle = '#ffc552'; x.beginPath(); x.roundRect(g + mot + 20, 1190, 84, 96, 16); x.fill()
  write('Wagon', g, 1268, title(88), '#1d1838'); write('9', g + mot + 46, 1268, title(84), '#1d1838')
  return new Promise((resolve, reject) => c.toBlob(b => (b ? resolve(b) : reject(new Error('image'))), 'image/png'))
}
