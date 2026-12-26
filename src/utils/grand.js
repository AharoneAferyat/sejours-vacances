// « Grands caractères » : tout le texte grandit, la mise en page reste la même.
// Chaque taille de texte est multipliée par `--texte` au moment de la construction du site (voir vite.config.js).
const CLE = 'q9_grand'
export const estGrand = () => { try { return localStorage.getItem(CLE) === '1' } catch { return false } }
export function poseGrand(on) {
  try { on ? localStorage.setItem(CLE, '1') : localStorage.removeItem(CLE) } catch {}
  document.documentElement.classList.toggle('q9-grand', on)
}
document.documentElement.classList.toggle('q9-grand', estGrand())
