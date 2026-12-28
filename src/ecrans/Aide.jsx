import { useState, useEffect } from 'react'
import { sansAccents } from '../utils/base'
import { OPTIONS } from '../options'

// Aide détaillée, rangée par thème
const SECTIONS = [
  { title: 'Débuter', items: [
    { q: "C'est quoi Wagon 9 ?", a: "Une application pour organiser tes séjours entre amis : vous votez pour la destination, l'IA vous aide à remplir le planning, et le budget, les valises et la météo sont au même endroit. Sur place, l'écran du jour affiche la suite du programme." },
    { q: "Comment créer un séjour ?", a: "Clique sur 'Nouveau séjour', en haut de la page. Remplis le nom, la destination et les dates, ou donne à l'IA le lien d'un séjour déjà organisé. Tu peux aussi ajouter plusieurs étapes." },
    { q: "On hésite entre plusieurs séjours, comment choisir ?", a: "Clique sur 'Nouveau séjour', puis donne les liens des pages. Avec plusieurs liens, choisis 'Comparer et voter entre amis'. Invite tes amis, chacun vote, puis l'organisateur clique sur 'Choisir'." },
    OPTIONS.dispos && { q: "Comment trouver une date qui arrange tout le monde ?", a: "À la création du séjour, coche 'On cherche encore la date ensemble'. Pour un séjour déjà créé, clique sur 'Trouver une date ensemble', en haut de la page Séjour. Chacun coche ses jours libres, les meilleures périodes s'affichent, et l'organisateur choisit. Celui qui n'est libre qu'une partie est noté présent ces jours-là." },
    { q: "C'est quoi le multi-destination ?", a: "Un séjour peut avoir plusieurs étapes (ex: Val d'Isère → Grenoble → Annecy). Chaque étape a son propre planning, hébergement et météo. Clique sur 'Ajouter une étape' en haut du planning." },
    { q: "Comment modifier ou supprimer un séjour ?", a: "Clique sur 'Gérer', à côté de tes séjours en haut de la page. Le tableau des départs montre tous tes séjours : touche les trois points d'une ligne pour modifier, dupliquer, archiver ou supprimer. Si tu changes les dates et que des activités tombent en dehors, Wagon 9 te prévient avant. Un invité peut quitter le séjour, sans rien supprimer pour les autres." },
    { q: "Je peux refaire le même séjour l'an prochain ?", a: "Oui. Clique sur 'Gérer', en haut, touche les trois points du séjour, puis 'Dupliquer'. Le programme et les listes sont copiés à la nouvelle date, sans les dépenses ni les réservations." },
    { q: "Ça marche sans réseau ?", a: "Oui, si tu as déjà ouvert Wagon 9 sur cet appareil. Tu vois la dernière version reçue, et tes changements partent quand le réseau revient. L'IA et la météo ont besoin d'internet." },
    { q: "Comment avoir Wagon 9 comme une appli ?", a: "Dans 'Mon compte', 'Mes informations', la carte 'Installer Wagon 9' donne les étapes pour ton appareil. Il aura son icône et s'ouvrira en plein écran. Rien à télécharger dans un magasin d'applis." },
    OPTIONS.alertesTel && { q: "Je peux recevoir des alertes sur mon téléphone ?", a: "Oui. Dans 'Mon compte', 'Mes informations', coche 'Me prévenir sur cet appareil'. Tu reçois un message une semaine avant, la veille, et deux heures avant un rendez-vous, un train ou un vol qui a une heure. Si un ami change l'heure ou le lieu d'un trajet ou d'un rendez-vous, tu es prévenu aussi. Pour les autres activités, seulement la veille et le jour même. Sur iPhone, installe d'abord Wagon 9. L'alerte arrive à un quart d'heure près : garde un réveil pour un départ important." },
    { q: "Comment aller plus vite depuis mon téléphone ?", a: "Une fois Wagon 9 installé sur Android, laisse ton doigt appuyé sur son icône : 'Ajouter une dépense', 'Mon billet' ou 'Chercher dans le séjour' s'ouvrent directement. L'iPhone ne le permet pas." },
    OPTIONS.recherche && { q: "Comment retrouver un code ou une adresse ?", a: "Touche la loupe en haut de la page et écris trois lettres. Elle cherche dans le planning, les billets, les infos, les dépenses, les bagages et les choses à faire, même sans réseau. 'Copier' prend la référence ou l'adresse." },
    OPTIONS.grand && { q: "Le texte est trop petit ?", a: "Dans 'Mon compte', 'Mes informations', coche 'Agrandir tout le texte'. Le réglage reste sur cet appareil, les autres ne voient aucun changement." },
    OPTIONS.anglais && { q: "Le site existe en anglais ?", a: "Oui. En bas de la page d'accueil, ou dans 'Mon compte', 'Mes informations', clique sur 'Read in English'. Chacun choisit sa langue : un ami peut l'utiliser en anglais et toi en français, dans le même séjour. Ce que vous écrivez n'est pas traduit." },
    { q: "J'ai supprimé quelque chose par erreur ?", a: "Un message apparaît pendant quelques secondes : clique sur 'Annuler' et tout revient à sa place." },
    { q: "Comment changer le paysage dessiné ?", a: "Il suit ta destination. Le train part de la ville, traverse la campagne le dernier mois, et arrive à destination la dernière semaine. Pour garder toujours le même paysage, clique sur 'Modifier', puis choisis dans 'Décor'. La nuit, la pluie et la neige apparaissent toutes seules." },
    { q: "Comment supprimer mon compte ?", a: "Clique sur 'Mon compte' en haut à droite, puis 'Mes informations', tout en bas. Ton compte et les séjours où tu es seul sont effacés pour toujours. Les séjours partagés continuent pour tes amis : si tu étais l'organisateur, l'un d'eux prend ta place." },
    OPTIONS.legal && { q: "Que garde Wagon 9 sur moi ?", a: "Tout est expliqué dans 'Mon compte', 'Mes informations', 'Tes données'." },
  ]},
  { title: 'Amis', items: [
    OPTIONS.avatars && { q: "Comment changer mon visage dans le train ?", a: "Dans 'Mon compte', 'Mes informations', clique sur 'Le changer' : couleur, peau, cheveux, chapeau et sac. Il te suit dans tous tes séjours. Pour un ami sans compte, ouvre 'Gérer les voyageurs', touche son prénom, puis 'Changer son visage'." },
    OPTIONS.copains && { q: "Pourquoi une fenêtre du train est-elle éteinte ?", a: "Cette personne n'a pas encore accepté son invitation. Sa fenêtre s'allume dès qu'elle monte à bord." },
    { q: "Comment inviter quelqu'un ?", a: "Sur la page Séjour, clique sur 'Inviter un ami'. Entre son e-mail : l'invitation apparaît dans son compte Wagon 9. Tu peux aussi créer un lien ou un QR code : il marche 30 jours, sauf si tu choisis une autre durée. Pour la prévenir, des messages tout prêts t'attendent dans 'Partager'." },
    OPTIONS.discord && { q: "Je peux envoyer dans notre salon Discord ?", a: "Oui. Dans 'Partager', choisis Discord, puis 'Envoyer directement dans un salon'. Colle l'adresse du webhook une fois, elle est gardée pour ce séjour." },
    { q: "Mon ami n'a pas reçu l'e-mail ?", a: "Dis-lui de regarder dans ses spams : la première fois, il arrive souvent là. Sinon, clique sur 'Renvoyer' à côté de son adresse, jusqu'à 3 fois par jour. Dans tous les cas, l'invitation l'attend dans son compte." },
    { q: "Mon ami ne vient que quelques jours ?", a: "Choisis ses jours au moment de l'inviter, ou plus tard dans 'Voyageurs du séjour'. Si le séjour a plusieurs étapes, un bouton choisit tous les jours d'une étape d'un coup. Il ne paie que sa part des dépenses des jours où il est là." },
    { q: "Où se retrouve-t-on ?", a: "Sur ton billet, clique sur 'Ajouter un rendez-vous' : une heure et un lieu pour chaque jour d'arrivée. Ceux qui rejoignent en route voient le leur sur leur billet et dans leur invitation." },
    { q: "Que peuvent faire mes invités ?", a: "Remplir le planning, le budget et les listes avec toi. Toi seul peux inviter, retirer un voyageur qui a un compte, clore ou supprimer le séjour. Si tu gardes la main sur le programme, eux ne peuvent plus le changer, mais ils gardent les messages, les dépenses et leurs bagages." },
    OPTIONS.sondage && { q: "Comment décider à plusieurs ?", a: "Sur la page Séjour, clique sur 'Poser une question au groupe'. Écris jusqu'à six réponses, chacun touche la sienne." },
    OPTIONS.envies && { q: "Où noter une idée de sortie sans date ?", a: "En bas du planning, dans 'La boîte à envies'. Chacun propose une sortie et poinçonne celles qui lui plaisent, même si l'organisateur garde la main sur le programme. Clique ensuite sur 'Choisir sa journée' : l'idée passe au planning." },
    OPTIONS.message && { q: "Comment prévenir tout le groupe ?", a: "Sur la page Séjour, l'organisateur clique sur 'Épingler un message'. Il reste en haut pour tout le monde, et tu vois combien de personnes l'ont lu." },
    OPTIONS.confier && { q: "Je peux laisser quelqu'un d'autre organiser ?", a: "Oui. Dans 'Voyageurs du séjour', ouvre son prénom, puis clique sur 'Lui confier le séjour'. Tu restes à bord comme invité." },
    OPTIONS.droits && { q: "Je peux empêcher les autres de changer le programme ?", a: "Oui, si tu organises le séjour. Dans 'Voyageurs du séjour', règle 'Le programme' sur 'Moi seul peux le changer'. Les autres gardent leurs bagages, leurs billets, le budget, les votes et les messages." },
    { q: "Et si j'ai reçu un code ?", a: "Sur la page d'accueil, clique sur « J'ai un code », puis crée ton compte ou connecte-toi." },
    OPTIONS.exemple && { q: "Comment montrer le site à un ami sans compte ?", a: "Envoie-lui l'adresse du site suivie de /?exemple. Il visite un séjour exemple, avant, pendant et après le départ. Rien n'est enregistré." },
    { q: "Pourquoi je ne vois pas mon invitation ?", a: "Vérifie que ton ami a utilisé le même e-mail que celui de ton compte, et que tu as confirmé cet e-mail en cliquant sur le lien reçu à l'inscription." },
    { q: "Comment gérer les voyageurs ?", a: "Clique sur 'Mon compte' en haut à droite, puis sur 'Voyageurs du séjour'. Tu peux ajouter quelqu'un, choisir ses jours ou le retirer. Si la personne retirée a un compte, les anciens liens d'invitation sont coupés : crée un nouveau lien si tu attends encore quelqu'un." },
    OPTIONS.prenoms && { q: "Comment changer un prénom ?", a: "Le tien se change dans 'Mon compte', 'Mes informations'. Pour un voyageur sans compte, ouvre son prénom dans 'Voyageurs du séjour'." },
    OPTIONS.regimes && { q: "Comment signaler une allergie ou un régime ?", a: "Dans 'Planning', section 'Qui cuisine ?', clique sur 'Mes allergies et régimes'. C'est gardé dans ton compte, et le groupe ne le voit que si tu coches 'Le montrer aux voyageurs de ce séjour'. Il est alors rappelé à ceux qui cuisinent. L'IA ne le reçoit jamais." },
    { q: "Je peux ajouter quelqu'un qui n'a pas de compte ?", a: "Oui, dans 'Voyageurs du séjour', clique sur 'Ajouter' et écris son prénom. Il compte dans les partages. S'il crée un compte et rejoint le séjour, la page Séjour lui demande si c'est lui, et il retrouve sa part, ses jours et sa valise." },
    { q: "Si quelqu'un part, que deviennent ses dépenses ?", a: "Quand tu retires un voyageur, tu choisis : il garde sa part, ou elle est partagée entre ceux qui restent. Ce qu'il a déjà payé compte toujours, et son nom reste dans les comptes." },
  ]},
  { title: 'Planning', items: [
    { q: "Comment ajouter une activité ?", a: "Dans le planning, clique sur 'Ajouter une activité' sous le jour voulu. Remplis le titre, l'heure, la durée, la distance, le prix, etc." },
    OPTIONS.imprimer && { q: "Je peux imprimer le programme ?", a: "Oui. Clique sur 'Partager', puis sur 'Imprimer ou PDF'. 'Pour le groupe' ne montre rien de privé. 'Pour moi' ajoute tes billets avec leur QR code, tes tâches et ta valise." },
    OPTIONS.nouveautes && { q: "Comment voir ce qui a changé ?", a: "Quand tu reviens, la page Séjour affiche 'Depuis ta dernière visite' : les activités ajoutées ou déplacées, les dépenses et ce qu'on t'a confié. C'est retenu appareil par appareil." },
    OPTIONS.commentaires && { q: "On peut discuter d'une activité ?", a: "Oui. Ouvre-la dans le planning et écris un mot en dessous. Le nombre de messages s'affiche à côté de son titre." },
    { q: "L'IA peut proposer des activités ?", a: "Oui ! Clique sur 'Demander à l'IA' en haut du planning ou sous un jour. L'intelligence artificielle te proposera des idées d'activités en fonction de ta destination. Elle ne te reproposera pas celles que tu as déjà ajoutées." },
    { q: "Mon séjour est déjà organisé (UCPA, agence, club) ?", a: "Clique sur 'Nouveau séjour', puis sur 'Séjour déjà organisé ?' et colle le lien de la page ou ajoute son PDF. L'IA prépare le programme, la valise et les infos pratiques, et tu relis avant de créer. Si la page ne s'ouvre pas, colle son texte." },
    { q: "J'arrive avant le séjour organisé, ou je reste après ?", a: "Donne ta date d'arrivée à toi. L'IA te propose les départs les plus proches, tu touches le bon, et tes jours d'avant restent libres. Si la page n'affiche pas ses dates, vérifie-les sur le site de l'organisateur. À la relecture, coche 'J'arrive avant le programme' ou 'Je reste après le programme'. Si tu dors dans une autre ville, écris-la : elle devient une étape à part. Séjour déjà créé ? Clique sur 'Ajouter une étape' dans le planning, même pour une date d'avant." },
    { q: "Comment corriger ce que l'IA a préparé ?", a: "Pendant la relecture, touche le crayon à côté d'un moment : tu changes le titre, l'heure ou le jour. 'Séparer en deux' coupe une activité en deux séances. Une fois le séjour créé, ouvre l'activité dans le planning : les mêmes boutons y sont." },
    { q: "Mon trajet n'est pas celui des autres ?", a: "Dans l'activité, choisis ton prénom dans 'Pour qui ?'. Dans le planning, 'Mon programme' montre seulement ce qui te concerne, et 'Tout le monde' montre qui arrive quand." },
    { q: "Pourquoi des titres restent en haut et en bas de mon téléphone ?", a: "Ce sont les catégories de la page. En bas, la suivante attend, fermée : elle s'ouvre quand tu arrives dessus. En haut, celle d'avant se referme sous le titre de celle que tu lis. Touche un titre pour y aller." },
    { q: "Comment réorganiser les activités ?", a: "Dans une journée, elles se rangent toutes seules par heure. Pour l'ordre ou le jour, ouvre une activité : 'Avancer' ou 'Reculer dans la journée', ou 'Déplacer' pour un autre jour. À la souris, tu peux aussi la faire glisser. Si tu choisis une date en dehors du séjour, les dates du séjour s'allongent." },
    OPTIONS.repas && { q: "Qui cuisine ce soir ?", a: "En bas du planning, 'Qui cuisine ?' montre les soirs où rien n'est prévu. Clique sur 'Je cuisine', écris le plat et les ingrédients : ils partent dans la liste de courses. Le nombre de personnes à table suit les jours de chacun. Un restaurant déjà au planning compte aussi." },
    OPTIONS.corvees && { q: "Comment marche la roue des corvées ?", a: "En bas du planning, choisis les corvées, puis 'Lancer la roue'. Elle tombe seulement sur ceux qui en ont fait le moins, selon leurs jours sur place. 'Tout répartir d'un coup' remplit tout le séjour. Tu peux ensuite donner une corvée à quelqu'un d'autre." },
    { q: "Comment supprimer une journée ?", a: "Le premier ou le dernier jour se supprime, et le séjour raccourcit. Une journée du milieu peut seulement être vidée." },
    { q: "Que se passe-t-il pendant le séjour ?", a: "La page Séjour affiche la journée comme un panneau de gare : le prochain rendez-vous, la météo et ce qu'il reste à mettre dans le sac. Donne une heure à tes activités pour voir le temps qu'il reste." },
    { q: "C'est quoi 'Pas fait' ?", a: "Si tu décides de ne pas faire une activité, clique 'Pas fait'. Elle sera barrée et exclue des statistiques (km, durée, coût) mais pas supprimée du planning." },
    OPTIONS.question && { q: "Je peux poser une question sur mon séjour ?", a: "Oui, sur la page Séjour, dans 'Demande à ton séjour' : 'À quelle heure est mon trajet ?', 'Je dois combien ?'. L'IA répond avec ce qui est noté, et rien d'autre. Chaque question compte dans tes 30 demandes à l'IA par jour." },
    OPTIONS.dicter && { q: "Je peux dicter au lieu de tout remplir ?", a: "Oui. Dans 'Planning', section 'Dis-le, c'est rangé', dis ou écris une phrase : 'Resto samedi 20 h, 30 € chacun', 'J'ai payé 40 € d'essence', 'Acheter du pain'. L'IA la range au bon endroit, tu relis, puis tu ajoutes. Pas de bouton 'Dicter' ? Sers-toi du micro de ton clavier." },
    { q: "D'où viennent les infos de l'IA ?", a: "L'IA (Gemini) utilise ses connaissances générales. La source est indiquée sous chaque suggestion. Pour les randonnées, vérifie toujours les infos sur les sites officiels (office de tourisme, topos IGN)." },
    { q: "D'où viennent la météo et les alertes ?", a: "Des prévisions d'Open-Meteo. Le site les compare à ton programme et te prévient jusqu'à cinq jours avant : orage, vent, neige, pluie, forte chaleur ou grand froid. C'est indicatif : en France, les alertes officielles sont sur Météo France Vigilance." },
    OPTIONS.bonJour && { q: "Et s'il pleut le jour d'une sortie ?", a: "Si une sortie dehors tombe sous la pluie et qu'une autre journée s'annonce belle, le planning te propose d'échanger. Les repas, les trajets et ce qui est réservé ou déjà payé ne bougent pas. Tu peux annuler juste après, ou choisir 'Laisser comme ça'." },
    OPTIONS.plan && { q: "C'est quoi le plan du séjour ?", a: "Sur la page Séjour, ton programme dessiné comme un plan de métro : une ligne par jour, un arrêt par activité, et le logement au milieu. Touche un arrêt pour voir l'heure, y aller ou ouvrir le détail. Le train attend juste avant ton prochain arrêt. C'est un schéma : les distances ne sont pas à l'échelle." },
    OPTIONS.plan && { q: "Comment avoir le bouton 'Y aller' ?", a: "Ouvre l'activité, clique sur 'Modifier' et remplis 'Lieu ou adresse'. Le plan ouvre alors l'itinéraire, et te dit à peu près combien de minutes à pied depuis le logement si son adresse est notée aussi." },
    OPTIONS.surPlace && { q: "À l'étranger, quelle heure est affichée ?", a: "L'heure du lieu, puis celle de chez toi avec le décalage. L'heure UTC est indiquée à côté." },
    OPTIONS.bord && { q: "C'est quoi l'écran de bord ?", a: "Pendant le séjour, clique sur 'Ouvrir l'écran de bord' sur la page Séjour. L'heure, la météo et le prochain arrêt s'affichent en grand : pose ton téléphone ou une tablette sur la table, l'écran reste allumé." },
    OPTIONS.moments && { q: "La page change pendant le séjour ?", a: "Oui. La veille, elle montre l'heure du départ, ton billet et ce qui manque dans ta valise. Sur place, le panneau du jour. Le dernier jour, la valise du retour. Ensuite, les comptes à régler et les photos." },
    { q: "La météo change avec les étapes ?", a: "Oui. Chaque étape a sa météo, et la page suit l'étape où tu es." },
  ]},
  { title: 'Billets', items: [
    { q: "Comment ajouter mes billets de train ou une réservation ?", a: "Sur la page Séjour ou Planning, clique sur 'Ajouter un billet, une info'. Donne un PDF, une capture d'écran ou le texte de l'e-mail : l'IA range chaque chose au bon jour, et tu relis avant d'enregistrer. Tu peux recommencer autant de fois que tu veux. Garde bien tes billets, Wagon 9 ne conserve pas les fichiers." },
    { q: "Wagon 9 peut afficher le QR code de mon billet ?", a: "Oui. Donne le PDF ou une photo nette du billet : le QR code est lu sur ton appareil, puis redessiné. Clique sur 'Montrer mon billet' pour l'avoir en grand, même sans réseau. Garde quand même ton billet d'origine, au cas où." },
    { q: "Où ranger mes billets et mes références ?", a: "Dans 'Infos', section 'Billets et réservations'. Choisis 'Pour moi' ou 'Pour le groupe'. Touche une référence pour la copier. Le jour même, le billet s'affiche aussi sur la page Séjour. Wagon 9 garde les numéros, les adresses et le QR code, pas les fichiers." },
    OPTIONS.voitures && { q: "On vient en voiture, comment s'organiser ?", a: "Dans 'Infos', section 'Les voitures' : ajoute la tienne avec l'heure, le lieu de départ et le nombre de places. Chacun clique sur 'Je monte' et dit où passer le prendre. Après le trajet, 'Partager l'essence' note la dépense entre ceux qui étaient à bord." },
    OPTIONS.famille && { q: "Mes parents veulent savoir où on est, sans compte ?", a: "Clique sur 'Partager', puis 'Page pour la famille', et envoie-leur le lien. Ils voient les lieux, les dates, le retour et les prénoms. Jamais le budget, les réservations ni le programme. L'adresse du logement n'apparaît que si tu coches la case. Tu peux couper le lien quand tu veux, et il s'éteint une semaine après le retour." },
    OPTIONS.traduire && { q: "Je peux traduire un menu ou un panneau ?", a: "Oui. Dans 'Infos', clique sur 'Traduire une photo'. Sur un menu, les plats à éviter sont signalés d'après tes allergies et régimes, et ceux que tes amis ont choisi de montrer. Cette comparaison se fait sur ton appareil : tes allergies ne partent pas vers l'IA. Elle devine les ingrédients, donc demande toujours au serveur en cas d'allergie." },
    OPTIONS.phrases && { q: "Et pour parler sur place ?", a: "Dans 'Infos', 'Quelques mots sur place' donne dix phrases dans la langue du pays, avec la prononciation. Elles s'ouvrent sans réseau. 'Écouter' se sert de la voix de ton appareil, s'il en a une dans cette langue." },
    { q: "Qui voit mes billets et mes dépenses ?", a: "Ce qui est 'Pour moi' est rangé à part : les autres voyageurs ne peuvent pas le voir. Si tu notes un trajet dans le planning, le groupe peut voir l'heure à laquelle tu arrives, jamais ta référence ni ton QR code. La personne qui gère le site peut y accéder, pour dépanner." },
  ]},
  { title: 'Budget', items: [
    { q: "Comment fonctionne le budget ?", a: "Chacun a le sien. La page montre ce que le séjour te coûte à toi : tes dépenses, plus ta part de celles du groupe. Fixe ton budget, et elle te dit ce qu'il te reste." },
    OPTIONS.prevu && { q: "Comment savoir combien ça va coûter avant de réserver ?", a: "Dans 'Budget', remplis 'Combien ça va coûter ?' : le trajet, le logement, les repas, les activités. Choisis par personne, par jour ou pour tout le groupe. Le total de chacun suit ses jours et ses nuits. Tout le groupe voit et peut changer l'estimation, qui ne compte pas comme une dépense." },
    OPTIONS.ticket && { q: "Je peux juste photographier le ticket ?", a: "Oui. Dans 'Budget', clique sur 'Ajouter une dépense', puis 'Prendre le ticket en photo'. L'IA remplit la somme, la monnaie, le jour et la catégorie. Vérifie, puis ajoute. La photo n'est pas gardée." },
    OPTIONS.monnaies && { q: "On a payé dans une autre monnaie ?", a: "Dans une dépense, écris la somme payée sur place : la monnaie du pays est déjà choisie, et tu peux la changer. Wagon 9 la convertit en euros au taux de ce jour-là. Ta banque a pris un autre taux ? Clique sur 'Changer le taux'." },
    OPTIONS.monnaies && { q: "Et si le séjour traverse plusieurs pays ?", a: "Chaque étape a sa monnaie. Le site la trouve d'après le pays, et tu peux la changer dans 'Budget', 'La monnaie de chaque étape', ou en modifiant le séjour. Les dépenses et les prix des activités prennent celle du jour. Les totaux et les remboursements restent en euros." },
    { q: "On ne paie pas tous le même prix ?", a: "Dans une dépense 'Pour le groupe', choisis 'Un montant par personne' et écris ce que chacun doit. Sinon, la somme est partagée entre les personnes choisies, selon les jours où elles sont là." },
    { q: "Comment fonctionnent les remboursements ?", a: "Wagon 9 calcule qui doit combien à qui, au centime près, avec le moins de virements possible. Quand c'est payé, clique sur 'C'est réglé'. Pour rembourser en plusieurs fois, clique sur 'Payé en partie' et note la somme : le site calcule ce qui reste. Au dernier remboursement, on fête ça." },
    OPTIONS.rembourser && { q: "Comment rembourser quelqu'un, ou me faire rembourser ?", a: "Dans 'Budget', clique sur 'Comment me rembourser' et note ton lien de paiement (PayPal, Lydia, Revolut) ou ton IBAN. Tu choisis pour chaque séjour s'ils peuvent être montrés. Un ami qui te doit de l'argent touche 'Rembourser' : il voit ton lien ou ton IBAN et la somme exacte. Personne d'autre dans le groupe ne peut le voir. Wagon 9 ne touche jamais à l'argent." },
    OPTIONS.relance && { q: "Un ami oublie de me rembourser ?", a: "Dans 'Budget', à côté de ce qu'il te doit, clique sur 'Lui rappeler'. Un message poli est prêt, tu choisis où l'envoyer." },
    { q: "L'IA note aussi les prix ?", a: "Oui, ceux qui sont écrits sur tes billets, factures et confirmations. Avant d'enregistrer, vérifie chaque montant et choisis 'Pour moi', 'Pour le groupe' ou 'Certaines personnes'. Tu peux redonner un document : une dépense déjà notée est décochée. Les bons d'achat ne sont pas comptés, et si un prix n'est pas écrit, tu peux l'ajouter à la main." },
    { q: "Je peux ajouter un prix aux activités ?", a: "Oui. Dans 'Plus de détails', écris le prix par personne. Si tu coches 'Ajouter au budget', Wagon 9 le multiplie par le nombre de personnes présentes ce jour-là. Si tu changes le prix, la dépense suit." },
    { q: "Je peux lier une dépense à une activité ?", a: "Oui. Quand tu ajoutes ou modifies une dépense, choisis la journée puis l'activité." },
    { q: "Comment modifier ou supprimer une dépense ?", a: "Dans 'Budget', chaque dépense a ses boutons 'Modifier' et 'Supprimer'." },
  ]},
  { title: 'Bagages', items: [
    { q: "Comment ne rien oublier avant de partir ?", a: "Sur la page Séjour, la liste 'À faire avant de partir' dit qui fait quoi, et pour quand. Choisis 'Chacun doit le faire' pour un papier que tout le monde doit envoyer. L'IA remplit le début de la liste quand tu lui donnes une page ou un e-mail." },
    OPTIONS.controleur && { q: "À quoi sert le contrôle avant départ ?", a: "Le site vérifie seul s'il manque un logement, un trajet, un dîner, ou si deux choses se chevauchent. 'Appeler le contrôleur' demande à l'IA de relire tout le séjour pour trouver le reste. Pour chaque point : 'Noter à faire' ou 'Ignorer'. Toi seul vois cette liste, et un appel compte pour une demande à l'IA." },
    OPTIONS.dessus && { q: "Comment ranger ma valise ou mon sac dessinés ?", a: "Touche une case : l'affaire tombe dedans et elle est cochée. Touche-la encore pour la ressortir. Dans le sac à dos, les petites affaires vont en haut, et la gourde sur le côté. 'Vue de face' montre l'autre dessin." },
    OPTIONS.meteoValise && { q: "La valise tient compte de la météo ?", a: "Oui. À partir de dix jours avant ton départ, la page Bagages compare la météo prévue à tes bagages et te dit ce qu'il manque : bonnet, veste de pluie, crème solaire… Ajoute tout en un clic, ou réponds 'Pas besoin'." },
    OPTIONS.conseils && { q: "L'IA peut m'aider à faire mes bagages ?", a: "Oui. Dans 'Bagages', clique sur 'Demander des idées'. L'IA regarde le programme, le lieu, la saison et ce que tu as déjà noté, puis propose quoi mettre dans tes bagages. Sans valise, elle propose moins de choses, et plus légères. Ajoute ce qui te plaît : c'est rangé dans 'À mettre', et tu coches quand c'est dedans." },
    { q: "Une affaire est notée deux fois, que faire ?", a: "Le site n'ajoute qu'une fois la même affaire, même écrite autrement ('Couteau' et '1 couteau'). S'il en reste, un encadré jaune apparaît au-dessus de la liste : 'N'en garder qu'un', 'Tout réunir', ou 'Garder les deux' si ce sont deux choses différentes." },
    { q: "Je pars avec un seul sac, ou plusieurs valises ?", a: "En haut de 'Bagages', choisis combien de valises et de sacs à dos tu emportes. Chaque bagage a sa liste, et tu peux lui donner un nom, comme 'Soute' ou 'Cabine'. Chaque voyageur choisit les siens." },
    { q: "Je peux garder mes affaires de toujours d'un séjour à l'autre ?", a: "Oui. Dans 'Bagages', clique sur 'Créer ma liste' et note ce que tu emportes à chaque fois. À chaque nouveau séjour, 'Tout ajouter' met d'un coup ce qui manque. Pour y ajouter une affaire déjà dans ta valise, ouvre son menu et choisis 'Ajouter à ma liste habituelle'." },
    { q: "Si j'enlève une valise, je perds ma liste ?", a: "Non. Ses affaires tombent par terre, sur le quai. Touche-les puis touche un bagage pour les ranger, ou range tout d'un coup. Pour passer des affaires d'un bagage à l'autre, ouvre le menu d'un bagage et choisis 'Transvaser'." },
    { q: "Quelle différence entre valise et sac ?", a: "La valise = ce que tu emportes pour tout le séjour. Le sac à dos = ce que tu prends chaque jour en rando/sortie. Coche une affaire : elle saute dans le bagage dessiné. Décoche-la : elle en ressort. Quand tout y est, la valise se ferme." },
    { q: "Chaque voyageur a sa propre liste ?", a: "Oui ! En haut de la page Bagages, tu verras les prénoms des voyageurs. Clique sur un prénom pour voir et modifier sa liste." },
    { q: "Qui apporte la crème solaire ?", a: "Dans 'Bagages', la liste 'Qui apporte quoi' sert aux affaires communes. Une personne clique sur 'Je prends', et tout le monde le voit." },
    OPTIONS.courses && { q: "On peut faire une liste de courses ?", a: "Oui, sur la page Bagages. Tout le monde partage la même liste et coche ce qui est dans le chariot. Choisis 'Pour moi' pour un achat que toi seul verras." },
  ]},
  { title: 'Au retour', items: [
    { q: "Que se passe-t-il quand le séjour est fini ?", a: "La page Séjour passe en mode 'Souvenirs' avec un résumé du voyage. Tu peux ajouter des photos par journée et ranger le séjour dans tes archives. L'organisateur peut aussi le clore." },
    OPTIONS.tampons && { q: "Comment gagner des tampons ?", a: "Chaque séjour terminé ajoute le tampon de sa destination dans 'Mon compte', 'Mes voyages'. Les exploits comptent tes kilomètres, tes jours, tes amis et tes pays : la page dit ce qu'il te manque pour le prochain." },
    { q: "Une facture est pour deux personnes ?", a: "Si leurs noms sont écrits dessus, le site les reconnaît et propose la part de chacun. S'il manque un nom, il te demande qui c'est. Si la facture dit seulement '2 personnes', tu choisis lesquelles. Vérifie aussi qui a payé avant d'enregistrer." },
    { q: "Un ami ajoute ses factures, je les vois ?", a: "S'il choisit 'Pour moi', elles vont dans son budget à lui et personne d'autre ne les voit. S'il choisit 'Pour le groupe' ou 'Certaines personnes', elles vont dans le budget commun et comptent dans qui doit combien." },
    OPTIONS.ticketSejour && { q: "C'est quoi le ticket du séjour ?", a: "Une image à garder ou à envoyer, comme un ticket de caisse : ce que le groupe a dépensé, qui doit combien, et les chiffres du séjour. Dans 'Budget', clique sur 'Imprimer le ticket du séjour'. Tes dépenses privées n'y sont pas." },
    OPTIONS.carnet && { q: "Où retrouver mes anciens voyages ?", a: "Dans 'Mon compte', 'Mes voyages'. Tous les séjours terminés y sont, même archivés." },
    OPTIONS.reseau && { q: "C'est quoi 'Ton réseau' ?", a: "Dans 'Mes voyages', une carte où chaque séjour terminé ouvre une gare, avec une couleur par année. Le prochain est en pointillés. Écris ta ville de départ pour tracer les lignes : toi seul la vois. Il manque une gare ? Vérifie la destination du séjour." },
    { q: "À quoi servent les trous sur le billet ?", a: "Un trou par journée terminée. Le jour même, appuie sur le rond du jour pour le poinçonner toi-même. À la fin, partage ton billet en souvenir." },
    OPTIONS.bilan && { q: "Je peux partager un souvenir du séjour ?", a: "Oui. Quand le séjour est fini, clique sur 'Créer mon souvenir' : une image au format story ou carré, avec ta photo, tes chiffres et tes meilleurs moments. Les prix n'y sont jamais, et les prénoms des autres seulement si tu coches la case." },
    { q: "Je peux ajouter des photos souvenirs ?", a: "Oui ! Sur la page Séjour, une fois rentré, clique sur 'Voir les photos', puis 'Ajouter des photos' sous une journée. Tu peux en choisir plusieurs d'un coup, jusqu'à 5 par jour." },
    { q: "Clore ou archiver, quelle différence ?", a: "Clore, c'est pour tout le monde : seul l'organisateur peut le faire. Le programme ne bouge plus, mais les comptes et les photos restent ouverts, et il peut le rouvrir. Archiver, c'est juste chez toi : le séjour quitte ta liste, tes amis ne voient aucun changement, et tu le retrouves dans 'Gérer'." },
  ]},
].map(x => ({ ...x, items: x.items.filter(Boolean) }))

