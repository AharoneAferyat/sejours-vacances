import { useState } from 'react'
import { ChampHeure } from './Champs'
import { arrivees, rdvDu, texteRdv } from '../utils/rendezvous'
import { getTodayStr } from '../utils'
import { cap, jourNumero } from '../utils/texte'
import { dayLabel } from '../utils/presence'

function FenetreRdv({ trip, date, onChange, onClose }) {
  const jours = arrivees(trip, date)
  const [rdv, setRdv] = useState(() => Object.fromEntries(jours.map(([d]) => [d, { heure: '', lieu: '', ...trip.rdv?.[d] }])))
  const change = (d, c) => setRdv(r => ({ ...r, [d]: { ...r[d], ...c } }))
  const enregistre = e => {
    e.preventDefault()
    onChange(t => ({ rdv: { ...t.rdv, ...Object.fromEntries(Object.entries(rdv).map(([d, r]) => [d, r.heure || r.lieu.trim() ? { heure: r.heure, lieu: r.lieu.trim() } : null])) } }))
    onClose()
  }
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()} onKeyDown={e => e.key === 'Escape' && onClose()}>
      <form className="modal q9-rdv" role="dialog" aria-modal="true" aria-label="Rendez-vous" style={{ maxWidth: 460 }} onSubmit={enregistre}>
        <h2>On se retrouve où ?</h2>
        <p>{jours.length > 1 ? 'Un rendez-vous par jour d\'arrivée. Chacun voit le sien sur son billet.' : 'Le rendez-vous s\'affiche sur le billet de chacun.'}</p>
        {jours.map(([d, qui]) => (
          <fieldset key={d}>
            <legend>{jourNumero(d)}</legend>
            {qui.length > 0 && <small>{cap(qui.join(', '))}</small>}
            <div className="form-row">
              <div className="form-group"><label htmlFor={`rdv-h-${d}`}>Heure</label><ChampHeure id={`rdv-h-${d}`} etiquette="Heure du rendez-vous" value={rdv[d].heure} onChange={e => change(d, { heure: e.target.value })} /></div>
              <div className="form-group"><label htmlFor={`rdv-l-${d}`}>Lieu</label><input id={`rdv-l-${d}`} value={rdv[d].lieu} maxLength={120} onChange={e => change(d, { lieu: e.target.value })} placeholder="Gare, quai, parking…" /></div>
            </div>
          </fieldset>
        ))}
        <div className="modal-actions"><button type="button" className="btn" onClick={onClose}>Annuler</button><button className="btn btn-primary">Enregistrer</button></div>
      </form>
    </div>
  )
}

// Le rendez-vous d'un jour d'arrivée, et le bouton pour le choisir
export default function Rendezvous({ trip, date, onChange }) {
  const [ouvert, setOuvert] = useState(false)
  const r = date && rdvDu(trip, date), modifiable = date >= getTodayStr() && !trip.closed
  if (!date || (!r && !modifiable)) return null
  return (
    <div className="q9-rendezvous">
      {r && <p><small>Rendez-vous, {dayLabel(date)}</small><b>{texteRdv(r)}</b></p>}
      {modifiable && <button type="button" className="q9-lien" onClick={() => setOuvert(true)}>{r ? 'Modifier' : `Ajouter un rendez-vous pour le ${dayLabel(date)}`}</button>}
      {ouvert && <FenetreRdv trip={trip} date={date} onChange={onChange} onClose={() => setOuvert(false)} />}
    </div>
  )
}
