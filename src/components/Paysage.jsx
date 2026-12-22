const ARCHES = [40, 150, 260, 370, 480, 590, 700, 810, 920, 1030, 1140].map(x => `M${x} 420V372A40 40 0 0 1 ${x + 80} 372V420Z`).join('')

// `children` : le train, dessiné dans le paysage (accueil) ou posé par-dessus (intérieur)
export function Paysage({ c, children }) {
  return (
    <svg className="q9-paysage" aria-hidden="true" viewBox="0 0 1280 420" preserveAspectRatio="xMidYMax slice">
      <circle cx="700" cy="150" r="58" fill={c.sun} />
      <g className="q9-loin">
        <path d="M0 270C90 230 130 170 210 150C260 138 290 190 350 200C430 210 470 96 560 84C620 78 650 160 730 176C810 190 850 110 930 100C1010 92 1060 190 1140 196C1200 200 1240 170 1280 160V420H0Z" fill={c.far} />
        <path d="M560 84C530 88 505 108 486 132L520 124L540 146L566 118L590 142L612 116C598 96 582 82 560 84ZM930 100C902 104 884 116 868 132L898 128L920 148L944 124L974 136L990 118C972 104 950 98 930 100Z" fill={c.snow} />
      </g>
      <path className="q9-milieu" d="M0 310C120 250 210 236 330 270C450 304 520 230 640 226C780 222 830 300 960 282C1080 266 1160 220 1280 244V420H0Z" fill={c.mid} />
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
