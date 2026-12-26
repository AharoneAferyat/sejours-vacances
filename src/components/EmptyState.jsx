import { MODELES } from '../data/modeles'
import Vide from '../idees/Vides'

// Aucun séjour à montrer : premier passage, ou tout est archivé
export default function EmptyState({ archives = [], onOuvrir, onCreateTrip, onImport }) {
  return (
    <section className="q9-bleu q9-vide-accueil">
      <div className="q9-in">
      <Vide dessin="quai" titre="Le quai est désert" bouton="Préparer un séjour" onClick={() => onCreateTrip(null)}>{archives.length ? "Ton prochain séjour n'attend que toi." : "Ton premier séjour n'attend que toi."}</Vide>
      <h2>{archives.length ? 'Prépare le prochain séjour' : 'Crée ton premier séjour'}</h2>
      <p>Pars d'un modèle : la valise et le sac sont déjà remplis avec l'essentiel. Ou commence de zéro.</p>
      <div className="q9-modeles">
        {MODELES.map(m => <button key={m.id} className={`q9-bloc m-${m.id}`} onClick={() => onCreateTrip(m)}><span><strong>{m.titre}</strong>{m.desc}</span><u>Partir de ce modèle</u></button>)}
      </div>
      <p>Tu as trouvé un séjour sur un site ? Donne la page à l'IA, elle le prépare. Vous hésitez entre plusieurs ? Donne tous les liens, et votez.</p>
      <div className="q9-actions">
        <button className="q9-btn q9-jaune" onClick={onImport}>Donner une page à l'IA</button>
        <button className="q9-btn" onClick={() => onCreateTrip(null)}>Commencer de zéro</button>
      </div>
      {archives.length > 0 && (
        <div className="q9-archives">
          <h3>Tes séjours archivés</h3>
          <div className="q9-actions">{archives.map(t => <button key={t.id} className="q9-btn q9-vide" onClick={() => onOuvrir(t.id)}>{t.name}{t.startDate && `, ${t.startDate.slice(0, 4)}`}</button>)}</div>
        </div>
      )}
      </div>
    </section>
  )
}
