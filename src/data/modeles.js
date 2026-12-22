// Modèles de séjour : la valise et le sac sont déjà remplis avec l'essentiel
const list = (prefix, texts, category) => texts.map((text, i) => ({ id: `${prefix}_${i}`, text, done: false, qty: 1, category }))

export const MODELES = [
  { id: 'rando', titre: 'Randonnée', desc: 'Chaussures, gourde, carte : prêt à marcher.',
    valise: [...list('v', ['Chaussures de rando', 'Chaussettes de marche', 'Polaire', 'Veste de pluie', 'Pantalon de marche'], 'vetements'), ...list('t', ['Trousse de toilette', 'Pansements ampoules'], 'toilette')],
    sac: list('s', ['Gourde', 'Crème solaire', 'Carte ou trace GPS', 'Trousse de secours', 'En-cas'], 'rando') },
  { id: 'ski', titre: 'Ski', desc: 'Masque, gants, forfait : rien ne reste sur le lit.',
    valise: [...list('v', ['Veste de ski', 'Pantalon de ski', 'Sous-couches chaudes', 'Gants', 'Bonnet', 'Chaussettes de ski'], 'vetements'), ...list('t', ['Trousse de toilette', 'Baume à lèvres'], 'toilette')],
    sac: list('s', ['Forfait', 'Masque', 'Crème solaire', 'Gourde', 'Batterie externe'], 'autre') },
  { id: 'ville', titre: 'City trip', desc: 'Billets, chargeur, bonnes chaussures : la ville est à vous.',
    valise: [...list('v', ['Chaussures confortables', 'Tenue pour le soir', 'Veste légère'], 'vetements'), ...list('t', ['Trousse de toilette'], 'toilette'), ...list('x', ['Chargeur', "Carte d'identité ou passeport"], 'autre')],
    sac: list('s', ['Batterie externe', 'Gourde', 'Parapluie', 'Billets et réservations'], 'autre') },
  { id: 'mer', titre: 'Bord de mer', desc: 'Maillot, serviette, crème solaire : direction la plage.',
    valise: [...list('v', ['Maillot de bain', 'Serviette de plage', 'Chapeau', 'Sandales'], 'vetements'), ...list('t', ['Trousse de toilette', 'Après-soleil'], 'toilette')],
    sac: list('s', ['Crème solaire', 'Lunettes de soleil', 'Gourde', 'Livre'], 'autre') },
]
