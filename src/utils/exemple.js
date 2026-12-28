import { dateToStr } from './base'

// ─── modeles ────────────────────────────────────────────────────────────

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

// ─── exemple ────────────────────────────────────────────────────────────

// Le séjour exemple : rien n'est envoyé ni enregistré tant que `exemple.actif` est vrai.
export const exemple = { actif: false }

const photo = id => `https://images.unsplash.com/photo-${id}?w=800&q=70&fit=crop`
export const PHOTOS_EXEMPLE = [
  { id: 'ph1', dayId: 'ex-j1', data: photo('1439066615861-d1af74d74000') },
  { id: 'ph2', dayId: 'ex-j2', data: photo('1506905925346-21bda4d32df4') },
  { id: 'ph3', dayId: 'ex-j3', data: photo('1476514525535-07fb3b4ae5f1') },
]

// Ce que l'IA répond dans l'exemple, sans l'appeler
export const BAGAGES_EXEMPLE = [{
  valise: [{ texte: 'Chargeur de téléphone', categorie: 'tech' }, { texte: "Carte d'identité", categorie: 'tech' }, { texte: 'Sous-vêtements', categorie: 'vetements', nombre: 5 }, { texte: 'Pyjama', categorie: 'vetements' }, { texte: 'Tenue pour le restaurant', categorie: 'vetements' }],
  sac: [{ texte: 'Barres de céréales', categorie: 'nourriture', nombre: 4 }, { texte: 'Mouchoirs', categorie: 'toilette' }, { texte: 'Petite trousse de secours', categorie: 'toilette' }],
}]
export const TICKET_EXEMPLE = { titre: 'Crêperie du lac', montant: 47.6, devise: 'EUR', date: '', categorie: 'repas' }
export const IDEES_EXEMPLE = [
  { emoji: '🚲', title: 'La piste cyclable du lac', subtitle: "D'Annecy à Duingt, au bord de l'eau", type: 'sport', difficulty: 'facile', distanceKm: 12, dplus: 60, durationMin: 90, price: 18, desc: "Une ancienne voie ferrée, plate et sans voitures. On loue les vélos en ville.", tip: 'Pars le matin, il y a moins de monde.', gear: ['Gourde', 'Coupe-vent'], features: [], links: [] },
  { emoji: '🏰', title: "Le château d'Annecy", subtitle: 'La vieille ville vue des remparts', type: 'visite', difficulty: 'facile', durationMin: 75, price: 7, desc: 'Une bonne idée quand il pleut, à dix minutes à pied du logement.', gear: [], features: [], links: [] },
  { emoji: '🥾', title: 'Le mont Veyrier', subtitle: 'Tout le lac sous les pieds', type: 'rando', difficulty: 'moyen', distanceKm: 9, dplus: 650, durationMin: 240, desc: "Une montée en forêt, puis la vue sur le lac et les montagnes.", tip: "Vérifie l'état du sentier avant de partir.", gear: ['Chaussures de rando', 'Gourde', 'En-cas'], features: [], links: [] },
]

