import { useId, useState } from 'react'
import { Fenetre, Coche } from './Elements'
import { sansAccents } from '../utils/base'
import { OPTIONS } from '../options'

// ─── Paysage ───────────────────────────────────────────────────────────

const ARCHES = [40, 150, 260, 370, 480, 590, 700, 810, 920, 1030, 1140].map(x => `M${x} 420V372A40 40 0 0 1 ${x + 80} 372V420Z`).join('')

const MONTAGNE = {
  loin: c => (
    <>
      <path d="M0 270C90 230 130 170 210 150C260 138 290 190 350 200C430 210 470 96 560 84C620 78 650 160 730 176C810 190 850 110 930 100C1010 92 1060 190 1140 196C1200 200 1240 170 1280 160V420H0Z" fill={c.far} />
      <path d="M560 84C530 88 505 108 486 132L520 124L540 146L566 118L590 142L612 116C598 96 582 82 560 84ZM930 100C902 104 884 116 868 132L898 128L920 148L944 124L974 136L990 118C972 104 950 98 930 100Z" fill={c.snow} />
    </>
  ),
  milieu: c => <path d={COLLINE} fill={c.mid} />,
}
const COLLINE = 'M0 310C120 250 210 236 330 270C450 304 520 230 640 226C780 222 830 300 960 282C1080 266 1160 220 1280 244V420H0Z'

