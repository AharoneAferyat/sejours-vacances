import { flushSync } from 'react-dom'
import { OPTIONS } from '../options'

const doux = OPTIONS.passages && 'startViewTransition' in document
document.documentElement.classList.toggle('q9-doux', doux)
document.documentElement.classList.toggle('q9-defile', OPTIONS.passages)

const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Change d'écran en douceur : l'ancien part pendant que le nouveau arrive.
// `sens` : 'avant' ou 'retour' (les pages suivent le train), 'fondu' (l'une s'efface dans l'autre).
// Si le navigateur ne sait pas le faire, la nouvelle page glisse seulement à l'arrivée (`q9-glisse` dans appli.css).
export function passe(change, sens = 'fondu') {
  if (!doux || document.hidden || calme()) return change()
  const page = document.documentElement
  page.dataset.passage = sens
  page.toggleAttribute('data-gare', document.querySelector('.q9-appli .q9-hero')?.getBoundingClientRect().bottom > 160)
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
  page.passage.skipTransition()
  page.passage.updateCallbackDone.then(() => document.elementFromPoint(e.clientX, e.clientY)?.closest('.q9-voie button, .q9-barre button, .q9-exemple button')?.click())
}, true)
