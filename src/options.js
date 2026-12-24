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
  legal: true,        // 14. Page « Confidentialité et mentions légales »
}