// Sapins : deux triangles arrondis, posés sur la colline
const SAPINS = [[395, 268, 1], [428, 276, .8], [470, 268, 1.15], [800, 262, 1.1], [838, 276, .85], [876, 282, 1.1], [150, 262, 1], [186, 256, 1.2], [1110, 258, 1.1], [1148, 250, .9], [1180, 246, 1.2], [60, 292, .9]]
const FALAISE = {
  loin: c => (
    <>
      <path d="M0 236L70 222L92 148L176 132L196 176L268 168L300 246L392 252L418 118L446 74L548 58L574 92L612 84L640 196L712 210L738 128L776 88L872 78L904 116L930 212L1012 226L1040 150L1120 134L1148 178L1230 170L1280 214V420H0Z" fill={c.far} />
      <path d="M446 74L548 58L574 92L520 104L506 88L462 98ZM776 88L872 78L904 116L852 104L838 118L800 100ZM92 148L176 132L196 176L150 158ZM1040 150L1120 134L1148 178L1098 156Z" fill={c.snow} />
      <path d="M470 112L462 230M516 118L522 196L510 240M562 108L578 214M806 114L796 220M850 122L858 190L846 236M120 160L114 240M1084 164L1090 238" fill="none" stroke={c.mid} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" opacity=".55" />
    </>
  ),
  milieu: c => (
    <>
      <path d={COLLINE} fill={c.mid} />
      {SAPINS.map(([x, y, k]) => <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M0 -58L17 -26H9L22 6H-22L-9 -26H-17Z" fill={c.mid} />)}
    </>
  ),
}

const MER = {
  loin: c => (
    <>
      <path d="M0 226C60 206 120 196 190 214C230 224 260 232 300 236H0ZM880 236C940 206 980 176 1040 172C1110 168 1180 196 1280 190V236Z" fill={c.far} />
      <path d="M0 234H1280V420H0Z" fill={c.far} />
      <path d="M660 252H740M640 268H700M716 268H768M668 284H748" stroke={c.sun} strokeWidth="5" strokeLinecap="round" opacity=".75" />
      <g className="q9-voilier"><path d="M452 232V166L500 232ZM444 232V182L414 232Z" fill={c.snow} /><path d="M406 238H508L494 254H420Z" fill="#d13f1f" /></g>
    </>
  ),
  milieu: c => (
    <>
      <path d="M0 292C70 280 130 296 200 288C290 278 340 296 430 290C520 284 570 298 660 290C750 282 800 296 870 286V420H0Z" fill={c.mid} opacity=".85" />
      <path d="M780 420C790 330 806 276 850 262C880 252 930 260 960 246C1020 220 1080 250 1140 240C1200 230 1240 250 1280 244V420Z" fill={c.mid} />
      <path d="M838 262L846 150H882L890 262Z" fill={c.snow} /><path d="M844.500 176H883.500L885.500 202H842.500ZM840.800 226H887.200L889 250H839Z" fill="#d13f1f" />
      <path d="M842 150H886V142H842ZM848 142V120H880V142Z" fill={c.near} /><rect x="853" y="124" width="22" height="16" fill={c.fenetre} /><path d="M844 120L864 102L884 120Z" fill="#d13f1f" />
      {c.nuit && <path className="q9-phare" d="M853 132L560 92V172Z" fill="#ffe9a8" opacity=".28" />}
    </>
  ),
}

// Immeubles : x, largeur, hauteur du toit
const TOURS = [[0, 80, 190], [84, 60, 150], [150, 88, 205], [244, 52, 128], [300, 84, 184], [390, 58, 140], [452, 74, 98], [532, 52, 168], [590, 60, 196], [760, 66, 150], [832, 80, 108], [918, 54, 172], [978, 76, 134], [1060, 60, 190], [1126, 70, 146], [1202, 78, 178]]
const MAISONS = [[-20, 110, 270], [90, 96, 256], [186, 120, 276], [306, 90, 250], [396, 112, 268], [508, 92, 246], [600, 124, 272], [724, 96, 252], [820, 116, 274], [936, 92, 248], [1028, 118, 268], [1146, 90, 254], [1236, 80, 272]]
const fenetres = (l, pasX, pasY, w, h, bas, saute) => l.flatMap(([x, larg, y], n) => {
  const nb = Math.floor((larg - 14) / pasX), marge = (larg - nb * pasX + pasX - w) / 2, out = []
  for (let i = 0; i < nb; i++) for (let j = 0; y + 16 + j * pasY < bas; j++) if ((n * 7 + i * 5 + j * 3) % saute) out.push(`M${x + marge + i * pasX} ${y + 16 + j * pasY}h${w}v${h}h-${w}Z`)
  return out
}).join('')
const VILLE = {
  loin: c => (
    <>
      <path d={TOURS.map(([x, w, y]) => `M${x} 420V${y}H${x + w}V420Z`).join('') + 'M0 420V240H1280V420Z'} fill={c.far} />
      <path d="M480 98V62H484V98ZM464 98V86H502V98ZM870 108V78H874V108ZM1010 134V108H1014V134Z" fill={c.far} />
      <path d={fenetres(TOURS, 18, 22, 8, 11, 250, 3)} fill={c.fenetre} opacity=".7" />
      <path d="M668 420V176L694 96L720 176V420Z" fill={c.far} /><circle cx="694" cy="186" r="15" fill={c.snow} /><path d="M694 177V186L701 190" fill="none" stroke={c.near} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  milieu: c => (
    <>
      <path d={MAISONS.map(([x, w, y], i) => (i % 2 ? `M${x} 420V${y}L${x + 14} ${y - 28}H${x + w - 14}L${x + w} ${y}V420Z` : `M${x} 420V${y}L${x + w / 2} ${y - 36}L${x + w} ${y}V420Z`) + `M${x + w * .68} ${y}V${y - 40}h12V${y}Z`).join('')} fill={c.mid} />
      <path d={fenetres(MAISONS, 26, 30, 11, 15, 306, 4)} fill={c.fenetre} />
    </>
  ),
}

const CAMPAGNE = {
  loin: c => <path d="M0 236C120 180 240 172 360 208C470 240 560 168 690 164C830 160 900 226 1010 212C1110 198 1190 160 1280 176V420H0Z" fill={c.far} />,
  milieu: c => (
    <>
      <path d="M432 262L440 178H476L484 262Z" fill={c.snow} /><path d="M436 180L458 154L480 180Z" fill="#d13f1f" /><rect x="450" y="232" width="16" height="30" rx="8" fill={c.near} />
      <g className="q9-ailes" stroke={c.near} strokeWidth="5" strokeLinecap="round"><path d="M458 190V148M458 190V232M458 190H416M458 190H500" /><path d="M464 153V178M452 227V202M421 184H446M495 196H470" strokeWidth="9" stroke={c.snow} /></g>
      <path d={COLLINE} fill={c.mid} />
      {[[760, 250, 1.1], [806, 268, .8], [850, 284, 1], [180, 250, 1.1], [226, 246, .8], [1120, 252, 1], [1170, 238, 1.2]].map(([x, y, k]) => <path key={x} transform={`translate(${x} ${y}) scale(${k})`} d="M-4 14V-8A24 24 0 1 1 4 -8V14Z" fill={c.mid} />)}
      <path d="M560 268V238L582 222L604 238V268ZM604 268V196L614 172L624 196V268Z" fill={c.near} /><rect x="576" y="244" width="12" height="14" fill={c.fenetre} />
    </>
  ),
}
const DESSINS = { montagne: MONTAGNE, falaise: FALAISE, mer: MER, ville: VILLE, campagne: CAMPAGNE }

const ETOILES = [[90, 60], [180, 110], [262, 40], [330, 130], [402, 70], [470, 24], [610, 50], [640, 118], [790, 60], [846, 26], [900, 74], [1010, 40], [1090, 100], [1168, 56], [1230, 120]]
// Flocons et gouttes : réguliers mais décalés, pour ne pas voir la grille
const GOUTTES = Array.from({ length: 46 }, (_, i) => [(i * 197) % 1280, (i * 83) % 420, i % 3])

// `decor` : montagne, falaise, mer, ville ou campagne. `ciel` : neige ou pluie, quand il en tombe vraiment là-bas.
// `children` : le train, dessiné dans le paysage (accueil) ou posé par-dessus (intérieur)
export function Paysage({ c, decor = 'montagne', ciel = null, children }) {
  const { loin, milieu } = DESSINS[decor] || MONTAGNE
  return (
    <svg className="q9-paysage" aria-hidden="true" viewBox="0 0 1280 420" preserveAspectRatio="xMidYMax slice">
      {c.nuit && <g className="q9-etoiles" fill="#fff">{ETOILES.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 3 ? 1.8 : 2.8} />)}</g>}
      <circle cx="700" cy={decor === 'mer' ? 176 : decor === 'ville' ? 92 : 150} r="58" fill={c.sun} />
      <g className="q9-loin">{loin(c)}</g>
      <g className="q9-milieu">{milieu(c)}</g>
      {ciel && (
        <g className={`q9-tombe ${ciel}`} key={ciel}>
          {[-420, 0].map(y => <g key={y} transform={`translate(0 ${y})`}>{GOUTTES.map(([gx, gy, t], i) => (ciel === 'neige' ? <circle key={i} cx={gx} cy={gy} r={2 + t} fill="#fff" opacity=".85" /> : <path key={i} d={`M${gx} ${gy}l-5 ${16 + t * 5}`} stroke="#d6ecfa" strokeWidth="2" strokeLinecap="round" opacity=".6" />))}</g>)}
        </g>
      )}
      <path fillRule="evenodd" d={`M0 312H1280V420H0Z${ARCHES}`} fill={c.near} />
      {children}
    </svg>
  )
}

export function Train({ c }) {
  return (
    <g className="q9-train">
      <path d="M452 310V272Q452 264 460 264H770C806 264 826 288 834 310Z" fill="#fff" />
      <path d="M452 296H828L834 310H452Z" fill="#d13f1f" />
      <path d="M472 274H502V288H472ZM512 274H542V288H512ZM552 274H582V288H552ZM604 274H634V288H604ZM644 274H674V288H644ZM684 274H714V288H684ZM758 273H774C788 274 798 280 805 288H758Z" fill={c.near} />
      <path d="M592 264V310M724 264V310" stroke={c.near} strokeWidth="2" />
    </g>
  )
}

// Le train qui passe pendant que l'IA travaille
export const Roule = () => <div className="q9-lecture"><div aria-hidden="true"><svg viewBox="452 262 382 48"><Train c={{ near: '#2a1b44' }} /></svg></div></div>

// Le code-barres dessiné au bas des billets
export const Barres = () => <svg aria-hidden="true" width="104" height="44" viewBox="0 0 104 44"><path d="M2 0V44M8 0V44M17 0V44M22 0V44M33 0V44M39 0V44M44 0V44M55 0V44M64 0V44M69 0V44M80 0V44M86 0V44M95 0V44M101 0V44" stroke="#1d1838" strokeWidth="3" /></svg>

// ─── avatar ─────────────────────────────────────────────────────────────

// Le visage d'un voyageur, rangé avec lui dans le séjour (voyageur.avatar) et dans son compte (users/{uid}.avatar)
export const COULEURS = { corail: ['#ff7450', '#bfe0f3', 'Corail'], jaune: ['#ffc552', '#dcd2ff', 'Jaune'], menthe: ['#6fcf97', '#ffd3c4', 'Menthe'], violet: ['#a98bf0', '#ffe6a3', 'Violet'], bleu: ['#2f78b7', '#ffd98a', 'Bleu'] } // pull, fond, nom
export const PEAUX = { soleil: ['#ffd58a', 'Jaune'], claire: ['#f6d0b1', 'Claire'], doree: ['#e0a677', 'Dorée'], brune: ['#b97a4b', 'Brune'], foncee: ['#7d4d2e', 'Foncée'] }
export const TEINTES = { noir: ['#1b1420', 'Noir'], brun: ['#6b3a20', 'Brun'], roux: ['#c4562b', 'Roux'], blond: ['#e2a03a', 'Blond'], gris: ['#c9c5d6', 'Gris'] }
export const COUPES = { court: 'Courts', long: 'Longs', chignon: 'Chignon', boucles: 'Bouclés', aucun: 'Aucun' }
export const CHAPEAUX = { bonnet: 'Bonnet', casquette: 'Casquette', paille: 'Chapeau de paille', aucun: 'Aucun' }
export const SACS = { marine: ['#1f4668', 'Bleu'], violet: ['#7b5bc4', 'Violet'], vert: ['#25764d', 'Vert'], aucun: ['', 'Aucun'] }

const CHOIX = { couleur: COULEURS, peau: PEAUX, coupe: COUPES, cheveux: TEINTES, chapeau: CHAPEAUX, sac: SACS }
const chiffre = t => [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 99991, 7)

// Tant que la personne n'a rien choisi : une tenue tirée de son prénom, toujours la même, avec une peau neutre
export function visageDe(v) {
  const n = chiffre((v?.name || '').trim().toLowerCase()), de = (l, d) => Object.keys(l)[Math.floor(n / d) % Object.keys(l).length], a = v?.avatar || {}
  const base = { couleur: de(COULEURS, 1), peau: 'soleil', coupe: de(COUPES, 5), cheveux: de(TEINTES, 25), chapeau: de(CHAPEAUX, 125), sac: de(SACS, 500) }
  const propre = Object.fromEntries(Object.entries(CHOIX).map(([k, l]) => [k, typeof a[k] === 'string' && Object.hasOwn(l, a[k]) ? a[k] : base[k]]))
  return { ...propre, barbe: a.barbe === true }
}

// ─── Avatar ────────────────────────────────────────────────────────────

const N = '#1d1838'
const COIFFES = {
  court: c => <path d="M-21 -1Q-24 -25 0 -25T21 -1Q14 -12 0 -12T-21 -1Z" fill={c} />,
  long: c => <path d="M-22 26Q-28 -24 0 -25T22 26L14 22V-2Q4 -6 0 -13Q-6 -4 -14 -2V22Z" fill={c} />,
  chignon: c => <><circle cy="-28" r="9" fill={c} />{COIFFES.court(c)}</>,
  boucles: c => <g fill={c}>{[[-20, -4], [-18, -16], [-9, -24], [2, -26], [13, -22], [20, -12], [21, -1]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="8" />)}<path d="M-20 -8Q-18 -24 0 -25T20 -8Q12 -13 0 -13T-20 -8Z" /></g>,
}
const COUVRE = {
  bonnet: () => <><path d="M-23 -7Q-22 -32 0 -32T23 -7Z" fill="#ffc552" /><rect x="-25" y="-13" width="50" height="10" rx="5" fill="#fff" /><circle cy="-34" r="6" fill="#fff" /></>,
  casquette: () => <><path d="M-22 -9Q-22 -29 0 -29T22 -9Z" fill="#d13f1f" /><path d="M4 -12H34Q34 -5 24 -5H4Z" fill="#a82f14" /></>,
  paille: () => <><ellipse cy="-11" rx="34" ry="7" fill="#f0dba0" /><path d="M-18 -12Q-18 -32 0 -32T18 -12Z" fill="#f0dba0" /><path d="M-18 -16H18V-11H-18Z" fill="#d13f1f" /></>,
}

function Tete({ a }) {
  const peau = PEAUX[a.peau][0], teinte = TEINTES[a.cheveux][0]
  return (
    <>
      {a.sac !== 'aucun' && <path d="M-30 32Q-34 4 -20 2H20Q34 4 30 32V52H-30Z" fill={SACS[a.sac][0]} />}
      <path d="M-26 60Q-26 26 0 26T26 60Z" fill={COULEURS[a.couleur][0]} /><rect x="-7" y="14" width="14" height="16" rx="6" fill={peau} /><circle r="21" fill={peau} />
      {COIFFES[a.coupe]?.(teinte)}
      {a.barbe && <path d="M-20 2Q-20 24 0 24T20 2Q14 6 9 6Q0 3 -9 6Q-14 6 -20 2Z" fill={teinte} />}
      <circle cx="-7" cy="2" r="2.3" fill={N} /><circle cx="7" cy="2" r="2.3" fill={N} />
      <path d="M-6 9Q0 14 6 9" fill="none" stroke={a.barbe && a.cheveux === 'noir' ? '#fff' : N} strokeWidth="2.2" strokeLinecap="round" />
      {COUVRE[a.chapeau]?.()}
    </>
  )
}

// Le même visage partout. Le prénom est toujours écrit à côté : le dessin reste muet pour les lecteurs d'écran.
// `buste` : sans le rond, pour la fenêtre du train.
export function Visage({ v, taille = 40, buste }) {
  const id = useId(), a = visageDe(v)
  if (buste) return <svg className="q9-buste" aria-hidden="true" viewBox="-46 -46 92 92" preserveAspectRatio="xMidYMax meet"><g transform="translate(0 6)"><Tete a={a} /></g></svg>
  return (
    <svg className="q9-visage" aria-hidden="true" width={taille} height={taille} viewBox="-46 -46 92 92">
      <clipPath id={id}><circle r="46" /></clipPath>
      <g clipPath={`url(#${id})`}><circle r="46" fill={COULEURS[a.couleur][1]} /><g transform="translate(0 6)"><Tete a={a} /></g></g>
    </svg>
  )
}

const Rang = ({ titre, children }) => <fieldset className="q9-tenue"><legend>{titre}</legend><div>{children}</div></fieldset>
const Pastilles = ({ titre, l, vu, pose }) => <Rang titre={titre}>{Object.entries(l).map(([id, x]) => <button type="button" key={id} className="q9-teinte" aria-pressed={vu === id} aria-label={`${titre} : ${x.at(-1).toLowerCase()}`} style={{ background: x[0] }} onClick={() => pose(id)} />)}</Rang>
const Case = ({ on, nom, onClick, children }) => <button type="button" className="q9-tenue-case" aria-pressed={on} aria-label={children ? nom : undefined} onClick={onClick}>{children || nom}</button>

// Choisir son visage : le mien, ou celui d'un voyageur sans compte
export function MonVisage({ voyageur, moi, onSave, onClose }) {
  const [a, setA] = useState(() => visageDe(voyageur)), pose = k => v => setA(x => ({ ...x, [k]: v }))
  return (
    <Fenetre titre={moi ? 'Ton visage à bord' : `Le visage de ${voyageur.name}`} fermer="Annuler" onClose={onClose}>
      <div className="q9-tenue-vue"><Visage v={{ ...voyageur, avatar: a }} taille={150} /><b>{voyageur.name}</b></div>
      <Pastilles titre="Couleur" l={COULEURS} vu={a.couleur} pose={pose('couleur')} />
      <Pastilles titre="Peau" l={PEAUX} vu={a.peau} pose={pose('peau')} />
      <Rang titre="Cheveux">{Object.entries(COUPES).map(([id, nom]) => <Case key={id} nom={`Cheveux : ${nom.toLowerCase()}`} on={a.coupe === id} onClick={() => pose('coupe')(id)}><svg viewBox="-34 -40 68 70" aria-hidden="true"><circle r="21" fill={PEAUX[a.peau][0]} />{COIFFES[id]?.(TEINTES[a.cheveux][0])}</svg></Case>)}</Rang>
      <Pastilles titre="Teinte" l={TEINTES} vu={a.cheveux} pose={pose('cheveux')} />
      <Coche on={a.barbe} onChange={pose('barbe')}>Une barbe</Coche>
      <Rang titre="Chapeau">{Object.entries(CHAPEAUX).map(([id, nom]) => <Case key={id} nom={nom} on={a.chapeau === id} onClick={() => pose('chapeau')(id)}>{id !== 'aucun' && <svg viewBox="-38 -44 76 48" aria-hidden="true"><g stroke={N} strokeWidth="1">{COUVRE[id]()}</g></svg>}</Case>)}</Rang>
      <Rang titre="Sac">{Object.entries(SACS).map(([id, [c, nom]]) => <Case key={id} nom={id === 'aucun' ? nom : `Sac ${nom.toLowerCase()}`} on={a.sac === id} onClick={() => pose('sac')(id)}>{c && <svg viewBox="0 0 70 70" aria-hidden="true"><path d="M27 14V7H43V14" fill="none" stroke={c} strokeWidth="4" /><path d="M15 60V30Q15 14 35 14T55 30V60Z" fill={c} /><rect x="22" y="38" width="26" height="16" rx="4" fill="#fff" opacity=".85" /></svg>}</Case>)}</Rang>
      <button type="button" className="q9-btn q9-jaune q9-tenue-ok" onClick={() => { onSave(a); onClose() }}>C'est {moi ? 'moi' : 'bon'}</button>
    </Fenetre>
  )
}

// ─── ciel ───────────────────────────────────────────────────────────────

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

// ─── decor ──────────────────────────────────────────────────────────────

// Le décor dessiné derrière le train : choisi par l'organisateur, sinon deviné d'après la destination et le programme
export const DECORS = [
  { id: 'montagne', nom: 'Montagne' },
  { id: 'falaise', nom: 'Falaises' },
  { id: 'mer', nom: 'Mer' },
  { id: 'ville', nom: 'Ville' },
  { id: 'campagne', nom: 'Campagne' },
]

const mots = l => new RegExp(`(^|[^a-z])(${l})`)
// Du plus parlant au plus vague : l'activité passe avant le lieu
const INDICES = [
  ['falaise', mots('escalad|grimp|falaise|via ferrata|calanque|verdon|canyon|gorge|climb|cliff')],
  ['montagne', mots('ski|snowboard|raquette|glacier|alpinis|refuge|val d.isere|tignes|chamonix|les arcs|la plagne|courchevel|meribel|val thorens|alpe|deux alpes|megeve|annecy|grenoble|gavarnie|pyrenees|alpes|vosges|jura|montagne|mountain|mont |col du|lac de|alps|snow')],
  ['mer', mots('plage|beach|seaside|sea($|[^a-z])|coast|island|scuba|sailing|snorkel|sicily|corsica|brittany|greece|mer($|[^a-z])|surf|voile|plongee|ocean|ile($|[^a-z])|iles($|[^a-z])|cote d.azur|bretagne|corse|biarritz|nice($|[^a-z])|cannes|marseille|la rochelle|saint-malo|bali|santorin|grece|maldives|sardaigne|sicile|algarve|hossegor|arcachon|crete')],
  ['ville', mots('city|ville($|[^a-z])|paris|lyon|bordeaux|lille|nantes|toulouse|strasbourg|montpellier|londres|london|rome($|[^a-z])|madrid|barcelon|lisbonn|porto($|[^a-z])|berlin|amsterdam|bruxelles|prague|vienne|budapest|venise|florence|milan|turin|new york|tokyo|dublin|istanbul|copenhague|stockholm|musee|museum|town($|[^a-z])|lisbon|venice|vienna|brussels|copenhagen')],
  ['campagne', mots('campagne|countryside|farm|forest|woods|vineyard|tuscany|normandy|cycling|gite|ferme|velo|foret|vignoble|vigne|perigord|dordogne|provence|luberon|loire|normandie|alsace|auvergne|ardeche|toscane')],
]

export function decorDe(trip, lieu) {
  if (!trip) return 'montagne'
  if (DECORS.some(d => d.id === trip.decor)) return trip.decor
  const nom = sansAccents([lieu || trip.destination, trip.name, trip.subtitle].join(' ')), prevu = sansAccents((trip.days || []).flatMap(d => (d.activities || []).map(a => a.title)).join(' '))
  return (INDICES.find(([, r]) => r.test(nom)) || INDICES.find(([, r]) => r.test(prevu)) || ['montagne'])[0]
}

// Codes météo Open-Meteo : ce qui tombe du ciel
export const tombe = code => ([71, 73, 75, 77, 85, 86].includes(code) ? 'neige' : [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code) ? 'pluie' : null)

// Avant le départ, le train traverse le pays : la ville, puis la campagne, puis la destination.
// Un décor choisi à la main dans « Modifier » reste toujours affiché.
export function enChemin(trip, avant) {
  if (!OPTIONS.paysage || !(avant > 7) || trip?.options?.length || DECORS.some(d => d.id === trip?.decor)) return null
  return avant > 30 ? { decor: 'ville', dit: 'Le train est encore en ville.' } : { decor: 'campagne', dit: 'Le train traverse la campagne.' }
}
