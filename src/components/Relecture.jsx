import { enDevise } from '../utils/devises'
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
          {a.pour === 'moi' && <small className="q9-pour">Pour toi</small>}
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
          <div className="form-group"><label htmlFor={id + 'q'}>Pour qui ?</label><PourQui id={id + 'q'} nom={a.titre} value={a.pour} onChange={pour => onChange({ pour })} /></div>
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

// Pour moi, ou pour le groupe : la même question partout
export const PourQui = ({ id, nom, value, onChange }) => (
  <Choix id={id} etiquette={`${nom || 'Ce moment'}, pour qui`} value={value === 'moi' ? 'moi' : 'groupe'} onChange={e => onChange(e.target.value)}>
    <option value="moi">Pour moi</option>
    <option value="groupe">Pour le groupe</option>
  </Choix>
)

// Billets, réservations et infos lus dans les documents
export function ARanger({ titre, note, liste, nom, detail, onChange, onRetire }) {
  return liste.length > 0 && (
    <fieldset className="q9-ranger">
      <legend>{titre}</legend>
      {note && <p className="q9-note">{note}</p>}
      <ul>{liste.map((o, i) => (
        <li key={i}>
          <div><b>{nom(o)}</b>{detail(o) && <small>{detail(o)}</small>}{o.codes?.length > 0 && <small className="q9-remplace">{o.codes.length > 1 ? `${o.codes.length} QR codes trouvés` : 'QR code trouvé'}</small>}</div>
          <PourQui nom={nom(o)} value={o.pour} onChange={pour => onChange(o, { pour })} />
          <button type="button" className="q9-rond" aria-label={`Enlever ${nom(o)}`} onClick={() => onRetire(o)}><Icon name="croix" /></button>
        </li>
      ))}</ul>
    </fieldset>
  )
}

// Une somme lue sur un billet ou une facture : montant à vérifier, pour soi ou pour le groupe
export function Depense({ d, onChange, onSupprime }) {
  const nom = d.titre || 'cette dépense'
  return (
    <li className="q9-depense">
      <div className="q9-depense-nom">
        {d.neuf ? <input value={d.titre} maxLength={90} autoFocus aria-label="Nom de la dépense" placeholder="Logement" onChange={e => onChange({ titre: e.target.value })} />
          : <Coche on={d.garde} onChange={garde => onChange({ garde })}>
            <b>{d.titre}</b>
            {d.deja ? <small>Déjà dans ton budget</small> : !d.montant ? <small className="q9-remplace">{d.ecrit ? `${d.ecrit} sur le document : écris le prix en euros` : "Le prix n'est pas écrit : ajoute-le si tu le connais"}</small> : d.devise && <small>{enDevise(d.montantDevise, d.devise)} sur le document, convertis au taux du jour</small>}
          </Coche>}
        {d.neuf && <button type="button" className="q9-rond" aria-label={`Enlever ${nom}`} onClick={onSupprime}><Icon name="croix" /></button>}
      </div>
      {d.garde && (
        <div className="q9-depense-prix">
          <label><input value={d.montant} inputMode="decimal" maxLength={9} aria-label={`Montant de ${nom} en euros`} placeholder="0" onChange={e => onChange({ montant: e.target.value.replace(/[^\d,.]/g, ''), devise: undefined })} /> €</label>
          <Choix etiquette={`${nom}, pour qui`} value={d.pour} onChange={e => onChange({ pour: e.target.value })}>
            <option value="perso">Pour moi</option>
            <option value="common">Pour le groupe</option>
          </Choix>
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
