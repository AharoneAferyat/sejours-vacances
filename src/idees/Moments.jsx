import { useState } from 'react'
import { getTodayStr } from '../utils'
import { calcBalances } from '../utils/budget'
import { datesOf, tripDates } from '../utils/presence'
import { avantHeure, resasDu } from '../utils/resas'
import { rdvDu } from '../utils/rendezvous'
import { resteAFaire } from '../utils/taches'
import { ecart, enLettres } from '../utils/texte'
import { Coche } from '../components/Champs'
import MonBillet from '../components/MonBillet'

const s = n => (n > 1 ? 's' : '')
const argent = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 })
const TOUR = ['Les chargeurs dans les prises', 'La salle de bain et la douche', 'Sous le lit et dans les tiroirs', 'Le frigo et les placards', 'Les papiers et les clés']

// Où j'en suis, moi : quelqu'un qui part plus tôt a son propre dernier jour
export function momentDe(trip, vid) {
  const v = trip.voyageurs?.find(x => x.id === vid), d = v ? datesOf(v, trip) : tripDates(trip), today = getTodayStr()
  if (!d.length || trip.options?.length) return ''
  const avant = ecart(today, d[0]), reste = ecart(today, d.at(-1))
  if (avant === 1) return 'veille'
  if (reste < 0) return reste >= -14 ? 'retour' : ''
  // Une valise se refait souvent la veille au soir
  if (d.length > 1 && (reste === 0 || (reste === 1 && avant < 0 && new Date().getHours() >= 17))) return 'dernier'
  return avant < 0 ? 'sejour' : ''
}

function Billets({ resas, jaune }) {
  const [montre, setMontre] = useState(null)
  return <>
    {montre && <MonBillet r={montre} onClose={() => setMontre(null)} />}
    {resas.map(r => <li key={r.id}><span><b>{[r.heure, r.titre].filter(Boolean).join(' ')}</b><small>{[avantHeure(r) && `sois là à ${avantHeure(r)}`, r.lieu, r.place && `place ${r.place}`].filter(Boolean).join(', ')}</small></span>{(r.codes?.length > 0 || r.ref) && <button className={`q9-btn${jaune ? ' q9-jaune' : ''}`} onClick={() => setMontre(r)}>Mon billet</button>}</li>)}
  </>
}

