import { MODELES } from '../data/modeles'

// Premier passage : aucun séjour pour le moment
export default function EmptyState({ onCreateTrip }) {
  return (
    <section className="q9-bleu q9-vide-accueil">
      <div className="q9-in">
      <h2>Crée ton premier séjour</h2>
      <p>Pars d'un modèle : la valise et le sac sont déjà remplis avec l'essentiel. Ou commence de zéro.</p>
      <div className="q9-modeles">
        {MODELES.map(m => <button key={m.id} className={`q9-bloc m-${m.id}`} onClick={() => onCreateTrip(m)}><span><strong>{m.titre}</strong>{m.desc}</span><u>Partir de ce modèle</u></button>)}
      </div>
      <button className="q9-btn q9-jaune" onClick={() => onCreateTrip(null)}>Commencer de zéro</button>
      </div>
    </section>
  )
}
