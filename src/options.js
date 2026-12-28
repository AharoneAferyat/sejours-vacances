// Un interrupteur par idée. true : visible sur le site. false : l'idée disparaît, sans rien casser ailleurs.
export const OPTIONS = {
  message: true,      // 1. Un mot de l'organisateur, épinglé en haut du séjour
  sondage: true,      // 2. Une question rapide au groupe
  commentaires: true, // 3. Des messages sous chaque activité
  nouveautes: true,   // 4. « Depuis ta dernière visite »
  droits: true,       // 5. Choisir ce que les invités peuvent changer
  confier: true,      // 6. Confier le séjour à quelqu'un d'autre (demande les règles Firebase de la v8)
  prenoms: true,      // 7. Changer son prénom, ou retrouver le sien dans la liste
  courses: true,      // 8. La liste de courses
  relance: true,      // 9. Rappeler à un ami ce qu'il doit
  imprimer: true,     // 10. Le programme à imprimer ou en PDF
  discord: false,     // 11. Envoyer dans un salon Discord : prêt, gardé pour plus tard
  carnet: true,       // 12. Tous mes voyages
  chiffres: true,     // 13. Les chiffres du site, pour l'admin
  meteoValise: true,  // 15. Ce qu'il manque dans la valise selon la météo prévue
  conseils: true,     // 22. L'IA dit quoi mettre dans la valise et le sac
  question: true,     // 16. Demander à ton séjour : l'IA répond avec ce qui y est noté
  bilan: true,        // 17. Le souvenir en image, à partager à la fin
  surPlace: true,     // 18. L'heure, la météo et les alertes du lieu, en haut du séjour
  moments: true,      // 19. La veille, le dernier jour et le retour
  passages: true,     // 20. Les écrans s'enchaînent en douceur, et les blocs arrivent en défilant
  exemple: true,      // 21. Le séjour exemple, ouvert depuis la page d'accueil
  monnaies: true,     // 23. Noter une dépense dans une autre monnaie
  ticket: true,       // 24. Remplir une dépense en photographiant le ticket
  plan: true,         // 25. Le plan du séjour, une ligne par jour
  reseau: true,       // 26. La carte de tous mes voyages
  alertesTel: true,   // 27. Les alertes sur le téléphone
  incline: true,      // 28. Le billet penche sous la souris ou le doigt
  fete: true,         // 29. La pluie de tickets quand les comptes sont réglés
  recherche: true,    // 30. Chercher dans tout le séjour
  grand: true,        // 31. Les grands caractères
  prevu: true,        // 32. Le budget prévu, avant de réserver
  dispos: true,       // 33. Trouver une date qui arrange tout le monde
  repas: true,        // 34. Qui cuisine quel soir, et les ingrédients dans les courses
  regimes: true,      // 35. Allergies et régimes, montrés seulement si la personne le veut
  voitures: true,     // 36. Le covoiturage et l'essence partagée
  corvees: true,      // 37. La roue des corvées
  rembourser: true,   // 38. Le lien de paiement ou l'IBAN, donné à la personne qui doit de l'argent
  traduire: true,     // 39. Traduire un menu ou un panneau en photo
  phrases: true,      // 40. Dix phrases utiles, lisibles sans réseau
  bonJour: true,      // 41. Échanger deux journées quand la météo s'y prête
  famille: true,      // 42. La page à lire pour la famille
  controleur: true,   // 43. L'IA relit le séjour et signale les oublis
  dicter: true,       // 44. Dire ou écrire une phrase, l'IA la range
  avatars: true,      // 45. Le même visage partout
  copains: true,      // 46. Le train des copains : qui est à bord
  billet: true,       // 47. Entrer dans le billet
  paysage: true,      // 48. Le décor avance à l'approche du départ
  bord: true,         // 49. L'écran de bord, à poser sur la table
  tampons: true,      // 50. Le carnet de tampons
  dessus: true,       // 51. La valise vue du dessus
  ticketSejour: true, // 52. Le ticket de caisse du séjour
  anglais: true,      // 53. Le site en anglais, avec le bouton pour changer de langue
  envies: true,       // 54. La boîte à envies : des sorties sans date, que le groupe vote
  legal: true,        // 14. Page « Confidentialité et mentions légales »
}
