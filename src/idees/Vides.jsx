const N = '#1d1838'
// Les dessins des pages vides : le quai, la valise ouverte, le ticket à zéro
const DESSINS = {
  quai: <>
    <rect width="372" height="250" fill="#3c87bd" /><circle cx="300" cy="60" r="26" fill="#fff0bf" />
    <path d="M0 145L60 101L100 125L167 67L223 122L275 91L372 145V250H0Z" fill="#8fb3d3" /><path d="M167 67L145 87L160 84L171 91L186 84Z" fill="#fff" /><path d="M0 176Q93 142 186 166T372 162V250H0Z" fill="#5b87ad" />
    <rect y="196" width="372" height="54" fill="#1f4668" /><path d="M0 196H372" stroke="#ffc552" strokeWidth="7" />
    <path d="M60 196V84M60 90H150" stroke={N} strokeWidth="7" /><circle cx="118" cy="116" r="24" fill="#fff" stroke={N} strokeWidth="5" /><path d="M118 116V101M118 116H128" stroke={N} strokeWidth="4" strokeLinecap="round" />
    <path d="M196 172H306M204 172V196M298 172V196M196 150H306" stroke={N} strokeWidth="8" strokeLinecap="round" />
  </>,
  valise: <>
    <rect width="372" height="250" fill="#bfe0f3" /><path d="M70 60Q70 40 90 40H282Q302 40 302 60V130H70Z" fill="#1f4668" /><path d="M86 56H286V130H86Z" fill="#e9f3fa" />
    <path d="M58 130H314V196Q314 212 298 212H74Q58 212 58 196Z" fill="#2a6fa8" /><path d="M158 130Q186 154 214 130" fill="none" stroke={N} strokeWidth="6" /><path d="M104 74H268M104 92H268" stroke="#b7cfe0" strokeWidth="4" strokeDasharray="10 9" />
  </>,
  ticket: <>
    <rect width="372" height="250" fill="#c93a1b" />
    <g className="q9-vide-ticket"><path d="M116 28H256V212L242 204L228 212L214 204L200 212L186 204L172 212L158 204L144 212L130 204L116 212Z" fill="#fff" /><text x="186" y="76" textAnchor="middle" fill={N} fontFamily="'Big Shoulders Display', Impact, sans-serif" fontWeight="800" fontSize="40">0,00 €</text><path d="M138 102H234M138 124H234M138 146H200" stroke="#d6d1e2" strokeWidth="7" strokeLinecap="round" /></g>
  </>,
}

export default function Vide({ dessin, titre, children, bouton, onClick }) {
  return (
    <div className="q9-rien">
      <svg viewBox="0 0 372 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true">{DESSINS[dessin]}</svg>
      <div><h3>{titre}</h3><p>{children}</p>{bouton && <button className="q9-btn q9-jaune" onClick={onClick}>{bouton}</button>}</div>
    </div>
  )
}
