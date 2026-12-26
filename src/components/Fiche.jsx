// Une activité, présentée partout pareil : chiffres, description, conseil, liens
import Icon from './Icon'
import { DIFFICULTY } from '../data/defaults'
import { escapeHtml, safeUrl } from '../utils/safe'
import { surLaCarte } from '../utils/lieux'

// Convertit **gras** et _italique_ en HTML
function renderMd(text) {
  if (!text) return ''
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/_(.+?)_/g, '<em>$1</em>')
}

const duree = m => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${m} min`)
const euros2 = p => { const n = +String(p).replace(',', '.'); return n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }) }
const prix = p => (/^\d+([.,]\d+)?$/.test(String(p)) ? `${euros2(p)} par personne` : p)

export function Faits({ act }) {
  const l = [
    act.startTime && ['heure', act.startTime + (act.endTime ? ` à ${act.endTime}` : '')],
    act.durationMin > 0 && ['heure', duree(+act.durationMin)],
    act.distanceKm > 0 && ['distance', `${String(act.distanceKm).replace('.', ',')} km`],
    act.dplus > 0 && ['monte', `${act.dplus} m de montée`],
    act.price && act.price !== '0' && ['prix', prix(act.price)],
  ].filter(Boolean)
  // « Facile » n'apprend rien sur un musée ou un dîner
  const niveau = DIFFICULTY.find(d => d.id === act.difficulty && (d.id !== 'facile' || act.distanceKm > 0 || act.dplus > 0))
  if (!l.length && !niveau) return null
  return <div className="q9-faits">{niveau && <span className={`badge badge-${niveau.id}`}>{niveau.label}</span>}{l.map(([i, t]) => <span className="stat" key={i + t}><Icon name={i} size={17} /> {t}</span>)}</div>
}

export function Details({ act }) {
  return <>
    {act.lieu && <p className="q9-fiche-texte"><b>Où :</b> <a href={surLaCarte(act.lieu)} target="_blank" rel="noreferrer">{act.lieu}</a></p>}
    {act.desc && <p className="q9-fiche-texte" dangerouslySetInnerHTML={{ __html: renderMd(act.desc) }} />}
    {act.tip && <p className="q9-fiche-conseil"><b>Conseil :</b> <span dangerouslySetInnerHTML={{ __html: renderMd(act.tip) }} /></p>}
    {act.gear?.length > 0 && <p className="q9-fiche-texte"><b>À prendre :</b> {act.gear.join(', ')}</p>}
    {act.links?.length > 0 && <p className="q9-fiche-liens">{act.links.map((l, i) => <a key={i} href={safeUrl(l.url)} target="_blank" rel="noreferrer">{l.label || 'Voir le lien'}</a>)}</p>}
  </>
}
