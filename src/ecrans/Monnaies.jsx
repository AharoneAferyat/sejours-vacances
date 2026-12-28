import { useEffect, useRef, useState } from 'react'
import { Choix } from './Elements'
import { prix, jourMois, periode } from '../utils/base'
import { DEVISES, connue, ecritTaux, enDevise, enEuros, nombreDe, nomDevise, signe, tauxDuJour } from '../utils/comptes'
import { deviseDe, devine } from '../utils/monnaies'
import { etapesDe } from '../utils/actions'

// Choisir une monnaie, trouver son taux, voir ce que ça fait en euros : pareil dans une dépense, une activité et le budget

// ─── Le taux ───────────────────────────────────────────────────────────

// Le taux du jour se cherche tout seul. `depart` : celui déjà enregistré, qu'on garde tant que la monnaie et le jour ne changent pas.
export function useTaux(devise, date, depart) {
  const [taux, setTaux] = useState(depart ? ecritTaux(depart) : '')
  const [etat, setEtat] = useState(null) // { date, ancien }, 'cherche', 'absent' ou 'main'
  const [ouvert, setOuvert] = useState(false)
  const pose = useRef(depart ? `${devise} ${date}` : '')
  useEffect(() => {
    const cle = `${devise} ${date}`
    if (devise === 'EUR' || pose.current === cle || pose.current === `${devise} main`) return
    pose.current = cle
    let la = true
    setEtat('cherche'); setTaux(''); setOuvert(false)
    tauxDuJour(devise, date).then(t => { if (la) { setTaux(t ? ecritTaux(t.taux) : ''); setEtat(t || 'absent') } })
    return () => { la = false }
  }, [devise, date])
  const ecris = v => { pose.current = `${devise} main`; setEtat('main'); setOuvert(true); setTaux(v.replace(/[^\d,.]/g, '')) }
  return { devise, taux, etat, ouvert, setOuvert, ecris, vaut: nombreDe(taux), autre: devise !== 'EUR' }
}

export function LigneTaux({ t, total }) {
  if (!t.autre) return null
  const { devise, taux, etat, vaut } = t
  return (
    <div className="q9-taux" role="status">
      {etat === 'cherche' ? <p>Je cherche le taux du jour…</p> : vaut > 0 ? <p><b>{total > 0 ? `= ${prix(enEuros(total, vaut))}` : 'Converti en euros'}</b> 1 € = {taux} {signe(devise)}{etat?.date ? `, ${etat.ancien ? 'dernier taux connu, du' : 'taux du'} ${jourMois(etat.date)}` : ''}</p>
        : <p>{etat === 'main' ? 'Écris ce que vaut 1 €.' : 'Je ne trouve pas le taux. Écris-le, ou choisis « Euro » et note la somme vue sur ton compte.'}</p>}
      {t.ouvert || (!(vaut > 0) && etat !== 'cherche') ? <label>1 € = <input name="taux" inputMode="decimal" maxLength={12} aria-label={`Ce que vaut 1 € en ${nomDevise(devise)}`} value={taux} onChange={e => t.ecris(e.target.value)} /> {signe(devise)}</label>
        : vaut > 0 && <button type="button" className="q9-lien" onClick={() => t.setOuvert(true)}>Changer le taux</button>}
    </div>
  )
}

// ─── Le choix ──────────────────────────────────────────────────────────

const ligne = ([k, n]) => <option key={k} value={k}>{`${n} (${signe(k)})`}</option>
export const ChoixMonnaie = ({ id, value, onChange }) => <Choix id={id} etiquette="Monnaie" value={value} onChange={e => onChange(e.target.value)}>{(connue(value) ? DEVISES : [[value, value], ...DEVISES]).map(ligne)}</Choix>

// La monnaie d'une étape : vide = celle du pays, trouvée par le site
export function MonnaieEtape({ id, etape, value, onChange }) {
  const trouvee = devine(etape) || 'EUR'
  return (
    <Choix id={id} etiquette="Monnaie sur place" value={value || ''} onChange={e => onChange(e.target.value)}>
      {[<option key="" value="">{`Automatique : ${nomDevise(trouvee)}`}</option>, ...DEVISES.map(ligne)]}
    </Choix>
  )
}

// ─── Sur place ─────────────────────────────────────────────────────────

// Dans le budget, dès qu'une étape n'est pas en euros : la monnaie de chacune, et une somme convertie en direct
export function MonnaiesSurPlace({ trip, onChange }) {
  const etapes = etapesDe(trip), plusieurs = etapes.length > 1
  if (!etapes.some(e => !['', 'EUR'].includes(deviseDe(e)))) return null
  const pose = (e, devise) => onChange(t => (t.destinations?.length ? { destinations: t.destinations.map(x => (x.id === e.id ? { ...x, devise } : x)) } : { devise }))
  return (
    <section id="monnaies" className="q9-soleil"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>{plusieurs ? 'La monnaie de chaque étape' : 'La monnaie sur place'}</h2>
        <p>Une dépense ou une activité prend la monnaie du jour. Les comptes du groupe restent en euros.</p>
      </div>
      <ul className="q9-carte q9-monnaies">{etapes.map((e, i) => <Sorte key={e.id || i} e={e} nom={plusieurs ? e.name : trip.destination || trip.name} onChoix={d => pose(e, d)} />)}</ul>
    </div></section>
  )
}

function Sorte({ e, nom, onChoix }) {
  const devise = deviseDe(e) || 'EUR', t = useTaux(devise, ''), [somme, setSomme] = useState('20'), n = nombreDe(somme)
  return (
    <li>
      <p><b>{nom}</b>{e.startDate && e.endDate && <small>{periode(e.startDate, e.endDate)}</small>}</p>
      <MonnaieEtape etape={e} value={e.devise} onChange={onChoix} />
      {t.autre && (t.vaut > 0
        ? <label className="q9-convertit"><input name="somme" inputMode="decimal" maxLength={9} aria-label={`Une somme en ${nomDevise(devise)}`} value={somme} onChange={x => setSomme(x.target.value.replace(/[^\d,.]/g, ''))} /> {signe(devise)} <b aria-live="polite">= {prix(enEuros(n, t.vaut))}</b></label>
        : <p className="q9-convertit">{t.etat === 'absent' ? 'Taux introuvable pour le moment.' : 'Je cherche le taux du jour…'}</p>)}
    </li>
  )
}

// « 30 £ (34,80 €) »
export const enDeux = (n, devise, euros) => `${enDevise(n, devise)} (${prix(euros)})`