// L'essentiel, en quelques phrases
const ESSENTIEL = [
  ['Crée le séjour', "Une destination et des dates, à chercher ensemble si besoin, ou le lien d'un séjour déjà organisé."],
  ['Invite tes amis', 'Par e-mail, lien ou QR code, pour tout le séjour ou quelques jours.'],
  ['Remplissez le planning', "À la main, avec les idées de l'IA, ou en lui donnant vos billets."],
  ['Notez les dépenses', 'Ou prenez le ticket en photo. Wagon 9 calcule qui doit combien.'],
  ['Préparez les bagages', "Valise, sac à dos ou les deux : chacun choisit. Une liste à part pour ce qui sert à tous."],
  ['Laisse-toi guider', "Sur place, la page Séjour affiche la suite de la journée, et ton téléphone te prévient avant un départ."],
]

// Les petits mots ne comptent pas dans la recherche
const VIDES = new Set(['how', 'what', 'the', 'can', 'for', 'and', 'with', 'does', 'comment', 'est', 'que', 'quoi', 'les', 'des', 'une', 'mon', 'mes', 'pour', 'dans', 'faire', 'avec', 'puis'])

// Range les thèmes dans `n` colonnes de hauteur proche, sans changer leur ordre dans une colonne
function enColonnes(sections, n) {
  const cols = [...Array(n)].map(() => ({ poids: 0, l: [] }))
  sections.map((x, i) => ({ x, i, poids: x.items.length + 2 })).sort((a, b) => b.poids - a.poids).forEach(s => {
    const c = cols.reduce((a, b) => (b.poids < a.poids ? b : a))
    c.poids += s.poids; c.l.push(s)
  })
  return cols.map(c => c.l.sort((a, b) => a.i - b.i)).filter(l => l.length).sort((a, b) => a[0].i - b[0].i).map(l => l.map(s => s.x))
}
// Un seul thème, ou peu de réponses : ses questions se partagent les colonnes
const coupe = (x, n) => [...Array(n)].map((_, c) => { const t = Math.ceil(x.items.length / n); return [{ title: x.title, items: x.items.slice(c * t, (c + 1) * t) }] }).filter(l => l[0].items.length)

