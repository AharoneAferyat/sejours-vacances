import { useState } from 'react'
import { getTodayStr } from '../utils'
import { annulable } from '../utils/dire'
import { echange, echangeJours, LOIN } from '../utils/bonJour'
import { dansCombien, lieuxDe } from '../utils/meteoValise'
import { usePrevisions } from '../hooks/usePrevisions'
import { cap, jourSemaine } from '../utils/texte'
import { enListe } from '../utils/repas'

const lit = cle => { try { return JSON.parse(localStorage.getItem(cle)) || [] } catch { return [] } }

// « Samedi est pluvieux, dimanche s'annonce beau » : échanger les deux journées, ou laisser comme ça
export default function BonJour({ trip, onChange }) {
  const cle = `q9_beaujour:${trip.id}`, today = getTodayStr()
  const [refus, setRefus] = useState(() => lit(cle))
  const lieux = lieuxDe(trip, null, today), avant = dansCombien(lieux, today)
  const jours = usePrevisions(lieux, avant !== null && avant <= LOIN), e = echange(trip, jours, today, refus)
  if (!e) return null
  const laisse = () => { const l = [...refus, e.id].slice(-30); setRefus(l); try { localStorage.setItem(cle, JSON.stringify(l)) } catch {} }
  const noms = l => enListe(l.map(a => `« ${a.title} »`)), de = jourSemaine(e.de.date), vers = jourSemaine(e.vers.date), un = e.sorties.length === 1
  return (
    <div className="q9-beaujour" role="status">
      <p><b>{e.pourquoi} {de}, beau temps {vers}.</b> {noms(e.sorties)} {un ? 'serait' : 'seraient'} mieux {vers}.{e.retours.length > 0 && ` ${cap(noms(e.retours))} ${e.retours.length === 1 ? 'passerait' : 'passeraient'} à ${de}.`}</p>
      <div>
        <button className="q9-btn q9-jaune" onClick={() => annulable('Journées échangées', () => onChange(t => echangeJours(t, e)))}>Échanger</button>
        <button className="q9-lien" onClick={laisse}>Laisser comme ça</button>
      </div>
    </div>
  )
}
