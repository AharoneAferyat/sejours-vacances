import { useState } from 'react'
import { ChampDate, ChampHeure, Choix, Coche } from './Champs'
import Icon from './Icon'
import { combien } from '../utils/separe'
import { enLettres } from '../utils/texte'

const euros = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })

// Un moment proposé par l'IA : on le garde ou non, on le corrige, on le coupe en plusieurs.
// `jours` : liste [valeur, nom] pour changer de jour ; sans elle, on choisit une date.
export default function Moment({ a, garde, jours, metAJour, avecPrix, onGarde, onChange, onSepare, onSupprime }) {
  const [ouvert, setOuvert] = useState(!!a.neuf)
  const id = 'mo-' + a.cle
  return (
    <li className={`q9-moment${ouvert ? ' ouvert' : ''}`}>
      <div>
        <Coche on={garde} onChange={onGarde}>
          <b>{a.debut && `${a.debut} `}{a.titre || 'Nouveau moment'}</b>
          {(a.resume || (avecPrix && a.prix > 0)) && <small>{[a.resume, avecPrix && a.prix > 0 && euros(a.prix)].filter(Boolean).join(', ')}</small>}
          {avecPrix && a.description && <small>{a.description}</small>}
          {metAJour && <small className="q9-remplace">Met à jour « {metAJour} »</small>}
        </Coche>
        <button type="button" className="q9-rond" aria-expanded={ouvert} aria-label={`Modifier ${a.titre || 'ce moment'}`} onClick={() => setOuvert(o => !o)}><Icon name={ouvert ? 'croix' : 'crayon'} /></button>
      </div>
      {ouvert && (
        <div className="q9-moment-form">
          <div className="form-group"><label htmlFor={id}>Titre</label><input id={id} value={a.titre} maxLength={90} autoFocus={a.neuf} onChange={e => onChange({ titre: e.target.value })} placeholder="Cours de ski" /></div>
          <div className="form-row">
            <div className="form-group"><label htmlFor={id + 'd'}>Début</label><ChampHeure id={id + 'd'} etiquette="Début" value={a.debut} onChange={e => onChange({ debut: e.target.value })} /></div>
            <div className="form-group"><label htmlFor={id + 'f'}>Fin</label><ChampHeure id={id + 'f'} etiquette="Fin" value={a.fin} onChange={e => onChange({ fin: e.target.value })} /></div>
          </div>
          <div className="form-group"><label htmlFor={id + 'j'}>Jour</label>
            {jours ? <Choix id={id + 'j'} etiquette="Jour" value={a.jour} onChange={e => onChange({ jour: +e.target.value })}>{jours.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</Choix>
              : <ChampDate id={id + 'j'} etiquette="Jour" value={a.date} onChange={e => e.target.value && onChange({ date: e.target.value })} />}
          </div>
          <div className="form-group"><label htmlFor={id + 'r'}>En quelques mots</label><input id={id + 'r'} value={a.resume} maxLength={120} onChange={e => onChange({ resume: e.target.value })} /></div>
          <div className="q9-actions">
            <button type="button" className="btn" onClick={onSepare}><Icon name="separer" size={18} />Séparer en {enLettres(combien(a.titre))}</button>
            <button type="button" className="btn" onClick={onSupprime}><Icon name="corbeille" size={18} />Supprimer</button>
            <button type="button" className="btn btn-primary" onClick={() => setOuvert(false)}>C'est bon</button>
          </div>
        </div>
      )}
    </li>
  )
}

// Des petites choses à garder ou à enlever d'un geste : affaires, infos
export function Jetons({ titre, liste, nom, onRetire }) {
  return liste.length > 0 && (
    <div className="q9-jetons"><b>{titre}</b><ul>{liste.map((o, i) => <li key={i}>{nom(o)}<button type="button" aria-label={`Enlever ${nom(o)}`} onClick={() => onRetire(o)}><Icon name="croix" size={15} /></button></li>)}</ul></div>
  )
}
