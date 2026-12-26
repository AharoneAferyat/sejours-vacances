// Une pluie de petits tickets, une seule fois, par-dessus la page. Elle ne gêne aucun appui.
const COULEURS = ['#ffc552', '#d13f1f', '#bfe0f3', '#8fe0b0', '#c3b1ff', '#fff']

export function pluieDeTickets(nombre = 46) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  document.querySelector('.q9-fete')?.remove()
  const boite = document.createElement('div'), entre = (a, b) => a + Math.random() * (b - a)
  boite.className = 'q9-fete'
  boite.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < nombre; i++) {
    const t = document.createElement('i')
    t.style.cssText = `left:${entre(0, 100)}%;color:${COULEURS[i % COULEURS.length]};--x:${entre(-90, 90)}px;--t:${entre(200, 900)}deg;--l:${entre(.75, 1.25)};animation-duration:${entre(2.4, 4)}s;animation-delay:${entre(0, .9)}s`
    boite.append(t)
  }
  document.body.append(boite)
  setTimeout(() => boite.remove(), 5200)
}
