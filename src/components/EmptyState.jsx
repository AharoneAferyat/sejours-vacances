import { MODELES } from '../data/modeles'

// Premier passage : aucun séjour pour le moment
export default function EmptyState({ onCreateTrip, userName }) {
  return (
    <div className="q9-vide-accueil">
      <h1 className="q9-titre">{userName ? `Bienvenue à bord, ${userName}` : 'Bienvenue à bord'}</h1>
      <p>Choisis une destination et des dates : la photo et la météo arrivent toutes seules, et l'IA t'aide à remplir les journées.</p>
      <button className="q9-btn q9-jaune" onClick={() => onCreateTrip(null)}>Créer mon premier séjour</button>
      <h2 className="q9-titre">Ou pars d'un modèle</h2>
      <p>La valise et le sac sont déjà remplis avec l'essentiel.</p>
      <div className="q9-modeles">
        {MODELES.map(m => <button key={m.id} className={`q9-bloc m-${m.id}`} onClick={() => onCreateTrip(m)}><span><strong>{m.titre}</strong>{m.desc}</span><u>Partir de ce modèle</u></button>)}
      </div>
    </div>
  )
}
