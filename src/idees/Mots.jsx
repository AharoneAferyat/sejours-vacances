import { useState } from 'react'
import { OPTIONS } from '../options'
import { genId } from '../utils'
import { annulable, avertir } from '../utils/dire'
import Fenetre from '../components/Fenetre'

const s = n => (n > 1 ? 's' : '')

function Ecrire({ trip, moi, onChange, onClose }) {
  const [texte, setTexte] = useState(trip.message?.texte || '')
  const enregistre = e => {
    e.preventDefault()
    const t = texte.trim()
    // Un nouveau texte est à relire par tout le monde
    if (t && t !== trip.message?.texte) onChange(() => ({ message: { texte: t, de: moi, le: Date.now(), lu: { [moi]: true } } }))
    onClose()
  }
  return (
    <Fenetre titre="Un mot pour tout le monde" onClose={onClose} fermer="Annuler">
      <form onSubmit={enregistre}>
        <div className="form-group"><label htmlFor="mot">Il reste affiché en haut du séjour.</label><textarea id="mot" rows={4} maxLength={400} value={texte} onChange={e => setTexte(e.target.value)} placeholder="Rendez-vous à 7 h devant la gare. Pensez à vos papiers !" /></div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={!texte.trim()}>Épingler</button>
      </form>
    </Fenetre>
  )
}

function Demander({ moi, onChange, onClose }) {
  const [question, setQuestion] = useState('')
  const [choix, setChoix] = useState(['', ''])
  const pleins = choix.map(c => c.trim()).filter((c, i, l) => c && l.findIndex(x => x.toLowerCase() === c.toLowerCase()) === i)
  const envoie = e => {
    e.preventDefault()
    if (!question.trim() || pleins.length < 2) return avertir('Il faut une question et deux réponses différentes')
    onChange(t => ({ sondages: [...(t.sondages || []), { id: genId('sond'), question: question.trim(), de: moi, choix: pleins.map(texte => ({ id: genId('ch'), texte })), votes: {} }] }))
    onClose()
  }
  return (
    <Fenetre titre="Demander au groupe" onClose={onClose} fermer="Annuler">
      <form onSubmit={envoie}>
        <div className="form-group"><label htmlFor="sond-q">La question</label><input id="sond-q" maxLength={100} value={question} onChange={e => setQuestion(e.target.value)} placeholder="On mange où samedi ?" /></div>
        <div className="form-group"><label htmlFor="sond-0">Les réponses</label>
          {choix.map((c, i) => <input key={i} id={`sond-${i}`} aria-label={`Réponse ${i + 1}`} style={{ marginBottom: 8 }} maxLength={60} value={c} onChange={e => setChoix(l => l.map((x, k) => (k === i ? e.target.value : x)))} placeholder={['Au refuge', 'À la maison'][i] || 'Une autre réponse'} />)}
          {choix.length < 6 && <button type="button" className="q9-lien" onClick={() => setChoix(l => [...l, ''])}>Ajouter une réponse</button>}</div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Poser la question</button>
      </form>
    </Fenetre>
  )
}