function Veille({ trip, vid, setTab }) {
  const v = trip.voyageurs?.find(x => x.id === vid), jour = (v ? datesOf(v, trip) : tripDates(trip))[0], rdv = rdvDu(trip, jour), resas = resasDu(trip, jour, vid)
  const valise = trip.voyageurData?.[vid]?.valise || [], manque = valise.filter(i => !i.done), taches = resteAFaire(trip, vid)
  return (
    <section className="q9-nuit q9-instant">
      <div className="q9-in">
        <h2>Tu pars demain</h2>
        <ul>
          {rdv && <li><span><b>Rendez-vous {rdv.heure && `à ${rdv.heure}`}</b>{rdv.lieu && <small>{rdv.lieu}</small>}</span></li>}
          <Billets resas={resas} jaune />
          {!rdv && !resas.length && <li><span><b>Personne n'a noté l'heure du départ</b><small>Ajoute ton billet ou un rendez-vous pour l'avoir sous la main demain.</small></span><button className="q9-btn q9-jaune" onClick={() => setTab('infos')}>Ouvrir les infos</button></li>}
          <li><span><b>{!valise.length ? 'Ta valise est vide' : manque.length ? `${manque.length} affaire${s(manque.length)} à mettre dans ta valise` : 'Ta valise est prête'}</b>{manque.length > 0 && <small>{manque.slice(0, 4).map(i => i.text).join(', ')}{manque.length > 4 ? '…' : ''}</small>}</span>{(manque.length > 0 || !valise.length) && <button className="q9-btn q9-jaune" onClick={() => setTab('bagages')}>Finir ma valise</button>}</li>
          {taches.length > 0 && <li><span><b>{taches.length} chose{s(taches.length)} à faire avant de partir</b><small>{taches.slice(0, 3).map(t => t.texte).join(', ')}{taches.length > 3 ? '…' : ''}</small></span></li>}
        </ul>
      </div>
    </section>
  )
}

function Dernier({ trip, vid, onChange }) {
  const [tout, setTout] = useState(false)
  const v = trip.voyageurs?.find(x => x.id === vid), jour = (v ? datesOf(v, trip) : tripDates(trip)).at(-1), mien = trip.voyageurData?.[vid] || {}, fait = mien.retour || {}
  // Ce qui n'a pas été emporté ou a été consommé ne rentre pas
  const affaires = [...(mien.valise || []), ...(mien.sac || [])].filter(i => i.done && !i.consumed), lignes = [...TOUR.map((t, i) => ({ id: `tour${i}`, text: t })), ...affaires], reste = lignes.filter(i => !fait[i.id]).length
  const coche = (ids, on) => onChange(t => ({ voyageurData: { ...t.voyageurData, [vid]: { ...t.voyageurData?.[vid], retour: { ...t.voyageurData?.[vid]?.retour, ...Object.fromEntries(ids.map(id => [id, on])) } } } }))
  const resas = resasDu(trip, jour, vid).filter(r => r.type === 'transport')
  return (
    <section className="q9-soleil q9-instant">
      <div className="q9-in q9-duo q9-haut">
        <div>
          <h2>{jour === getTodayStr() ? 'On remballe' : 'Demain, on rentre'}</h2>
          <p>{reste ? `${reste === 1 ? 'Une' : enLettres(reste).replace(/^./, c => c.toUpperCase())} chose${s(reste)} à vérifier avant de fermer la porte.` : 'Tout est vérifié, bon retour !'}</p>
          {resas.length > 0 && <ul><Billets resas={resas} /></ul>}
        </div>
        <div className="q9-carte">
          <h3>La valise du retour</h3>
          <div className="q9-retour">{(tout ? lignes : lignes.slice(0, 9)).map(i => <Coche key={i.id} on={!!fait[i.id]} onChange={on => coche([i.id], on)}>{i.text}</Coche>)}</div>
          <div className="q9-actions">
            {lignes.length > 9 && <button className="q9-lien" onClick={() => setTout(x => !x)}>{tout ? 'En montrer moins' : `Voir les ${lignes.length - 9} autres`}</button>}
            {affaires.some(i => !fait[i.id]) && <button className="q9-lien" onClick={() => coche(affaires.map(i => i.id), true)}>Toutes mes affaires y sont</button>}
          </div>
        </div>
      </div>
    </section>
  )
}

function Retour({ trip, vid, fini, photos, setTab, onPhotos, onBilan, onTicket }) {
  const { debts } = calcBalances(trip.expenses || [], trip.voyageurs || [], trip), dois = debts.filter(d => d.from.id === vid), attends = debts.filter(d => d.to.id === vid)
  const comptes = [...dois.map(d => `Tu dois ${argent(d.amount)} à ${d.to.name}`), ...attends.map(d => `${d.from.name} te doit ${argent(d.amount)}`)]
  return (
    <section className="q9-bleu q9-instant">
      <div className="q9-in">
        <h2>Bien rentré{trip.voyageurs?.length > 1 && fini ? 's' : ''} ?</h2>
        <ul>
          <li><span><b>{comptes.length ? 'Il reste des comptes à régler' : trip.expenses?.length ? 'Les comptes sont réglés pour toi' : 'Aucune dépense du groupe notée'}</b>{comptes.length > 0 && <small>{comptes.slice(0, 4).join('. ')}.</small>}</span>{!trip.closed || comptes.length > 0 ? <button className="q9-btn" onClick={() => setTab('budget')}>{comptes.length ? 'Régler' : 'Voir les comptes'}</button> : null}</li>
          {fini && <li><span><b>{photos.length ? `${photos.length} photo${s(photos.length)} dans l'album` : 'L\'album est encore vide'}</b><small>Cinq photos au plus par journée, visibles par le groupe.</small></span><button className="q9-btn" onClick={onPhotos}>Ajouter mes photos</button></li>}
          {fini && onBilan && <li><span><b>Ton souvenir en image</b><small>Tes chiffres et ta photo, prêts pour une story.</small></span><button className="q9-btn" onClick={onBilan}>Le créer</button></li>}
          {fini && onTicket && <li><span><b>Le ticket de caisse du séjour</b><small>Ce que le groupe a dépensé, et qui doit combien.</small></span><button className="q9-btn" onClick={onTicket}>L'imprimer</button></li>}
        </ul>
      </div>
    </section>
  )
}

export default function Moments(p) {
  const m = momentDe(p.trip, p.vid)
  return m === 'veille' ? <Veille {...p} /> : m === 'dernier' ? <Dernier {...p} /> : m === 'retour' ? <Retour {...p} /> : null
}
