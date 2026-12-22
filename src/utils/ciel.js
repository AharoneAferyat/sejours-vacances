// ─── LE CIEL : suit l'heure et la saison ────────────────────────────────────
export const CIELS = {
  jour: { sky: 'linear-gradient(180deg,#1b629f 0%,#2570ad 55%,#9fd0ea 82%,#fdebc4 100%)', sun: '#fff3c9', snow: '#ffffff' },
  soir: { sky: 'linear-gradient(180deg,#2b2350 0%,#8a3465 45%,#b8446a 62%,#f59a4c 88%)', sun: '#ffdf9a', far: '#96456f', snow: '#ffc9a3', mid: '#5b2c5c', near: '#2a1b44' },
  nuit: { sky: 'linear-gradient(180deg,#080d26 0%,#18245a 60%,#3d4f8f 100%)', sun: '#f2f0dc', far: '#4a5b9b', snow: '#dfe6ff', mid: '#263573', near: '#0d1438' },
}
// De jour, les collines prennent la couleur de la saison
const COLLINES = {
  hiver: { far: '#8fb3d1', mid: '#5b86ad', near: '#1d4468' },
  printemps: { far: '#7db59a', mid: '#3f8a68', near: '#17503f' },
  ete: { far: '#7fb0cf', mid: '#3f7fa6', near: '#17486b' },
  automne: { far: '#c9956a', mid: '#99583a', near: '#4d2a2a' },
}
export const saison = () => ['hiver', 'hiver', 'printemps', 'printemps', 'printemps', 'ete', 'ete', 'ete', 'automne', 'automne', 'automne', 'hiver'][new Date().getMonth()]
export const moment = () => {
  const h = new Date().getHours()
  const coucher = { hiver: 17, printemps: 20, ete: 21, automne: 18 }[saison()]
  if (h < 7 || h >= coucher + 2) return 'nuit'
  return h >= coucher - 1 ? 'soir' : 'jour'
}

// Couleurs du paysage pour un moment de la journée (par défaut : maintenant)
export const couleurs = (heure = moment()) => ({ ...CIELS[heure], ...(heure === 'jour' ? COLLINES[saison()] : {}), nuit: heure === 'nuit', fenetre: heure === 'jour' ? '#e6f3fb' : '#ffd97a' })
