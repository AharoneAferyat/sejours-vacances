import { useState } from 'react'
import Fenetre from '../components/Fenetre'
import { ChampHeure, Choix, Coche, Menu } from '../components/Champs'
import { genId, getTodayStr } from '../utils'
import { annulable, avertir } from '../utils/dire'
import { nombreDe } from '../utils/devises'
import { datesOf, tripDates } from '../utils/presence'
import { cap, jourCourt, jourNumero } from '../utils/texte'
import { enListe } from '../utils/repas'
import { aBord, nomSens, placesLibres, rangeVoitures, sansPlace, SENS } from '../utils/voitures'

function UneVoiture({ trip, moi, voiture, onSave, onClose }) {
  const [v, setV] = useState({ passagers: [], places: 3, heure: '', lieu: '', ...voiture }), [retour, setRetour] = useState(false)
  const change = c => setV(x => ({ ...x, ...c })), gens = trip.voyageurs || [], dates = tripDates(trip)
  const jourDe = (sens, vid) => { const l = datesOf(gens.find(x => x.id === vid) || {}, trip); return (sens === 'retour' ? l.at(-1) : l[0]) || '' }
  const monte = id => change({ passagers: v.passagers.some(p => p.vid === id) ? v.passagers.filter(p => p.vid !== id) : [...v.passagers, { vid: id, ou: '' }] })
  const enregistre = e => {
    e.preventDefault()
    if (v.passagers.length > +v.places) return avertir(`Il y a ${v.passagers.length} passagers pour ${v.places} place${+v.places > 1 ? 's' : ''}.`)
    const propre = { ...v, places: +v.places, lieu: v.lieu.trim(), passagers: v.passagers.map(p => ({ ...p, ou: (p.ou || '').trim() })) }
    onSave(propre, retour && v.sens === 'aller' ? { ...propre, sens: 'retour', date: jourDe('retour', v.vid), heure: '', lieu: '', passagers: propre.passagers.map(p => ({ ...p, ou: '' })) } : null)
  }
  return (
    <Fenetre titre={voiture.id ? 'Modifier la voiture' : 'Une voiture'} onClose={onClose} fermer="Annuler">
      <form onSubmit={enregistre}>
        <div className="form-row">
          <div className="form-group"><label htmlFor="voit-qui">Qui conduit ?</label><Choix id="voit-qui" etiquette="Qui conduit" value={v.vid} onChange={e => change({ vid: e.target.value, passagers: v.passagers.filter(p => p.vid !== e.target.value) })}>{gens.map(x => <option key={x.id} value={x.id}>{x.id === moi ? 'Moi' : x.name}</option>)}</Choix></div>
          <div className="form-group"><label htmlFor="voit-places">Places pour les autres</label><Choix id="voit-places" etiquette="Places" value={v.places} onChange={e => change({ places: e.target.value })}>{[1, 2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n}</option>)}</Choix></div>
        </div>
        <div className="form-group"><label htmlFor="voit-sens">Quel trajet ?</label><Choix id="voit-sens" etiquette="Trajet" value={v.sens} onChange={e => change({ sens: e.target.value, ...(e.target.value !== 'autre' && { date: jourDe(e.target.value, v.vid) }) })}>{SENS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</Choix></div>
        <div className="form-row">
          {dates.length > 0 && <div className="form-group"><label htmlFor="voit-jour">Quel jour ?</label><Choix id="voit-jour" etiquette="Jour" value={v.date} onChange={e => change({ date: e.target.value })}>{dates.map(d => <option key={d} value={d}>{jourNumero(d)}</option>)}</Choix></div>}
          <div className="form-group"><label htmlFor="voit-heure">Départ à</label><ChampHeure id="voit-heure" etiquette="Heure du départ" value={v.heure} onChange={e => change({ heure: e.target.value })} /></div>
        </div>
        <div className="form-group"><label htmlFor="voit-lieu">D'où part la voiture ?</label><input id="voit-lieu" maxLength={100} value={v.lieu} onChange={e => change({ lieu: e.target.value })} placeholder="Gare de Lyon, côté parking" /></div>
        {gens.length > 1 && <div className="form-group"><label>Qui monte ?</label><div className="q9-onglets petit" role="group" aria-label="Qui monte">{gens.filter(x => x.id !== v.vid).map(x => <button type="button" key={x.id} aria-pressed={v.passagers.some(p => p.vid === x.id)} onClick={() => monte(x.id)}>{x.id === moi ? 'Moi' : x.name}</button>)}</div>
          <small>{v.passagers.length < +v.places ? 'Les autres peuvent aussi monter eux-mêmes.' : v.passagers.length > +v.places ? 'Il n\'y a pas assez de places.' : 'La voiture est pleine.'}</small></div>}
        {v.passagers.map(p => <div className="form-group" key={p.vid}><label htmlFor={`voit-${p.vid}`}>{p.vid === moi ? 'Où te prendre ?' : `Où prendre ${gens.find(x => x.id === p.vid)?.name} ?`} (facultatif)</label><input id={`voit-${p.vid}`} maxLength={100} value={p.ou} onChange={e => change({ passagers: v.passagers.map(x => (x.vid === p.vid ? { ...x, ou: e.target.value } : x)) })} placeholder="Au départ" /></div>)}
        {!voiture.id && v.sens === 'aller' && dates.length > 1 && <div className="form-group"><Coche on={retour} onChange={setRetour}>Créer aussi le retour</Coche></div>}
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}

function Monter({ depart, nom, onSave, onClose }) {
  const [ou, setOu] = useState(depart)
  return (
    <Fenetre titre={`Dans la voiture de ${nom}`} onClose={onClose} fermer="Annuler">
      <form onSubmit={e => { e.preventDefault(); onSave(ou.trim()) }}>
        <div className="form-group"><label htmlFor="monter-ou">Où te prendre ? (facultatif)</label><input id="monter-ou" maxLength={100} value={ou} onChange={e => setOu(e.target.value)} placeholder="Laisse vide si tu viens au départ" /></div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>C'est noté</button>
      </form>
    </Fenetre>
  )
}

function Essence({ voiture, nom, moi, onSave, onClose }) {
  const [montant, setMontant] = useState(''), [avec, setAvec] = useState(true)
  const l = avec ? aBord(voiture) : voiture.passagers.map(p => p.vid), somme = nombreDe(montant)
  return (
    <Fenetre titre="Partager l'essence" onClose={onClose} fermer="Annuler">
      <form onSubmit={e => { e.preventDefault(); if (!(somme > 0)) return avertir('Il manque la somme'); onSave(Math.round(somme * 100) / 100, l) }}>
        <div className="form-group"><label htmlFor="essence">Essence et péages, en euros</label><input id="essence" inputMode="decimal" maxLength={9} value={montant} onChange={e => setMontant(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="45" /></div>
        <div className="form-group"><Coche on={avec} onChange={setAvec}>{voiture.vid === moi ? 'Je paie ma part aussi' : `${nom} paie sa part aussi`}</Coche></div>
        <p style={{ marginBottom: '1rem' }}>{somme > 0 ? `${(somme / l.length).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })} par personne, à ${l.length}.` : `Partagé entre ${l.length} personne${l.length > 1 ? 's' : ''}.`} La dépense est notée comme payée par {voiture.vid === moi ? 'toi' : nom}.</p>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Ajouter au budget</button>
      </form>
    </Fenetre>
  )
}

// Qui conduit, qui monte avec qui, et l'essence partagée
export default function Voitures({ trip, moi, lecture, onChange, onDepense }) {
  const [ouvert, setOuvert] = useState(null) // ['voiture' | 'monter' | 'essence', voiture]
  const gens = trip.voyageurs || [], nom = id => gens.find(v => v.id === id)?.name || 'un voyageur', l = rangeVoitures((trip.voitures || []).filter(v => gens.some(x => x.id === v.vid)))
  if (gens.length < 2) return null
  const maj = (id, fn) => onChange(t => ({ voitures: (t.voitures || []).map(v => (v.id === id ? { ...v, ...fn(v) } : v)) })), ferme = () => setOuvert(null)
  const fini = !!trip.endDate && trip.endDate < getTodayStr(), mesDates = datesOf(gens.find(v => v.id === moi) || {}, trip)
  const pietons = ['aller', 'retour'].map(s => [s, sansPlace(trip, s)]).filter(([, x]) => x.length)
  const enregistre = (v, retour) => { onChange(t => ({ voitures: v.id ? t.voitures.map(x => (x.id === v.id ? v : x)) : [...(t.voitures || []), { ...v, id: genId('voiture') }, ...(retour ? [{ ...retour, id: genId('voiture') }] : [])] })); ferme() }
  if (fini && !l.length) return null
  return (
    <section className="q9-soleil" id="voitures"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Les voitures</h2>
        <p>{!l.length ? 'Quelqu\'un vient en voiture ? Notez qui conduit, qui monte et où passer le prendre.' : 'Chacun choisit sa place. L\'essence se partage ensuite dans le budget.'}</p>
        {pietons.map(([s, x]) => <p key={s}><b>{nomSens(s)}, sans voiture :</b> {enListe(x.map(v => (v.id === moi ? 'toi' : v.name)))}.</p>)}
        {!lecture && !fini && <div className="q9-actions"><button className="q9-btn q9-jaune" onClick={() => setOuvert(['voiture', { vid: moi, sens: 'aller', date: mesDates[0] || '' }])}>Ajouter une voiture</button></div>}
      </div>
      {l.length > 0 && <div className="q9-voitures">{l.map(v => {
        const monte = v.passagers?.find(p => p.vid === moi), libres = placesLibres(v), autre = l.some(x => x !== v && x.sens === v.sens && x.date === v.date && aBord(x).includes(moi))
        return (
          <article key={v.id} className="q9-carte" data-ligne={v.id}>
            <h3>{v.vid === moi ? 'Ta voiture' : `La voiture de ${nom(v.vid)}`}</h3>
            <p>{cap([nomSens(v.sens).toLowerCase(), v.date && jourCourt(v.date), v.heure && `départ à ${v.heure}`, v.lieu && `depuis ${v.lieu}`].filter(Boolean).join(', ')).replace(/\.$/, '')}.</p>
            {v.passagers?.length > 0 && <ul>{v.passagers.map(p => <li key={p.vid}><b>{p.vid === moi ? 'Toi' : nom(p.vid)}</b>{p.ou && <small>À prendre : {p.ou}</small>}</li>)}</ul>}
            <p>{libres ? `${libres} place${libres > 1 ? 's' : ''} libre${libres > 1 ? 's' : ''}.` : 'Complet.'}</p>
            {!lecture && <div className="q9-actions">
              {!fini && v.vid !== moi && !monte && !autre && libres > 0 && <button className="q9-btn q9-jaune" onClick={() => setOuvert(['monter', v])}>Je monte</button>}
              {!fini && monte && <><button className="q9-lien" onClick={() => setOuvert(['monter', v])}>{monte.ou ? 'Changer le lieu' : 'Où me prendre'}</button><button className="q9-lien" onClick={() => annulable('Tu es descendu de la voiture', () => maj(v.id, x => ({ passagers: x.passagers.filter(p => p.vid !== moi) })))}>Je descends</button></>}
              {v.passagers?.length > 0 && <button className="q9-btn" onClick={() => setOuvert(['essence', v])}>Partager l'essence</button>}
              <Menu nom={`Voiture de ${nom(v.vid)}`} actions={[['Modifier', () => setOuvert(['voiture', v]), 'crayon'], ['Supprimer', () => annulable('Voiture supprimée', () => onChange(t => ({ voitures: t.voitures.filter(x => x.id !== v.id) }))), 'corbeille']]} />
            </div>}
          </article>
        )
      })}</div>}
    </div>
      {ouvert?.[0] === 'voiture' && <UneVoiture trip={trip} moi={moi} voiture={ouvert[1]} onSave={enregistre} onClose={ferme} />}
      {ouvert?.[0] === 'monter' && <Monter nom={nom(ouvert[1].vid)} depart={ouvert[1].passagers?.find(p => p.vid === moi)?.ou || ''} onClose={ferme}
        onSave={ou => {
          // Quelqu'un a pu prendre la dernière place pendant que la fenêtre était ouverte
          const v = trip.voitures?.find(x => x.id === ouvert[1].id), la = v?.passagers?.some(p => p.vid === moi)
          if (!v || (!la && !placesLibres(v))) avertir('La dernière place vient d\'être prise.')
          else maj(v.id, x => ({ passagers: la ? x.passagers.map(p => (p.vid === moi ? { ...p, ou } : p)) : [...(x.passagers || []), { vid: moi, ou }] }))
          ferme()
        }} />}
      {ouvert?.[0] === 'essence' && <Essence voiture={ouvert[1]} nom={nom(ouvert[1].vid)} moi={moi} onClose={ferme} onSave={(amount, participants) => { const v = ouvert[1]; onDepense({ label: `Essence, voiture de ${nom(v.vid)}`, amount, category: 'transport', type: 'common', payerId: v.vid, participants, date: v.date || '' }); ferme() }} />}
    </section>
  )
}
