// La langue de cette version du site : « fr » devient « en » dans la version anglaise (voir langues.js)
export const LANGUE = 'fr'
export const EN = LANGUE === 'en'

export function changeLangue(l) {
  try { localStorage.setItem('q9_langue', l) } catch { /* réglage perdu au prochain chargement, rien de grave */ }
  window.location.reload()
}
