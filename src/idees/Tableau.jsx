import { useState } from 'react'
import Icon from '../components/Icon'
import { getTodayStr } from '../utils'
import { ecart, periode } from '../utils/texte'
import { demander } from '../utils/dire'
import { entreBillet } from '../utils/passage'
import { tripPhoto } from '../utils/tripPhoto'
import { Volets } from './SurPlace'

const sansAccent = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
// 03 JANV : trois ou quatre lettres, comme sur un vrai panneau. L'année seulement si ce n'est pas celle-ci.
const depart = d => (d ? `${d.slice(8)} ${sansAccent(new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'short' })).replace('.', '').slice(0, 4)}${d.slice(0, 4) === getTodayStr().slice(0, 4) ? '' : ' ' + d.slice(2, 4)}` : '?')

export function etatDe(t, today = getTodayStr()) {
  if (t.archived) return ['Archivé', 'parti']
  if (t.options?.length || t.dispos) return ['On hésite', 'hesite']
  if (!t.startDate) return ['Sans date', 'hesite']
  if ((t.endDate || t.startDate) < today) return ['Terminé', 'parti']
  if (t.startDate <= today) return ['En route', 'quai']
  return ecart(today, t.startDate) === 1 ? ['À quai', 'quai'] : ["À l'heure", 'heure']
}
// Les prochains d'abord, puis les séjours sans date, les passés du plus récent au plus ancien, et les archivés
const rang = (t, today) => (t.archived ? 3 : t.startDate && (t.endDate || t.startDate) < today ? 2 : t.startDate ? 0 : 1)

function Ligne({ t, actuel, mien, gestion, onSelect, onEdit, onDupliquer, onArchive, onDelete }) {
  const [ouvert, setOuvert] = useState(false), [etat, sorte] = etatDe(t), n = t.voyageurs?.length || 1
  const lieu = t.options?.length ? 'Vote en cours' : t.destinations?.length > 1 ? t.destinations.map(d => d.name).filter(Boolean)[0] : t.destination || t.name
  const retire = async () => await demander(gestion && !mien ? `Retirer cette personne de « ${t.name} » ? Le séjour continue pour les autres.` : mien ? `Supprimer « ${t.name} » pour tout le monde ? On ne peut pas revenir en arrière.` : `Quitter « ${t.name} » ? Le séjour reste chez les autres voyageurs.`) && onDelete(t.id)
  return (
    <li className={sorte}>
      <button className="q9-choisir" aria-current={actuel || undefined} aria-label={`${t.name}, ${t.startDate ? periode(t.startDate, t.endDate || t.startDate).toLowerCase() : 'sans date'}, ${n} voyageur${n > 1 ? 's' : ''}, ${etat.toLowerCase()}`}
        onClick={e => entreBillet(e.currentTarget, { photo: tripPhoto(t), nom: t.name }, () => onSelect(t.id))}>
        <span className="q9-dep-date"><Volets texte={depart(t.startDate)} /></span>
        <span className="q9-dep-lieu"><Volets large texte={sansAccent(lieu)} /><small>{t.name}</small></span>
        <span className="q9-dep-nb"><Volets texte={String(n)} /><small>à bord</small></span>
        <span className="q9-dep-etat">{etat}</span>
      </button>
      <button className="q9-dep-plus" aria-expanded={ouvert} aria-label={`Gérer ${t.name}`} onClick={() => setOuvert(x => !x)}><Icon name="plus" /></button>
      {ouvert && <div className="q9-dep-outils">
        <button onClick={() => onEdit(t)} aria-label={`Modifier ${t.name}`}>Modifier</button>
        {t.startDate && !gestion && <button onClick={() => onDupliquer(t)} aria-label={`Dupliquer ${t.name}`}>Dupliquer</button>}
        {!gestion && (t.archived || sorte === 'parti') && <button onClick={() => onArchive(t.id, !t.archived)}>{t.archived ? 'Désarchiver' : 'Archiver'}</button>}
        <button onClick={retire} aria-label={`${mien ? 'Supprimer' : gestion ? 'Retirer de' : 'Quitter'} ${t.name}`}>{mien ? 'Supprimer' : gestion ? 'Retirer' : 'Quitter'}</button>
      </div>}
    </li>
  )
}

// Le grand tableau des départs : tous mes séjours, une ligne chacun
export default function Tableau({ trips, trip, uid, gestion, onNew, ...actions }) {
  const today = getTodayStr()
  const l = [...trips].sort((a, b) => rang(a, today) - rang(b, today) || (rang(a, today) > 1 ? -1 : 1) * (a.startDate || '').localeCompare(b.startDate || ''))
  return (
    <div className="q9-departs-tableau">
      <div className="q9-dep-tete" aria-hidden="true"><span>Départ</span><span>Destination</span><span>À bord</span><span>État</span></div>
      <ul className="q9-sejours">{l.map(t => <Ligne key={t.id} t={t} actuel={t.id === trip?.id} mien={t.ownerUid === uid} gestion={gestion} {...actions} />)}</ul>
      {!gestion && <button className="q9-btn q9-jaune" onClick={onNew}>Nouveau séjour</button>}
    </div>
  )
}
