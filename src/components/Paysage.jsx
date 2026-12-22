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

export function DessinSac() {
  return (
    <svg className="q9-sac" role="img" aria-label="Un sac à dos de randonnée" viewBox="0 0 400 440">
      <ellipse cx="205" cy="418" rx="150" ry="14" fill="#e09f22" />
      <path d="M150 74C150 14 250 14 250 74" fill="none" stroke="#1d1838" strokeWidth="14" />
      <rect x="84" y="52" width="232" height="52" rx="26" fill="#2f7fc4" /><circle cx="110" cy="78" r="14" fill="#bfe0f3" /><path d="M150 52V104M250 52V104" stroke="#1d1838" strokeWidth="10" />
      <path d="M92 170C92 116 130 96 200 96C270 96 308 116 308 170V372C308 402 290 416 262 416H138C110 416 92 402 92 372Z" fill="#d13f1f" />
      <path d="M250 100C290 108 308 130 308 170V372C308 402 290 416 262 416H236C262 330 268 200 250 100Z" fill="#a82f14" />
      <path d="M84 176C84 120 130 96 200 96C270 96 316 120 316 176C316 214 270 226 200 226C130 226 84 214 84 176Z" fill="#ea6a45" />
      <path d="M150 196V262M250 196V262" stroke="#1d1838" strokeWidth="12" /><rect x="138" y="244" width="24" height="22" rx="4" fill="#fff" /><rect x="238" y="244" width="24" height="22" rx="4" fill="#fff" />
      <rect x="122" y="286" width="156" height="106" rx="18" fill="#ea6a45" /><path d="M136 312H264" stroke="#1d1838" strokeWidth="5" /><path d="M250 312V332" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
      <path d="M308 262h26a10 10 0 0 1 10 10v112a14 14 0 0 1-14 14h-22Z" fill="#1c5f98" /><rect x="312" y="236" width="24" height="28" rx="5" fill="#fff" />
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
