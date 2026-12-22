import { MODELES } from '../data/modeles'

// Premier passage : aucun séjour pour le moment
export default function EmptyState({ onCreateTrip, onImport }) {
  return (
    <section className="q9-bleu q9-vide-accueil">
      <div className="q9-in">
      <h2>Crée ton premier séjour</h2>
      <p>Pars d'un modèle : la valise et le sac sont déjà remplis avec l'essentiel. Ou commence de zéro.</p>
      <div className="q9-modeles">
        {MODELES.map(m => <button key={m.id} className={`q9-bloc m-${m.id}`} onClick={() => onCreateTrip(m)}><span><strong>{m.titre}</strong>{m.desc}</span><u>Partir de ce modèle</u></button>)}
      </div>
      <p>Tu as trouvé un séjour sur un site ? Donne la page à l'IA, elle le prépare. Vous hésitez entre plusieurs ? Donne tous les liens, et votez.</p>
      <div className="q9-actions">
        <button className="q9-btn q9-jaune" onClick={onImport}>Donner une page à l'IA</button>
        <button className="q9-btn" onClick={() => onCreateTrip(null)}>Commencer de zéro</button>
      </div>
      </div>
    </section>
  )
}
