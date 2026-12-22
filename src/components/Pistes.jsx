import { ChampDate } from './Champs'
import { useState } from 'react'
import Departs from './Departs'
import { construitSejour, departsPossibles, lirePistes, liensDans, nomsJours } from '../utils/importSejour'
import { getTodayStr } from '../utils'
import { fallbackPhoto } from '../utils/tripPhoto'
import { useVisitPhotos, visitPhoto } from '../utils/photos'
import { isOrganizer } from '../utils/presence'
import { cap } from '../utils/texte'
import Fenetre from './Fenetre'

// Les votes sont rangés par personne : { uid: [pistes] }
export const voteurs = (trip, id) => Object.entries(trip.votes || {}).filter(([, l]) => l?.includes(id)).map(([u]) => u)

function Choisir({ piste, onClose, onValide }) {
  const [debut, setDebut] = useState('')
  const [repere, setRepere] = useState(getTodayStr())
  const possibles = departsPossibles(piste.sejour.departs?.length || piste.sejour.debut ? '' : repere, piste.sejour)
  return (
    <Fenetre titre={`On part à ${piste.sejour.ville || piste.sejour.nom}`} onClose={onClose}>
      <p style={{ marginBottom: '1rem' }}>Le programme, la valise et les infos se remplissent. Les autres pistes disparaissent.</p>
      <Departs sejour={piste.sejour} possibles={possibles} value={debut} onChange={setDebut} />
      <div className="form-group"><label htmlFor="q9-choix-date">{possibles.dates.length ? 'Ou une autre date' : 'Début du programme'}</label><ChampDate id="q9-choix-date" etiquette="Début du programme" value={debut} onChange={e => { setDebut(e.target.value); setRepere(e.target.value) }} /></div>
      <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={!debut} onClick={() => onValide(debut)}>C'est décidé</button>
    </Fenetre>
  )
}

// Plusieurs séjours possibles : chacun vote, puis l'organisateur en choisit un
export default function Pistes({ trip, uid, monId, onChange }) {
  const [choix, setChoix] = useState(null)
  const [lien, setLien] = useState('')
  const [etat, setEtat] = useState('') // '' | 'lecture' | message d'erreur
  const pistes = trip.options || []
  useVisitPhotos(pistes.map(p => p.sejour.ville || p.sejour.nom))
  const moi = (trip.voyageurs || []).find(v => v.uid === uid)
  const organise = trip.ownerUid === uid || (moi && isOrganizer(moi, trip))
  const nom = u => (u === uid ? 'Toi' : (trip.voyageurs || []).find(v => v.uid === u)?.name || 'Un ami')
  const max = Math.max(...pistes.map(p => voteurs(trip, p.id).length), 0)

  const vote = id => onChange(t => { const l = t.votes?.[uid] || []; return { votes: { ...t.votes, [uid]: l.includes(id) ? l.filter(x => x !== id) : [...l, id] } } })
  const ajoute = async e => {
    e.preventDefault()
    const liens = liensDans(lien)
    if (!liens.length) return setEtat("Colle l'adresse entière de la page.")
    setEtat('lecture')
    const { pistes: lues, erreur } = await lirePistes(liens)
    if (lues.length) { onChange(t => ({ options: [...(t.options || []), ...lues] })); setLien('') }
    setEtat(erreur)
  }
  const decide = debut => onChange(t => {
    const { trip: { id, ...pret }, bagages } = construitSejour(choix.sejour, { nom: choix.sejour.nom, debut, lien: choix.lien })
    const mien = t.voyageurData?.[monId] || {}
    return { ...pret, infoBlocks: [...(t.infoBlocks || []), ...pret.infoBlocks], options: [], votes: {}, voyageurData: { ...t.voyageurData, [monId]: { ...mien, valise: [...(mien.valise || []), ...bagages.valise], sac: [...(mien.sac || []), ...bagages.sac] } } }
  })

  return (
    <section className="q9-soleil">
      <div className="q9-in">
        <h2>On part où ?</h2>
        <p>Vote pour tout ce qui te plaît. {organise ? 'Invite tes amis plus bas : ils votent aussi, et tu tranches.' : 'L\'organisateur tranche à la fin.'}</p>
        <ul className="q9-pistes">
          {pistes.map(p => {
            const s = p.sejour, v = voteurs(trip, p.id), pour = v.includes(uid), lieu = s.ville || s.nom
            return (
              <li key={p.id} className={max > 0 && v.length === max ? 'tete' : undefined}>
                <img src={visitPhoto(lieu)?.url || fallbackPhoto(s.nom, s.ville)} alt="" />
                <div>
                  <h3>{s.nom}</h3>
                  <p>{[s.sousTitre, `${s.nbJours} jour${s.nbJours > 1 ? 's' : ''}`, nomsJours(s) && `départ ${nomsJours(s)}`].filter(Boolean).join(', ')}</p>
                  {s.jours.length > 0 && <p className="q9-resume">{cap(s.jours.flatMap(j => j.activites.map(a => a.titre)).slice(0, 4).join(', '))}</p>}
                  <p className="q9-votes" aria-live="polite"><b>{v.length} vote{v.length > 1 ? 's' : ''}</b>{v.length > 0 && ` : ${v.map(nom).join(', ')}`}</p>
                  <div className="q9-actions">
                    <button className="q9-btn" aria-pressed={pour} onClick={() => vote(p.id)}>{pour ? 'Voté' : 'Je vote'}</button>
                    {organise && <button className="q9-btn q9-choix" onClick={() => setChoix(p)}>Choisir</button>}
                  </div>
                  <p className="q9-outils">{/^https?:\/\//.test(p.lien) && <a className="q9-lien" href={p.lien} target="_blank" rel="noreferrer">Voir la page</a>}{organise && <button className="q9-lien" onClick={() => onChange(t => ({ options: t.options.filter(x => x.id !== p.id) }))} aria-label={`Retirer ${s.nom}`}>Retirer</button>}</p>
                </div>
              </li>
            )
          })}
        </ul>
        <form className="q9-envie" onSubmit={ajoute}>
          <input aria-label="Lien d'un autre séjour" inputMode="url" value={lien} onChange={e => { setLien(e.target.value); setEtat('') }} placeholder="Colle le lien d'un autre séjour" disabled={etat === 'lecture'} />
          <button className="q9-btn" disabled={etat === 'lecture'}>{etat === 'lecture' ? 'Je lis la page…' : 'Ajouter'}</button>
        </form>
        {etat && etat !== 'lecture' && <p role="alert">{etat}</p>}
      </div>
      {choix && <Choisir piste={choix} onClose={() => setChoix(null)} onValide={d => { decide(d); setChoix(null); window.scrollTo(0, 0) }} />}
    </section>
  )
}