function Sondage({ q, gens, moi, chef, onChange }) {
  const maj = fn => onChange(t => ({ sondages: (t.sondages || []).map(x => (x.id === q.id ? { ...x, ...fn(x) } : x)) }))
  const la = Object.entries(q.votes || {}).filter(([v, c]) => c && gens.some(g => g.id === v)), max = Math.max(...q.choix.map(c => la.filter(([, x]) => x === c.id).length))
  const nom = v => (v === moi ? 'toi' : gens.find(g => g.id === v)?.name), gagne = q.choix.filter(c => la.filter(([, x]) => x === c.id).length === max)
  return (
    <div className="q9-carte q9-sondage">
      <h3>{q.question}</h3>
      <ul>{q.choix.map(c => {
        const pour = la.filter(([, x]) => x === c.id).map(([v]) => nom(v))
        return <li key={c.id}><button disabled={q.clos} aria-pressed={q.votes?.[moi] === c.id} onClick={() => maj(x => ({ votes: { ...x.votes, [moi]: x.votes?.[moi] === c.id ? null : c.id } }))}>
          <i style={{ width: `${gens.length ? pour.length / gens.length * 100 : 0}%` }} /><span><b>{c.texte}</b>{pour.length > 0 && <small>{pour.join(', ')}</small>}</span><b>{pour.length}</b></button></li>
      })}</ul>
      <p aria-live="polite">{q.clos ? (max && gagne.length === 1 ? `C'est décidé : ${gagne[0].texte}.` : 'Terminé, à égalité.') : la.length === gens.length ? 'Tout le monde a répondu.' : `${la.length} réponse${s(la.length)} sur ${gens.length}.`}</p>
      {(chef || q.de === moi) && <p className="q9-outils"><button className="q9-lien" onClick={() => maj(x => ({ clos: !x.clos }))}>{q.clos ? 'Reprendre le vote' : 'Terminer'}</button><button className="q9-lien" onClick={() => annulable('Question supprimée', () => onChange(t => ({ sondages: t.sondages.filter(x => x.id !== q.id) })))}>Supprimer</button></p>}
    </div>
  )
}

// Le mot épinglé et les questions au groupe, en haut du séjour
export default function Mots({ trip, moi, chef, onChange, onDates }) {
  const [ouvert, setOuvert] = useState(null)
  const gens = trip.voyageurs || [], m = OPTIONS.message && trip.message, questions = OPTIONS.sondage ? trip.sondages || [] : []
  if (gens.length < 2 && !m && !questions.length) return null
  const ecrit = OPTIONS.message && chef, demande = OPTIONS.sondage
  if (!m && !questions.length && !ecrit && !demande && !onDates) return null
  const vus = m ? gens.filter(v => m.lu?.[v.id]) : [], auteur = m && gens.find(v => v.id === m.de)
  return (
    <section className="q9-mots"><div className="q9-in">
      {m && <div className="q9-epingle">
        <p>{m.texte}</p>
        <small>{[auteur && (m.de === moi ? 'Écrit par toi' : `Écrit par ${auteur.name}`), gens.length > 1 && `lu par ${vus.length === gens.length ? 'tout le monde' : `${vus.length} sur ${gens.length}`}`].filter(Boolean).join(', ')}</small>
        <div className="q9-actions">
          {!m.lu?.[moi] && <button className="q9-btn q9-jaune" onClick={() => onChange(t => ({ message: { ...t.message, lu: { ...t.message?.lu, [moi]: true } } }))}>J'ai lu</button>}
          {chef && <><button className="q9-lien" onClick={() => setOuvert('mot')}>Changer</button><button className="q9-lien" onClick={() => annulable('Message enlevé', () => onChange(() => ({ message: null })))}>Enlever</button></>}
        </div>
      </div>}
      {questions.length > 0 && <div className="q9-sondages">{questions.map(q => <Sondage key={q.id} q={q} gens={gens} moi={moi} chef={chef} onChange={onChange} />)}</div>}
      {((ecrit && !m) || demande || onDates) && <div className="q9-actions q9-mots-plus">
        {ecrit && !m && <button className="q9-btn" onClick={() => setOuvert('mot')}>Épingler un message</button>}
        {demande && <button className="q9-btn" onClick={() => setOuvert('question')}>Poser une question au groupe</button>}
        {onDates && <button className="q9-btn" onClick={onDates}>Trouver une date ensemble</button>}
      </div>}
    </div>
      {ouvert === 'mot' && <Ecrire trip={trip} moi={moi} onChange={onChange} onClose={() => setOuvert(null)} />}
      {ouvert === 'question' && <Demander moi={moi} onChange={onChange} onClose={() => setOuvert(null)} />}
    </section>
  )
}