export const TRADUCTION_EXEMPLE = {
  genre: 'menu', langue: 'italien', resume: 'Une petite carte de trattoria, le service est compris.', lignes: [
    { original: 'Tagliatelle al ragù', traduit: 'Pâtes fraîches, sauce à la viande et à la tomate', prix: '12 €', contient: ['viande', 'animal', 'porc', 'gluten', 'lait', 'oeuf'], ingredients: 'bœuf, porc, tomate, œuf' },
    { original: 'Risotto ai funghi', traduit: 'Risotto aux champignons', prix: '13 €', contient: ['animal', 'lait', 'alcool'], ingredients: 'riz, champignons, parmesan, vin blanc' },
    { original: 'Insalata caprese', traduit: 'Tomates, mozzarella et basilic', prix: '9 €', contient: ['animal', 'lait'], ingredients: 'tomate, mozzarella, basilic' },
    { original: 'Tiramisù', traduit: 'Dessert au café et au mascarpone', prix: '6 €', contient: ['animal', 'gluten', 'lait', 'oeuf', 'alcool'], ingredients: 'mascarpone, œuf, café, biscuit' },
  ],
}
export const CONTROLE_EXEMPLE = [{ points: [
  { titre: 'Les raquettes sont à louer', detail: 'La sortie du troisième jour demande du matériel, et personne ne l\'a réservé.', tache: 'Réserver le matériel du troisième jour', page: 'planning' },
  { titre: 'Jo arrive en cours de route', detail: 'Rien ne dit qui va chercher Jo à la gare.', tache: 'Aller chercher Jo à la gare', page: 'planning' },
] }]
// La phrase de l'exemple tombe toujours sur un jour du séjour
export const dicteeExemple = () => [{ choses: [{ genre: 'activite', titre: 'Restaurant au bord du lac', date: dateToStr(new Date()), heure: '20:00', type: 'repas', prix: 30 }, { genre: 'course', titre: 'Pain pour demain' }] }]

export const PHASES = [['avant', 'Avant'], ['pendant', 'Pendant'], ['apres', 'Après']]
const DEPART = { avant: 9, pendant: -1, apres: -7 } // jours entre aujourd'hui et le départ

