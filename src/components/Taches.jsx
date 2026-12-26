import { useState } from 'react'
import { genId, getTodayStr } from '../utils'
import { annulable } from '../utils/dire'
import { estFaite, rangeTaches } from '../utils/taches'
import { ecart, enLettres, jourMois } from '../utils/texte'
import { ChampDate, Choix, Coche, Menu } from './Champs'
import Fenetre from './Fenetre'

const IDEES = ['Réserver le train', 'Réserver le logement', "Vérifier les papiers d'identité", 'Louer le matériel', 'Prendre une assurance', 'Faire garder le chat']

const quand = pour => {
  const n = ecart(getTodayStr(), pour)
  return n < 0 ? `En retard, c'était pour le ${jourMois(pour)}` : n === 0 ? "À faire aujourd'hui" : n === 1 ? 'Pour demain' : `Avant le ${jourMois(pour)}`
}

function Modifier({ tache, voyageurs, moi, fin, onSave, onClose }) {
  const [t, setT] = useState(tache)
  const change = c => setT(x => ({ ...x, ...c }))
  return (
    <Fenetre titre="À faire" onClose={onClose} fermer="Annuler">
      <form onSubmit={e => { e.preventDefault(); if (t.texte.trim()) onSave({ ...t, texte: t.texte.trim() }) }}>
        <div className="form-group"><label htmlFor="tache-texte">Quoi ?</label><input id="tache-texte" value={t.texte} maxLength={120} onChange={e => change({ texte: e.target.value })} /></div>
        <div className="form-group"><label htmlFor="tache-qui">Qui s'en occupe ?</label>
          <Choix id="tache-qui" etiquette="Qui s'en occupe" value={t.vid || ''} onChange={e => change({ vid: e.target.value })}>
            <option value="">Personne pour l'instant</option>
            {voyageurs.map(v => <option key={v.id} value={v.id}>{v.id === moi ? 'Moi' : v.name}</option>)}
            {voyageurs.length > 1 && <option value="chacun">Chacun doit le faire</option>}
          </Choix></div>
        <div className="form-group"><label htmlFor="tache-pour">Pour quand ? (facultatif)</label><ChampDate id="tache-pour" etiquette="Pour quand" value={t.pour || ''} au={fin} onChange={e => change({ pour: e.target.value })} />
          {t.pour && <button type="button" className="q9-lien" onClick={() => change({ pour: '' })}>Sans date</button>}</div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}

// La liste du groupe avant le départ : qui fait quoi, et pour quand
export default function Taches({ trip, moi, onChange }) {
  const [texte, setTexte] = useState('')
  const [ouverte, setOuverte] = useState(null)
  const parti = !!trip.startDate && trip.startDate <= getTodayStr() // sur place, on ne propose plus de réserver le train
  const taches = trip.taches || [], voyageurs = trip.voyageurs || []
  const change = fn => onChange(t => ({ taches: fn(t.taches || []) }))
  const deja = new Set(taches.map(t => t.texte.toLowerCase()))
  const nouvelle = t => ({ id: genId('tache'), texte: t.trim().slice(0, 120), vid: '', pour: '', fait: false })
  const ajoute = t => { if (t.trim() && !deja.has(t.trim().toLowerCase())) change(l => [...l, nouvelle(t)]); setTexte('') }
  const maj = (id, fn) => change(l => l.map(t => (t.id === id ? { ...t, ...fn(t) } : t)))
  const reste = taches.filter(t => !estFaite(t, moi)).length
  const retard = taches.some(t => !estFaite(t, moi) && t.pour && t.pour < getTodayStr())
  const qui = t => {
    if (t.vid === 'chacun') { const n = voyageurs.filter(v => t.faitPar?.[v.id]).length; return `Chacun : ${n} sur ${voyageurs.length} ${n > 1 ? 'ont' : 'a'} fini` }
    const v = voyageurs.find(x => x.id === t.vid)
    return v ? (v.id === moi ? "Tu t'en occupes" : `${v.name} s'en occupe`) : "Personne pour l'instant"
  }

  return (
    <section className={retard ? 'q9-rouge' : undefined} id="a-faire">
      <div className="q9-in q9-duo q9-haut">
        <div>
          <h2>{parti ? 'Encore à faire' : 'À faire avant de partir'}</h2>
          <p>{!taches.length ? 'Réserver, payer, louer : notez ici ce qui ne doit pas être oublié.' : reste ? `Il reste ${reste === 1 ? 'une' : enLettres(reste)} chose${reste > 1 ? 's' : ''} à faire${retard ? ', et une date est passée' : ''}.` : parti ? 'Tout est fait, profitez.' : 'Tout est fait, vous pouvez partir tranquilles.'}</p>
          {!parti && <div className="q9-idees">{IDEES.filter(t => !deja.has(t.toLowerCase())).slice(0, taches.length ? 3 : 5).map(t => <button key={t} onClick={() => ajoute(t)}>+ {t}</button>)}</div>}
        </div>
        <div className="q9-carte">
          <form className="q9-envie" onSubmit={e => { e.preventDefault(); ajoute(texte) }}>
            <input aria-label="Chose à faire" value={texte} maxLength={120} onChange={e => setTexte(e.target.value)} placeholder="Payer l'acompte" />
            <button className="q9-btn q9-jaune">Ajouter</button>
          </form>
          <ul className="q9-groupe q9-taches">
            {rangeTaches(taches, moi).map(t => {
              const faite = estFaite(t, moi)
              return (
                <li key={t.id} data-ligne={t.id} className={faite ? 'faite' : undefined}>
                  <Coche on={faite} onChange={on => maj(t.id, x => (x.vid === 'chacun' ? { faitPar: { ...x.faitPar, [moi]: on } } : { fait: on }))}><b>{t.texte}</b>
                    <small>{qui(t)}</small>{t.pour && !faite && <small className={t.pour < getTodayStr() ? 'retard' : undefined}>{quand(t.pour)}</small>}</Coche>
                  {!t.vid && !faite && <button className="q9-btn" onClick={() => maj(t.id, () => ({ vid: moi }))}>Je m'en occupe</button>}
                  <Menu nom={t.texte} actions={[
                    ['Modifier', () => setOuverte(t), 'crayon'],
                    ['Supprimer', () => annulable(`« ${t.texte} » supprimé`, () => change(l => l.filter(x => x.id !== t.id))), 'corbeille'],
                  ]} />
                </li>
              )
            })}
          </ul>
        </div>
      </div>
      {ouverte && <Modifier tache={ouverte} voyageurs={voyageurs} moi={moi} fin={parti ? trip.endDate : trip.startDate} onClose={() => setOuverte(null)} onSave={t => { maj(t.id, () => ({ texte: t.texte, vid: t.vid, pour: t.pour })); setOuverte(null) }} />}
    </section>
  )
}
