import { useState } from 'react'
import { demandeIA } from '../utils/demandeIA'
import { panneIA } from '../utils/erreursIA'
import { exemples, nomPage, promptQuestion, trieReponse } from '../utils/question'

// Une question sur le séjour, l'IA répond avec ce qui y est noté. Rien n'est enregistré.
export default function Question({ trip, moi, setTab }) {
  const [texte, setTexte] = useState('')
  const [fil, setFil] = useState([])
  const [cours, setCours] = useState('')
  const [erreur, setErreur] = useState('')

  const demande = async q => {
    const question = q.trim()
    if (!question || cours) return
    setErreur(''); setCours(question)
    try {
      const r = await demandeIA('gemini', { prompt: promptQuestion(trip, moi, question, fil) }), lu = r.ok && trieReponse(r.data)
      if (lu) { setFil(l => [...l, { question, ...lu }].slice(-4)); setTexte('') } else { setErreur(panneIA(r.error)); setTexte(question) }
    } catch { setErreur(panneIA('RESEAU')); setTexte(question) }
    setCours('')
  }
  const idees = exemples(trip, moi).filter(e => !fil.some(x => x.question === e))

  return (
    <section className="q9-question-sejour">
      <div className="q9-in q9-duo q9-haut">
        <div>
          <h2>Demande à ton séjour</h2>
          <p>Un horaire, un remboursement, qui apporte quoi : l'IA cherche dans ce qui est noté ici.</p>
        </div>
        <div className="q9-carte cadre">
          <div className="q9-fil" aria-live="polite">
            {fil.map((x, i) => (
              <div key={i}><p className="q9-moi-dit">{x.question}</p><div className="q9-ia-dit"><p>{x.reponse}</p>{x.page && <button className="q9-lien" onClick={() => setTab(x.page)}>Voir dans {nomPage(x.page)}</button>}</div></div>
            ))}
            {cours && <div><p className="q9-moi-dit">{cours}</p><p className="q9-ia-dit q9-cherche">Je cherche dans ton séjour</p></div>}
          </div>
          {!cours && idees.length > 0 && <div className="q9-idees">{idees.slice(0, fil.length ? 2 : 4).map(e => <button key={e} onClick={() => demande(e)}>{e}</button>)}</div>}
          <form className="q9-envie" onSubmit={e => { e.preventDefault(); demande(texte) }}>
            <input aria-label="Ta question" value={texte} maxLength={300} onChange={e => setTexte(e.target.value)} placeholder="À quelle heure on part ?" />
            <button className="q9-btn q9-jaune" disabled={!!cours}>Demander</button>
          </form>
          <p className="q9-erreur" role="alert">{erreur}</p>
          {fil.length > 0 && <small>L'IA peut se tromper : pour un train ou un vol, vérifie sur ton billet.</small>}
        </div>
      </div>
    </section>
  )
}
