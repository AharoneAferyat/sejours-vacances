import { useId, useState } from 'react'
import Fenetre from '../components/Fenetre'
import { Coche } from '../components/Champs'
import { CHAPEAUX, COULEURS, COUPES, PEAUX, SACS, TEINTES, visageDe } from '../utils/avatar'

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
