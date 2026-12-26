import { flushSync } from 'react-dom'
import { OPTIONS } from '../options'

const doux = OPTIONS.passages && 'startViewTransition' in document
document.documentElement.classList.toggle('q9-doux', doux)
document.documentElement.classList.toggle('q9-defile', OPTIONS.passages)

const menu = () => document.querySelector('.q9-voie')?.getBoundingClientRect()
let avant // où était le menu juste avant le passage

const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Change d'écran en douceur : l'ancien part pendant que le nouveau arrive.
// `sens` : 'avant' ou 'retour' (les pages suivent le train), 'fondu' (l'une s'efface dans l'autre).
// Si le navigateur ne sait pas le faire, la nouvelle page glisse seulement à l'arrivée (`q9-glisse` dans appli.css).
export function passe(change, sens = 'fondu') {
  if (!doux || document.hidden || calme()) return change()
  const page = document.documentElement
  page.dataset.passage = sens
  page.toggleAttribute('data-gare', document.querySelector('.q9-appli .q9-hero')?.getBoundingClientRect().bottom > 160)
  avant = menu()
  const p = document.startViewTransition(() => flushSync(change))
  page.passage = p
  p.ready.catch(() => {}) // passage coupé par le suivant
  p.finished.finally(() => { if (page.passage === p) { delete page.dataset.passage; delete page.dataset.gare } })
}

// Le navigateur n'écoute pas la page pendant un passage. Un appui rapide sur un menu l'abrège, puis compte comme les autres.
// Seulement les menus : ailleurs, la page a bougé sous le doigt.
if (doux) window.addEventListener('click', e => {
  const page = document.documentElement
  if (!page.dataset.passage || e.target !== page) return
  const x = e.clientX, y = e.clientY, vu = avant
  page.passage.skipTransition()
  page.passage.updateCallbackDone.then(() => {
    const la = h => document.elementFromPoint(x, h)?.closest('.q9-voie button, .q9-barre button, .q9-exemple button')
    // Le menu n'est pas à la même hauteur sur chaque écran : un appui sur son ancienne place compte aussi
    const bouton = la(y) || (vu && y >= vu.top && y <= vu.bottom && menu() && la(y + menu().top - vu.top))
    if (bouton) bouton.click()
  })
}, true)

// Entrer dans le billet : il se détache de la page, grandit, puis sa photo s'efface devant le paysage du séjour.
// `depuis` : ce que la personne a touché. `change` : ouvre le séjour, une fois l'écran couvert.
export function entreBillet(depuis, { photo, nom }, change) {
  if (!OPTIONS.billet || !depuis?.getBoundingClientRect || !document.body.animate || document.hidden || calme()) return passe(change)
  const r = depuis.getBoundingClientRect(), L = window.innerWidth, H = window.innerHeight, l = Math.min(320, L * .8), h = l * .78
  const e = Object.assign(document.createElement('div'), { className: 'q9 q9-entree-billet', ariaHidden: 'true' })
  e.innerHTML = '<div class="q9-bande"><span>Billet de séjour</span><span>Wagon 9</span></div><img alt=""><strong></strong>'
  e.querySelector('img').src = photo; e.querySelector('strong').textContent = nom
  document.body.append(e)
  const cadre = (x, y, a, b, reste) => ({ left: `${x}px`, top: `${y}px`, width: `${a}px`, height: `${b}px`, ...reste })
  const va = e.animate([
    cadre(r.left, r.top, r.width, r.height, { opacity: 0, borderRadius: '16px', transform: 'none', easing: 'ease-out' }),
    { offset: .12, opacity: 1 },
    cadre((L - l) / 2, (H - h) / 2, l, h, { offset: .5, borderRadius: '18px', transform: 'rotate(-3deg)', easing: 'cubic-bezier(.6, 0, .2, 1)' }),
    cadre(0, 0, L, H, { opacity: 1, borderRadius: '0', transform: 'none' }),
  ], { duration: 820, fill: 'forwards' })
  // Une coupure (onglet caché, erreur) ne doit jamais laisser l'écran couvert
  let ouvert = false
  const ouvre = () => { if (ouvert) return; ouvert = true; clearTimeout(garde); e.style.pointerEvents = 'none'; try { flushSync(change); window.scrollTo(0, 0) } finally { const s = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease', fill: 'forwards' }); s.onfinish = s.oncancel = () => e.remove(); setTimeout(() => e.remove(), 900) } }
  const garde = setTimeout(ouvre, 1300)
  va.onfinish = va.oncancel = ouvre
}