// Quatre amis à Annecy, cinq jours. Les dates suivent la date du jour : le séjour est toujours à venir, en cours ou fini.
export function sejourExemple(phase, uid) {
  const debut = new Date()
  debut.setDate(debut.getDate() + DEPART[phase])
  const jour = n => { const d = new Date(debut); d.setDate(d.getDate() + n); return dateToStr(d) }
  const fini = phase === 'apres', avant = phase === 'avant'
  const passes = fini ? 5 : avant ? 0 : 1 // journées déjà vécues
  const hiver = [10, 11, 0, 1, 2, 3].includes(debut.getMonth())
  const act = (n, id, startTime, emoji, title, type, x = {}) => ({ id: `ex-${id}`, startTime, emoji, title, type, subtitle: '', difficulty: 'facile', features: [], gear: [], links: [], notes: [], desc: '', tip: '', pour: '', done: n < passes, ...x })
  const jours = [
    [act(0, 'train', '08:46', '🚄', 'Train pour Annecy', 'voyage', { subtitle: 'Paris Gare de Lyon, voiture 7' }), act(0, 'ville', '15:00', '🗺', 'Balade dans la vieille ville', 'visite', { lieu: "Palais de l'Île, Annecy", pied: 'Environ 6 minutes à pied depuis le logement', durationMin: 90, desc: "Les canaux, le palais de l'Île et un chocolat chaud." }), act(0, 'crepes', '19:30', '🍽', 'Crêpes au bord du canal', 'repas', { lieu: 'Quai Perrière, Annecy', pied: 'Environ 7 minutes à pied depuis le logement' })],
    [act(1, 'lac', '10:00', '🥾', 'Le lac à pied, jusqu\'à Veyrier', 'rando', { distanceKm: 8, dplus: 40, durationMin: 150, gear: ['Gourde', 'Coupe-vent'], notes: [{ id: 'ex-n1', vid: 'karim', texte: 'Je prends le pique-nique !', le: Date.now() - 86400000 }] }), act(1, 'bateau', '15:30', '🛶', 'Croisière sur le lac', 'sport', { lieu: 'Quai Napoléon III, Annecy', pied: 'Environ 12 minutes à pied depuis le logement', durationMin: 60, price: 17 }), act(1, 'raclette', '20:00', '🍽', 'Raclette à la maison', 'repas')],
    [hiver
      ? act(2, 'semnoz', '09:30', '⛷', 'Raquettes au Semnoz', 'sport', { difficulty: 'moyen', distanceKm: 6, dplus: 250, durationMin: 180, price: 24, gear: ['Gants', 'Lunettes de soleil', 'Gourde'] })
      : act(2, 'semnoz', '09:30', '🥾', 'Les crêtes du Semnoz', 'rando', { difficulty: 'moyen', distanceKm: 9, dplus: 350, durationMin: 210, gear: ['Crème solaire', 'Gourde', 'En-cas'] }), act(2, 'fromage', '16:00', '🗺', 'Visite de la fromagerie', 'visite', { durationMin: 60 })],
    [act(3, 'marche', '10:00', '🗺', 'Le marché, rue Sainte-Claire', 'visite', { lieu: 'Rue Sainte-Claire, Annecy', pied: 'Environ 5 minutes à pied depuis le logement' }), act(3, 'cuisine', '17:00', '🍽', 'Cours de cuisine savoyarde', 'repas', { durationMin: 150, price: 45 })],
    [act(4, 'cles', '10:00', '📌', 'Rendre les clés', 'autre'), act(4, 'retour', '14:32', '🚄', 'Train du retour', 'voyage')],
  ]
  const tous = ['lea', 'karim', 'manon'], ski = MODELES.find(m => m.id === (hiver ? 'ski' : 'rando'))
  const coche = (l, prets) => l.map((x, i) => ({ ...x, done: i < prets }))
  const depense = (id, label, amount, category, payerId, n, participants = tous) => ({ id: `ex-${id}`, label, amount, category, payerId, participants, type: 'common', date: jour(n), createdAt: 1 })
  return {
    id: `exemple-${phase}-${jour(0)}`, name: 'Annecy entre amis', destination: 'Annecy', lat: 45.8992, lon: 6.1294,
    startDate: jour(0), endDate: jour(4), color: '#185FA5', ownerUid: uid, memberUids: [uid], invitedEmails: [],
    accommodation: 'Appartement près du canal, Annecy', budget: 400, activeVoyageurId: 'lea',
    voyageurs: [{ id: 'lea', name: 'Léa', uid, avatar: { couleur: 'corail', peau: 'claire', coupe: 'long', cheveux: 'brun', chapeau: 'bonnet', sac: 'marine' } }, { id: 'karim', name: 'Karim', avatar: { couleur: 'bleu', peau: 'brune', coupe: 'court', cheveux: 'noir', barbe: true, chapeau: 'casquette', sac: 'aucun' } }, { id: 'manon', name: 'Manon', avatar: { couleur: 'menthe', peau: 'claire', coupe: 'chignon', cheveux: 'blond', chapeau: 'aucun', sac: 'violet' }, regime: { choix: ['viande'], autre: '' } }, { id: 'jo', name: 'Jo', avatar: { couleur: 'jaune', peau: 'foncee', coupe: 'boucles', cheveux: 'noir', chapeau: 'paille', sac: 'vert' }, days: [jour(2), jour(3)] }],
    voyageurData: {
      lea: { valise: coche(ski.valise, avant ? 4 : 99), sac: coche(ski.sac, avant ? 1 : 99), depenses: [{ id: 'ex-p1', label: 'Cartes postales', amount: 9, category: 'autre', type: 'perso', date: jour(0) }] },
      karim: { valise: coche(ski.valise.slice(0, 5), 5), sac: [], depenses: [] }, manon: { valise: coche(ski.valise.slice(0, 4), 1), sac: [], depenses: [] }, jo: { valise: [], sac: [], depenses: [] },
    },
    days: jours.map((activities, n) => ({ id: `ex-j${n}`, date: jour(n), label: '', type: n % 4 ? 'rando' : 'voyage', validated: n < passes, activities })),
    expenses: [
      depense('d1', "L'appartement", 480, 'hebergement', 'lea', 0, ['lea', 'karim', 'manon', 'jo']), depense('d2', 'Les courses', 84, 'courses', 'karim', 0),
      ...(avant ? [] : [depense('d3', 'Crêpes', 54, 'repas', 'manon', 0)]), ...(fini ? [depense('d4', 'Croisière', 51, 'activites', 'lea', 1), depense('d5', 'Cours de cuisine', 180, 'activites', 'karim', 3, ['lea', 'karim', 'manon', 'jo'])] : []),
    ],
    resas: [
      { id: 'ex-r1', type: 'transport', titre: 'Train aller', ref: 'EXEMPLE', date: jour(0), heure: '08:46', lieu: 'Paris Gare de Lyon', place: '42', ligne: 'TGV' },
      { id: 'ex-r2', type: 'transport', titre: 'Train du retour', ref: 'EXEMPLE', date: jour(4), heure: '14:32', lieu: "Gare d'Annecy", place: '18', ligne: 'TGV' },
    ],
    rdv: { [jour(0)]: { heure: '08:15', lieu: "Sous l'horloge de la gare" } },
    taches: [{ id: 'ex-t1', texte: 'Réserver le cours de cuisine', vid: 'karim', fait: true }, { id: 'ex-t2', texte: 'Louer les raquettes', vid: 'lea', fait: !avant }].map(t => (hiver ? t : { ...t, texte: t.texte.replace('Louer les raquettes', 'Réserver la croisière') })),
    prevu: { transport: { m: 95, par: 'personne' }, hebergement: { m: 480, par: 'groupe' }, repas: { m: 18, par: 'jour' }, activites: { m: 85, par: 'personne' } },
    repas: [{ id: 'ex-m1', date: jour(1), moment: 'soir', plat: 'Raclette', qui: ['karim', 'manon'], ingredients: 'Fromage à raclette, Pommes de terre' }, { id: 'ex-m2', date: jour(2), moment: 'soir', plat: 'Gratin de légumes', qui: ['lea'], ingredients: '' }],
    voitures: [{ id: 'ex-v1', vid: 'jo', sens: 'autre', date: jour(2), heure: '09:15', lieu: "Gare d'Annecy", places: 4, passagers: [{ vid: 'lea', ou: '' }, { vid: 'karim', ou: '' }, { vid: 'manon', ou: 'Devant le marché' }] }],
    corvees: { liste: [{ id: 'ex-k1', nom: 'Vaisselle' }, { id: 'ex-k2', nom: 'Aller au pain' }], tours: [['lea', 0, 'ex-k1'], ['karim', 1, 'ex-k1'], ['manon', 1, 'ex-k2'], ['manon', 2, 'ex-k1'], ['karim', 2, 'ex-k2']].map(([vid, n, corvee], i) => ({ id: `ex-o${i}`, vid, corvee, date: jour(n), fait: n < passes })) },
    partage: [{ id: 'ex-g1', text: 'Appareil à raclette', vid: 'manon' }, { id: 'ex-g2', text: 'Enceinte', vid: 'karim' }, { id: 'ex-g3', text: 'Jeu de cartes', vid: '' }],
    courses: [{ id: 'ex-c1', texte: 'Fromage à raclette', pris: !avant, plat: 'Raclette' }, { id: 'ex-c2', texte: 'Pommes de terre', pris: !avant, plat: 'Raclette' }, { id: 'ex-c3', texte: 'Pain et confiture', pris: fini }],
    infoBlocks: [{ id: 'ex-i1', title: 'Les clés', content: 'Dans la boîte à côté de la porte bleue.' }, { id: 'ex-i2', title: 'Wifi', content: "Le code est sur le frigo." }],
    ...(!fini && { envies: [{ id: 'ex-e1', titre: 'Patinage sur le lac gelé', de: 'manon', votes: { lea: true, karim: true, manon: true } }, { id: 'ex-e2', titre: 'Un sauna, le soir', de: 'karim', votes: { karim: true, jo: true } }, { id: 'ex-e3', titre: 'Dormir jusqu\'à midi', de: 'jo', votes: { jo: true } }] }),
    ...(avant && { sondages: [{ id: 'ex-s1', question: 'On mange où le premier soir ?', de: 'karim', votes: { manon: 'a', jo: 'a' }, choix: [{ id: 'a', texte: 'Des crêpes au bord du canal' }, { id: 'b', texte: 'Une raclette à la maison' }] }] }),
  }
}
