import { useState } from 'react'
import Fenetre from '../components/Fenetre'
import { Choix, Coche, Menu } from '../components/Champs'
import { OPTIONS } from '../options'
import { genId, getTodayStr } from '../utils'
import { annulable, avertir } from '../utils/dire'
import { tripDates } from '../utils/presence'
import { jourNumero } from '../utils/texte'
import { convives, cuisiniers, enListe, ingredientsDe, MOMENTS, nomMoment, rangeRepas, regimesDe, tablee } from '../utils/repas'
import Regime from './Regime'

function UnRepas({ trip, moi, repas, onSave, onClose }) {
  const [r, setR] = useState({ plat: '', ingredients: '', qui: [], ...repas })
  const [courses, setCourses] = useState(true)
  const change = c => setR(x => ({ ...x, ...c }))
  const gens = trip.voyageurs || [], table = convives(trip, r), regimes = OPTIONS.regimes ? regimesDe(table) : []
  const enregistre = e => {
    e.preventDefault()
    if (!r.plat.trim() && !r.qui.length) return avertir('Écris le plat, ou choisis qui cuisine')
    onSave({ ...r, plat: r.plat.trim(), ingredients: ingredientsDe(r.ingredients).join(', ') }, courses)
  }
  return (
    <Fenetre titre={repas.id ? 'Modifier le repas' : 'Un repas'} onClose={onClose} fermer="Annuler">
      <form onSubmit={enregistre}>
        <div className="form-row">
          <div className="form-group"><label htmlFor="repas-jour">Quel jour ?</label><Choix id="repas-jour" etiquette="Jour" value={r.date} onChange={e => change({ date: e.target.value })}>{tripDates(trip).map(d => <option key={d} value={d}>{jourNumero(d)}</option>)}</Choix></div>
          <div className="form-group"><label htmlFor="repas-moment">Quel repas ?</label><Choix id="repas-moment" etiquette="Repas" value={r.moment} onChange={e => change({ moment: e.target.value })}>{MOMENTS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</Choix></div>
        </div>
        <div className="form-group"><label htmlFor="repas-plat">On mange quoi ?</label><input id="repas-plat" maxLength={80} value={r.plat} onChange={e => change({ plat: e.target.value })} placeholder="Raclette" /></div>
        <div className="form-group"><label>Qui cuisine ?</label><div className="q9-onglets petit" role="group" aria-label="Qui cuisine">{gens.map(v => <button type="button" key={v.id} aria-pressed={r.qui.includes(v.id)} onClick={() => change({ qui: r.qui.includes(v.id) ? r.qui.filter(x => x !== v.id) : [...r.qui, v.id] })}>{v.id === moi ? 'Moi' : v.name}</button>)}</div>
          <small>{table.length ? `${table.length} personne${table.length > 1 ? 's' : ''} à table.` : 'Personne n\'est là pour ce repas.'}</small></div>
        {regimes.length > 0 && <div className="q9-regimes"><b>À savoir avant de cuisiner</b><ul>{regimes.map(x => <li key={x.id}>{x.nom} : {x.texte}</li>)}</ul></div>}
        <div className="form-group"><label htmlFor="repas-ingredients">Les ingrédients, séparés par des virgules</label><textarea id="repas-ingredients" rows={2} maxLength={600} value={r.ingredients} onChange={e => change({ ingredients: e.target.value })} placeholder="Fromage à raclette, pommes de terre, 2 salades" /></div>
        {OPTIONS.courses && ingredientsDe(r.ingredients).length > 0 && <div className="form-group"><Coche on={courses} onChange={setCourses}>Les ajouter à la liste de courses</Coche><small>Ce qui y est déjà n'est pas ajouté deux fois.</small></div>}
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}

// Qui cuisine quel soir, pour combien, et ce qu'il faut acheter. `lecture` : séjour clos.
export default function Repas({ trip, moi, uid, lecture, onChange, onRegime, setTab }) {
  const [ouvert, setOuvert] = useState(null), [regime, setRegime] = useState(false), [passes, setPasses] = useState(false)
  const today = getTodayStr(), dates = tripDates(trip), jeSuis = trip.voyageurs?.find(v => v.id === moi)
  if (!dates.length) return null
  const debut = passes || dates.at(-1) < today ? '' : today, liste = debut || trip.repas?.length ? tablee(trip, moi, debut || dates[0]).filter(r => debut || !r.libre) : []
  const avant = rangeRepas(trip.repas).filter(r => r.date < today).length
  const libres = liste.filter(r => r.libre && !r.dehors).length, neuf = { date: dates.find(d => d >= today) || dates[0], moment: 'soir', qui: [moi] }
  const regimes = OPTIONS.regimes ? regimesDe(trip.voyageurs || []) : [], seul = (trip.voyageurs || []).length < 2
  const enregistre = (r, courses) => {
    let ajoutes = 0
    onChange(t => {
      const repas = r.id ? (t.repas || []).map(x => (x.id === r.id ? r : x)) : [...(t.repas || []), { ...r, id: genId('repas') }]
      const deja = new Set((t.courses || []).map(c => c.texte.toLowerCase())), neufs = OPTIONS.courses && courses ? ingredientsDe(r.ingredients).filter(x => !deja.has(x.toLowerCase())) : []
      ajoutes = neufs.length
      return { repas, ...(neufs.length && { courses: [...(t.courses || []), ...neufs.map(texte => ({ id: genId('course'), texte, pris: false, ...(r.plat && { plat: r.plat }) }))] }) }
    })
    setOuvert(null)
    if (ajoutes) avertir(`${ajoutes} ingrédient${ajoutes > 1 ? 's' : ''} ajouté${ajoutes > 1 ? 's' : ''} aux courses.`)
  }
  return (
    <section className="q9-soleil" id="repas"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Qui cuisine ?</h2>
        <p>{debut && libres ? `${libres > 1 ? `${libres} soirs n'ont` : 'Un soir n\'a'} encore rien de prévu.` : debut ? 'Tous les soirs ont leur dîner.' : 'Les repas du séjour.'} {seul ? '' : 'Le nombre de personnes suit les jours de chacun.'}</p>
        {regimes.length > 0 && <div className="q9-regimes"><b>À table</b><ul>{regimes.map(x => <li key={x.id}>{x.id === moi ? 'Toi' : x.nom} : {x.texte}</li>)}</ul></div>}
        <div className="q9-actions">
          {!lecture && debut && <button className="q9-btn q9-jaune" onClick={() => setOuvert(neuf)}>Ajouter un repas</button>}
          {OPTIONS.regimes && uid && jeSuis && !lecture && <button className="q9-btn" onClick={() => setRegime(true)}>Mes allergies et régimes</button>}
          {OPTIONS.courses && (trip.courses || []).some(c => !c.pris) && <button className="q9-lien" onClick={() => setTab('bagages')}>Voir les courses</button>}
        </div>
      </div>
      <div className="q9-carte">
        <ul className="q9-groupe q9-repas">{liste.map(r => {
          const qui = cuisiniers(trip, r, moi), n = convives(trip, r).length, dit = OPTIONS.regimes ? regimesDe(convives(trip, r)) : []
          if (r.dehors) return <li key={r.date + r.moment}><span><b>{nomMoment(r)}</b><small>Au programme : {r.dehors.title}</small></span></li>
          if (r.libre) return <li key={r.date + r.moment}><span><b>{nomMoment(r)}</b><small>Personne pour l'instant</small></span>{!lecture && <button className="q9-btn" aria-label={`Je cuisine ${nomMoment(r).toLowerCase()}`} onClick={() => setOuvert({ date: r.date, moment: r.moment, qui: [moi] })}>Je cuisine</button>}</li>
          return (
            <li key={r.id} data-ligne={r.id}>
              <span><b>{nomMoment(r)} : {r.plat || 'à décider'}</b><small>{[qui.length ? `Cuisiné par ${enListe(qui)}` : 'Personne aux fourneaux', n > 0 && `pour ${n}`].filter(Boolean).join(', ')}</small>{dit.length > 0 && <small className="q9-attention">{dit.map(x => `${x.nom} : ${x.texte}`).join(' ; ')}</small>}</span>
              {!lecture && !r.qui?.length && <button className="q9-btn" onClick={() => onChange(t => ({ repas: t.repas.map(x => (x.id === r.id ? { ...x, qui: [moi] } : x)) }))}>Je cuisine</button>}
              {!lecture && <Menu nom={`${nomMoment(r)}, ${r.plat || 'repas'}`} actions={[['Modifier', () => setOuvert(r), 'crayon'], ['Supprimer', () => annulable('Repas supprimé', () => onChange(t => ({ repas: t.repas.filter(x => x.id !== r.id) }))), 'corbeille']]} />}
            </li>
          )
        })}</ul>
        {!liste.length && <p className="q9-vide-liste">Aucun repas noté.</p>}
        {dates.at(-1) >= today && avant > 0 && <button className="q9-lien" onClick={() => setPasses(p => !p)}>{passes ? 'Cacher les repas passés' : `Voir les repas passés (${avant})`}</button>}
      </div>
    </div>
      {ouvert && <UnRepas trip={trip} moi={moi} repas={ouvert} onSave={enregistre} onClose={() => setOuvert(null)} />}
      {regime && <Regime voyageur={jeSuis} uid={uid} onSave={r => onRegime(moi, r)} onClose={() => setRegime(false)} />}
    </section>
  )
}