function useColonnes() {
  const lit = () => (window.innerWidth > 1100 ? 3 : window.innerWidth > 700 ? 2 : 1)
  const [n, setN] = useState(lit)
  useEffect(() => { const f = () => setN(lit()); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])
  return n
}

export function FAQ() {
  const n = useColonnes()
  const [cherche, setCherche] = useState('')
  // Tout est visible d'un coup d'œil sur grand écran ; un thème à la fois sur téléphone, sinon la page est trop longue
  const [theme, setTheme] = useState(() => (n > 1 ? -1 : 0))
  const mots = sansAccents(cherche).split(/[^a-z0-9]+/).filter(m => m.length > 2 && !VIDES.has(m))
  const sections = SECTIONS.map(x => ({ ...x, items: x.items.filter(({ q, a }) => mots.every(m => sansAccents(q + ' ' + a).includes(m.replace(/s$/, '')))) })).filter(x => x.items.length)

  const trouvees = sections.flatMap(x => x.items)
  const visibles = mots.length ? sections : theme < 0 ? SECTIONS : [SECTIONS[theme]]
  const colonnes = visibles.length === 1 ? coupe(visibles[0], n) : enColonnes(visibles, n)

  return (
    <>
      <section className="q9-essentiel"><div className="q9-in">
        <h2>L'essentiel</h2>
        <ol>{ESSENTIEL.map(([t, d], i) => <li key={t}><span aria-hidden="true">{i + 1}</span><div><b>{t}</b><small>{d}</small></div></li>)}</ol>
      </div></section>
      <section id="questions" className="q9-bleu q9-aide"><div className="q9-in">
        <div className="q9-aide-tete">
          <h2>Une question ?</h2>
          <input name="q9-chercher-dans-aide" className="q9-cherche" type="search" aria-label="Chercher dans l'aide" value={cherche} onChange={e => setCherche(e.target.value)} placeholder="Billet, budget, inviter…" />
        </div>
        <div className="q9-themes" role="group" aria-label="Thèmes">
          <button className="q9-pilule" aria-pressed={!mots.length && theme < 0} onClick={() => { setTheme(-1); setCherche('') }}>Tout</button>
          {SECTIONS.map((x, i) => <button key={x.title} className="q9-pilule" aria-pressed={!mots.length && i === theme} onClick={() => { setTheme(i); setCherche('') }}>{x.title}</button>)}
        </div>
        <p className="q9-note" role="status">{mots.length > 0 && (trouvees.length ? `${trouvees.length} réponse${trouvees.length > 1 ? 's' : ''} pour « ${cherche} »` : `Rien sur « ${cherche} ». Essaie avec un seul mot.`)}</p>
        <div className="q9-reponses" style={{ '--colonnes': n }}>
          {colonnes.map((l, c) => <div key={c}>{l.map(x => (
            <div key={x.title} className="q9-rubrique">
              {visibles.length > 1 && <h3>{x.title}</h3>}
              {x.items.map(({ q, a }) => <details key={q + (mots.length > 0)} open={mots.length > 0 && trouvees.length === 1}><summary>{q.replace(/ (?=[?!:])/g, '\u00a0')}</summary><p>{a}</p></details>)}
            </div>
          ))}</div>)}
        </div>
      </div></section>
    </>
  )
}
