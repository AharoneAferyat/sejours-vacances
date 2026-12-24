# Wagon 9

*(anciennement Séjours Vacances, puis Quai 9)*

Application web de planification de séjours & randonnées entre amis — React + Firebase.

## Stack
- **React 18 + Vite 5** — déployé sur Netlify via GitHub
- **Firebase Firestore** — sync temps réel entre appareils
- **Firebase Auth** — compte par e-mail et mot de passe, ou avec Google
- **Gemini API** — IA activités via Netlify Function proxy (fallback chain multi-modèles)
- **Open-Meteo** — météo automatique par GPS (prévisions horaires, min/max, humidité, lever/coucher)
- **Unsplash** — photos des destinations via Netlify Function (`/api/unsplash`), réponses gardées 24 h par Netlify
- **Nominatim** — géocodage adresse → lat/lon
- **QR Code** — générateur SVG pur JavaScript (aucune dépendance externe)

## URLs
- Site : https://quai9.netlify.app (l'ancienne adresse reste en place jusqu'au nom de domaine Wagon 9)
- Code : https://github.dev/AharoneAferyat/sejours-vacances

## Firebase
- Project ID : `sejours-vacances`
- Auth : Google et « Adresse e-mail/Mot de passe » activés
- L'identifiant du projet garde l'ancien nom : ne pas le changer, les données y sont rattachées
- Domaines autorisés (Authentication → Paramètres → Domaines autorisés) : `sejours-vacances.netlify.app` et `quai9.netlify.app`

## Variables d'environnement Netlify
- `GEMINI_API_KEY` — clé Gemini (une seule)
- `UNSPLASH_ACCESS_KEY` — clé Unsplash (photos des destinations)
- `NODE_VERSION` : à supprimer si elle vaut 18. Node 22 est réglé dans `netlify.toml`

Pour les e-mails (facultatif, le site marche sans) :
- `GMAIL_ADRESSE` : l'adresse Gmail du site
- `GMAIL_MOT_DE_PASSE` : un « mot de passe d'application » de cette adresse (validation en deux étapes obligatoire), pas son vrai mot de passe
- `FIREBASE_COMPTE` : tout le contenu du fichier JSON créé dans Firebase → Paramètres du projet → Comptes de service → Générer une nouvelle clé privée. Cette clé ouvre toutes les données : jamais dans GitHub ni dans un message
- Après avoir ajouté les variables, relancer un déploiement

## Admin
- **Un seul admin** : UID `lecSvR1xE5Ni17pngVfODqJ0XBs1`
- Accès admin via « Mon compte » en haut à droite, puis « Administration »

## Règles Firestore
Elles sont dans `firestore.rules`. Après chaque modification du fichier : Firebase → Firestore Database → Règles, tout remplacer, Publier.

## Où sont rangées les données
- `users/{uid}` : réglages personnels, lisibles par la personne seulement (contient encore l'ancienne copie des séjours d'avant la v3)
- `trips/{id}` : un document par séjour (`ownerUid`, `memberUids`, `invitedEmails`), lisible par ses membres et les personnes invitées
- `trips/{id}/prives/{uid}` (v7) : ce qui est « Pour moi » (`depenses`, `resas`, `infos`, `budget`), lisible par cette personne seulement (et l'admin)
- `trips/{id}/photos/{id}` : photos souvenirs, à part car un document est limité à 1 Mo
- `invites/{code}` : liens et QR codes d'invitation
- `guestAccess`, `inviteCodes`, `allowedUsers` : anciennes collections, plus utilisées et fermées
- Reprise des anciens séjours : automatique à la première connexion de chacun (`migrateOldTrips` dans `src/firebase.js`)
- Modifications simultanées : fusionnées (`src/utils/merge.js`)

## Droits
- Si l'organisateur supprime son compte, le séjour partagé reste et le premier arrivé devient organisateur
- Organisateur : tout, y compris inviter, retirer un compte, clore, rouvrir et supprimer le séjour
- Invité : modifie planning, budget et listes, retire un voyageur sans compte ; peut quitter le séjour
- Séjour clos : plus rien ne change, sauf les comptes et les photos. Tout passe par `modifie` et `modifieComptes` dans `App.jsx`
- Idée `droits` : `trip.droits === 'lecture'` réserve le programme à l'organisateur (contrôlé par le site, pas par les règles Firebase)

## Limites
- IA : compte obligatoire, 30 demandes par personne et par jour (`DAILY_LIMIT` dans `netlify/lib/limits.mjs`), comptées dans Netlify Blobs
- Photos : 40 demandes par minute et par adresse IP

## Architecture UI

### Intérieur (`src/appli.css`, même construction que l'accueil)
- Barre du haut toujours visible (`Barre` dans `TripHeader.jsx`) : un onglet par séjour (prochains puis passés), « Nouveau séjour », « Gérer », « Mon compte »
- Haut de page `TripHeader.jsx` : paysage, titre de la page, billet avec photo
- Menu `Voie.jsx` : une ligne de train à 5 arrêts (Séjour, Planning, Budget, Bagages, Infos), en bas sur téléphone
- Le train roule jusqu'à l'arrêt ouvert ; on peut aussi l'attraper et le tirer (`useTrain`), le grand comme le petit
- Les pages glissent dans le sens du train ; animations coupées si l'appareil demande moins de mouvement
- Pages en sections de couleur pleine largeur, fenêtres dans `Fenetre.jsx`, phrases et dates dans `utils/texte.js`

### Thème dynamique
- Gradient qui change selon la **saison** ET l'**heure** (nuit/aube/matin/après-midi/soir)
- Photo de fond du header adaptée à la destination
- Cartes neutres/blanches pour la lisibilité

## Fonctionnalités

### Page d'accueil publique
- Visible par tout visiteur non connecté (`src/components/Landing.jsx`, styles dans `src/landing.css`)
- Ciel et collines selon l'heure et la saison, billet avec une autre destination et une autre photo à chaque visite
- Suit l'ordre d'un séjour : IA (idées, page ou billet à lire), vote, jour J, budget, bagages et objets du groupe, étapes jusqu'au billet poinçonné
- Le décor suit la destination du billet
- **À chaque nouveauté**, relire tout ce qui présente le site : cette page, `index.html` (texte pour Google et les partages), `EmptyState.jsx`, l'aide `FAQ.jsx`, ce README
- Bouton « J'ai un code » : codes de séjour (SHR-…)

### Photos différentes à chaque visite
- `src/utils/photos.js` garde jusqu'à 20 photos par destination dans le navigateur (renouvelées chaque semaine) et en choisit une autre à chaque ouverture
- Même photo dans le bandeau et sur le tableau de bord pendant la visite ; en multi-destination, chaque étape a la sienne
- Si Unsplash ne répond pas : dernière photo enregistrée du séjour, puis photo de secours

### Compte
- Inscription libre par e-mail ou Google, sans invitation (`src/components/AuthForm.jsx`)
- Mot de passe oublié, confirmation de l'e-mail, page « Mon compte », suppression du compte en autonomie
- Les invitations reçues n'apparaissent qu'après confirmation de l'e-mail

### Modèles de séjour
- Randonnée, ski, city trip, bord de mer : valise et sac préremplis (`src/data/modeles.js`)

### Créer un séjour depuis une page
- On colle un lien (UCPA, agence, club…) et/ou un texte ; l'IA remplit programme, logement, valise, sac et infos, puis on relit avant de créer
- `ImportSejour.jsx` et `utils/importSejour.js` côté site ; `netlify/functions/import.mjs` et `netlify/lib/sejour.mjs` côté serveur (consignes données à l'IA et tri de sa réponse)
- Compléter un séjour existant : « Ajouter un billet, une info » (Séjour, Planning, Infos). PDF, captures, texte ou lien ; l'IA reçoit le programme actuel pour ne pas répéter, peut mettre à jour une activité, et le site range tout au bon jour (`ajouteAuSejour`)
- 6 fichiers et 4,2 Mo à la fois. Les fichiers ne sont pas conservés
- La page est ouverte par Google (outil `url_context`). S'il n'y arrive pas, `netlify/lib/page.mjs` lit son texte (sites publics seulement, adresses internes refusées). Si rien n'a été lu, la réponse est refusée ; si d'autres documents sont joints, ils sont utilisés et la personne est prévenue
- Site installé sur Android : « Partager » une page vers Wagon 9 ouvre directement cet écran (`share_target` du manifeste)

### Modèles Gemini
- Liste dans `netlify/lib/gemini.mjs`. Google en arrête régulièrement : https://ai.google.dev/gemini-api/docs/deprecations

### Multi-destination (Étapes)
- Un séjour peut avoir **plusieurs destinations** (ex: Val d'Isère → Grenoble → Annecy)
- Chaque étape a : nom, dates, couleur, hébergement, coordonnées GPS, photo, jours/planning
- **Commun** au voyage : voyageurs, budget
- Onglets destination dans le bandeau du séjour, bouton "＋ Étape" toujours accessible
- Ajout possible à la **création**, en **modification**, ou **à tout moment** pendant/après le séjour
- Étapes toujours rangées par date (`rangeEtapes`) : on peut en ajouter une avant la première, avec ou sans les autres voyageurs
- À l'ouverture : l'étape du jour, sinon l'étape principale parmi celles où l'on est
- Programme organisé (UCPA…) et dates à soi : `caleProgramme` place le programme à ses vraies dates, les jours d'avant et d'après restent libres ou deviennent des étapes si une autre ville est donnée
- Choix du départ à la relecture (`departsPossibles`) : dates écrites sur la page, sinon les prochains bons jours de la semaine ; à confirmer si la date donnée n'en fait pas partie
- Rendez-vous par jour d'arrivée (`trip.rdv`, `Rendezvous.jsx`, `utils/rendezvous.js`) : billet, invitation, jour J, messages et agenda
- Inviter pour une seule étape : boutons « … seulement » dans `DayPicker.jsx` ; le billet et le compte à rebours suivent les jours de chacun
- Planning, Infos, Météo, IA = scoped à l'étape active
- Rétrocompatible avec les séjours simple destination

### Invitation
- Par e-mail : l'invitation apparaît dans le compte de la personne et un e-mail part si l'adresse Gmail est branchée (variables Netlify)
- Par lien, code SHR-… ou QR code, avec expiration et nombre de places
- Depuis la page Séjour ou la fenêtre Voyageurs
- Pour tout le séjour ou certains jours seulement

### Partage
- Messages tout prêts et modifiables, adaptés à WhatsApp, Discord, SMS, e-mail ou autre (`utils/messages.js`)
- Image du billet (`utils/ticketImage.js`) et fichier d'agenda

### Planning & Activités
- Planning par jour avec validation
- **Drag & drop** pour réordonner les activités dans un jour
- **"Non fait" (⏭)** : marquer une activité comme non réalisée → exclue des stats (km, durée, coût)
- **Prix par activité** : champ € avec option "Ajouter au budget" (commune ou perso)
- **Source IA** affichée sous chaque suggestion
- L'IA ne repropose pas les activités déjà planifiées
- Liens AllTrails/Visorando seulement pour les randonnées, Google pour tout
- Formulaire : emoji, durée h+min, distance, D+, difficulté, description, conseil, matériel, liens

### Budget
- Une seule page : reste à dépenser, qui doit combien à qui, dépenses (ajout, modification, suppression), répartition
- Dépenses communes partagées selon les jours de présence (`utils/presence.js`), ou avec un montant par personne (`expense.parts: { vid: euros }`)
- Chacun voit son propre total (`monCout` dans `utils/prive.js`) et fixe son propre budget
- Un remboursement marqué comme réglé efface la dette sans changer le total dépensé
- Lien activité ↔ dépense

### Météo
- Le lieu est trouvé tout seul à partir du nom de la destination
- 2 cards : résumé (icône + temp + ressenti + 4 métriques : min/max, vent, humidité, lever/coucher) + prévisions horaires scrollables
- Alertes météo honnêtes (source Open-Meteo, lien vers Météo France Vigilance)
- S'adapte à l'étape active en multi-destination

### Valise (refonte)
- Items par **catégorie** : Vêtements, Toilette, Tech, Matériel rando, Nourriture, Autre
- **Filtres** : Tout / À faire / Essentiels / Consommables
- Badges : Essentiel, Consommable, Partagé avec
- **Suggestions automatiques** basées sur le matériel recommandé des activités
- Par voyageur, avec quantités

### Sac à dos (refonte)
- **Onglet Base** : items permanents (toujours dans le sac)
- **Onglets par jour** : items supplémentaires spécifiques à la journée
- **Suggestions matériel** tirées du champ "gear" des activités du jour
- Items partagés entre voyageurs (qui prend quoi pour le groupe)

### Séjour (page d'accueil du séjour)
- Avant : compte à rebours, ce qu'il reste à préparer, invitation
- Pendant : programme du jour. Après : souvenirs et photos

### Clore / Archiver
- **Clore** : par l'organisateur seulement, pour tout le monde, réouvrable
- **Archiver** : personnel (`users/{uid}.archives`), les autres ne voient aucun changement
- **Photos souvenirs** par journée (5 par jour, 10 Mo maximum chacune avant réduction)

### Admin
- `AdminPanel.jsx` : comptes et séjours, recherche, séjours créés et rejoints
- « Gérer » ouvre le séjour tel qu'il est, avec un bandeau pour quitter (`hooks/useAdmin.js`). Lecture en direct, modifications fusionnées, rien de privé affiché
- « Nouveau séjour » et « Supprimer » agissent sur le séjour géré, jamais sur ceux de l'admin

### Voyageurs
- Ajout, jours de présence, invitation, retrait (`utils/voyageurs.js`)
- Une personne retirée reste dans les comptes (`trip.anciens`) : ce qu'elle a payé compte toujours, sa part est gardée ou répartie

### FAQ
- « Aide » dans le menu du compte
- 7 thèmes, un à la fois, avec recherche
- Une question liée à une idée disparaît avec son interrupteur

## Déploiement
1. Modifier les fichiers sur `github.dev/AharoneAferyat/sejours-vacances`
2. Commit & Push
3. Netlify rebuilde automatiquement (~1-2 min)

---

## Historique des modifications

### Session 1 — Juin 2026
- Création du projet React + Vite
- Structure 3 colonnes, données Val d'Isère codées en dur → Firebase

### Session 2 — Juin 2026
- Firebase Firestore sync, Google Auth, Seed, Infos éditables, fix dates, responsive

### Session 3 — Juin 2026
- Renommage Séjours Vacances, Header dynamique saison/heure, IA Gemini planning semaine, Système d'invitation

### Session 4 — Juillet 2026
- Refonte UI : sidebar + MainHeader photo + bottom nav mobile
- Admin inline, photo destination, thème dynamique, IA renommée, Dashboard Hype Up
- Toolbar emoji, liens auto, admin gestion séjour complet, page d'accueil vide

### Session 5 — Juillet 2026
- **Budget refait** : 4 onglets (Vue d'ensemble, Dépenses, Remboursements Splitwise, Statistiques)
- **Météo refaite** : 2 cards (résumé + prévisions horaires), données honnêtes, alertes source Open-Meteo
- **Admin immersif** : header/sidebar/onglets = séjour géré, valise/sac/voyageurs synchro
- **Multi-destination** : étapes avec onglets, ajout à tout moment, planning/météo/infos scoped
- **Hype Up 3 modes** : countdown / aujourd'hui cliquable (modal détail) / souvenirs + photos
- **Clore / Archiver** séjours + auto-archive 6 mois
- **IA améliorée** : pas de doublons, source affichée, liens intelligents (AllTrails si rando, Google sinon)
- **Voyageurs par étape** + liaison user ↔ voyageur (UID Google) + auto-link rétroactif
- **Connexion Google obligatoire** partout (code + lien + QR → Google)
- **Drag & drop** activités pour réordonner
- **"Non fait"** : exclure activité des stats sans supprimer
- **Prix activité** : champ €, ajout auto au budget (commun ou perso), lien activité ↔ dépense
- **Modification dépenses** (pas juste suppression)
- **Dépassement budget** clairement affiché
- **Valise refaite** : catégories, filtres, badges (essentiel/consommable/partagé), suggestions IA
- **Sac à dos refait** : base + par jour, suggestions matériel, items partagés
- **FAQ** : onglet complet, 7 sections, langage simple
- **QR codes** invitations (SVG pur JS, aucune API externe)
- **Programme du séjour** cliquable (→ planning + scroll)
- **Emojis activités** dans le programme du dashboard
- **Bottom sheet** modales sur mobile
- **Responsive** : budget, météo, dashboard, valise, sac adaptés mobile

### Session 6 — Décembre 2026 (v2)
- **Nouveau nom : Quai 9**, logo (`src/components/Logo.jsx`) et icône
- **Page d'accueil publique** à la place de l'écran de connexion, avec l'IA mise en avant
- **Photo différente à chaque visite** (avant : figée à la première ouverture)
- **Corrigé** : un nouvel utilisateur sans accès donné par l'admin était déconnecté en revenant sur l'onglet
- **Corrigé** : les textes et liens des activités ne peuvent plus exécuter de code dans la page
- **Corrigé** : après un code saisi sur l'accueil, l'écran pour rejoindre le séjour ne s'affichait pas

### Session 7 — Décembre 2026 (v3)
- **Intérieur accordé à la page d'accueil** : billet, wagons pour les séjours, viaduc, mêmes couleurs et titres (`src/theme.css`)
- **Vrai formulaire de compte**, inscription libre, invitations dans le compte
- **Séjours partagés pour de vrai** : un document par séjour, modifications en direct
- **Sécurité** : règles Firestore refaites, IA réservée aux comptes avec limite par jour
- **Modèles de séjour**, recherche automatique du lieu, page IA, site installable
- **Corrigé** : les étapes ajoutées commençaient un jour trop tôt
- **Retiré** : codes d'accès INV-…, `seed.js`, `InviteModal.jsx`

### Session 7 bis — Décembre 2026 (v3.1)
- « Se connecter » et « Créer un compte » : deux écrans séparés, deux boutons sur l'accueil
- Administration : photo, nom, e-mail, moyen de connexion et dernière connexion de chacun (enregistrés dans `users/{uid}` à la connexion)
- Anciens comptes reconnaissables grâce à leurs anciens séjours ; les `user_…` datent d'avant la connexion Google
- Message clair quand les séjours ne se chargent pas, reprise des photos interrompue corrigée

### Session 8 — Décembre 2026 (v4)
- Intérieur reconstruit comme la page d'accueil, menu en ligne de train, train que l'on tire pour changer de page
- Invitation pour une partie du séjour, budget partagé selon les jours
- Le séjour partagé survit à la suppression du compte de l'organisateur : **republier `firestore.rules`**
- Partage : messages par plateforme, image du billet, agenda
- **Corrigé** : « Marquer comme réglé » n'effaçait pas la dette, un remboursement comptait comme une dépense
- **Retiré** : barre de gauche, horloge, onglets du budget (Header, MainHeader, BottomNav, TodayZone, CheckList)

### Session 9 — Décembre 2026 (v4.1)
- Séjours de nouveau accessibles en un clic, dans une barre toujours visible en haut ; bouton « Mon compte » écrit en toutes lettres
- Changer de séjour garde la page ouverte (budget, planning…)

### Session 10 — Décembre 2026 (v4.2)
- Créer un séjour en collant le lien d'une page ou un texte
- **Corrigé** : modèles Gemini remplacés (2.0 arrêtés le 1er juin 2026, 2.5 Flash redirigé depuis le 1er décembre 2026)

### Session 11 — Décembre 2026 (v4.3)
- Compléter un séjour petit à petit avec des billets, captures, e-mails ou liens

### Session 12 — Décembre 2026 (v5)
- **Décor selon la destination** : montagne, falaises, mer, ville ou campagne, deviné d'après le lieu et le programme (`utils/decor.js`), modifiable dans « Modifier » (`trip.decor`). Étoiles la nuit, neige ou pluie quand il en tombe vraiment sur place.
- **Billet poinçonné** (`BilletJours.jsx`) : un trou par journée terminée ; celle du jour se poinçonne d'un appui (`day.validated`). « Voyage terminé » à la fin, aussi sur l'image à partager.
- **Jour J** (`JourJ.jsx`) : pendant le séjour, l'écran s'ouvre sur un panneau de gare (prochain départ, météo, affaires à prendre).
- **Qui apporte quoi** (`PourLeGroupe.jsx`) : `trip.partage: [{ id, text, vid }]`, page Bagages.
- **Comparer et voter** (`Pistes.jsx`) : plusieurs liens collés, `trip.options` et `trip.votes` (par compte). L'organisateur choisit et donne la date, le séjour se remplit.
- Corrections : codes météo de la neige, météo du séjour précédent qui restait affichée, bulle du train trop étroite sur téléphone.
- **Accueil** : raconte un séjour du choix au souvenir, avec une section de questions courtes.
- **Aide** (`FAQ.jsx`) : vidéo tout en haut, lancée toute seule avec le son (`Film.jsx`, dans `TripHeader.jsx`), « L'essentiel » en six arrêts, puis les questions, un thème à la fois, avec une recherche dans tous les thèmes.
- **Vidéo de présentation** (`Film.jsx`, `public/wagon9.mp4` en largeur, `public/wagon9-telephone.mp4` en hauteur) : 51 secondes, sans voix, dessins du site et musique composée pour lui. Chargée seulement si on la lance. À refaire quand une grande fonction change.
- Règles Firebase inchangées depuis la v4.
- **v5.1** : IA passée à Gemini Helium (sorti le 18/12/2026, gratuit), avec trois modèles de secours.
- **v5.2** : quand l'IA échoue, le message dit pourquoi (`utils/erreursIA.js`). Google refuse les clés « Standard » depuis septembre 2026 : en créer une neuve sur https://aistudio.google.com/api-keys, la mettre dans `GEMINI_API_KEY`, puis relancer un déploiement.
- **v5.3** : l'IA travaille en arrière-plan (plus d'erreur 504). `import` et `gemini` rangent la demande dans Netlify Blobs, `ia-background` la traite (15 minutes au plus), le site vient chercher le résultat avec `ia-suite` (`utils/demandeIA.js`). Les fichiers sont effacés dès la fin du traitement, au plus tard à la première demande faite après une heure.

- **v5.4** : plus aucun élément au style du navigateur. `Champs.jsx` dessine la date (`ChampDate`), l'heure (`ChampHeure`), les listes (`Choix`, s'écrit comme `<select>`), les cases (`Coche`) et les menus (`Menu`) ; styles dans `champs.css`. Pour poser une question ou afficher un message, utiliser `demander` et `avertir` (`utils/dire.js`), jamais `confirm` ni `alert`. Valise, sac et météo redessinés. Le rayon et les options d'une affaire ajoutée sont maintenant enregistrés.
- **v6** :
  - **À faire avant de partir** (`Taches.jsx`, `utils/taches.js`) : `trip.taches: [{ id, texte, vid, pour, fait, faitPar }]`, `vid: 'chacun'` si tout le monde doit le faire. Page Séjour, jusqu'au départ. L'IA en remplit le début.
  - **Billets et réservations** (`Reservations.jsx`, `utils/resas.js`) : `trip.resas`, page Infos et écran du jour J. Les fichiers ne sont pas gardés.
  - **Sans réseau** : `public/sw.js` garde le site, Firestore garde les séjours (`persistentLocalCache`), et ce qui n'a pas pu partir reste dans `localStorage` (`q9_attente`). Tout est effacé à la déconnexion.
  - **E-mails** : `rappels.mjs` (chaque jour vers 17 h, une semaine avant et la veille du premier jour de chacun) et `invitation.mjs`. L'adresse vient du compte Firebase, jamais du séjour. Chacun peut les couper dans « Mes informations ». Sans les variables, rien ne part et rien n'est affiché.
  - **Dupliquer** (`Dupliquer.jsx`, `utils/copie.js`) dans « Gérer ».
  - **Annuler une suppression** : `annulable(message, action)` dans `utils/dire.js`. À utiliser pour toute suppression.
  - **Dépenses lues par l'IA** : `depenses` dans la réponse (création et ajout), relues ligne par ligne (`Depense` dans `Relecture.jsx`), pour soi (`voyageurData[vid].depenses`) ou pour le groupe (`expenses`). Le total payé seulement, jamais le détail ni les bons d'achat. Les doublons sont repérés par le site (`depensesALire`), donc un document peut être redonné sans risque.
  - **Séjour affiché** (v6.1) : `aOuvrir` et `garde` dans `useStore.js`. Le site n'ouvre jamais seul un séjour archivé ; s'il ne reste que des archives, on voit l'accueil (`EmptyState`) avec leur liste. Le décor n'est plus coupé sur les grands écrans.
  - **IA** : les modèles précis (20 demandes par jour chacun) servent à lire les pages et les billets, les légers (500 par jour) à chercher des activités.
- **v7** (règles Firebase à publier AVANT la mise en ligne) :
  - **C'est pour qui ?** : `utils/prive.js`. À l'écran, la partie privée est réunie avec le séjour (`avecPrive`) ; à l'enregistrement, `updateTrip` la sépare (`separe`). Une réservation ou une info privée porte `prive: true` ; une activité pour une seule personne porte `pour: vid`. Les anciennes dépenses « Pour moi » sont déplacées toutes seules. Sans les nouvelles règles, le site marche comme avant et l'admin voit un bandeau.
  - **IA** : elle propose `pour` (moi ou groupe) sur chaque élément, la place, la ligne, l'avance conseillée et la date limite d'annulation gratuite.
  - **QR codes** : `utils/codes.js` lit le PDF ou la photo sur l'appareil (`zxing-wasm`, `pdfjs-dist`, chargés seulement à ce moment), `MonBillet.jsx` les redessine. Les liens vers une appli sont écartés.
  - **Planning** : « Mon programme » ou « Tout le monde ».
  - **Correction** : une case décochée vite ou une suppression annulée tout de suite ne revient plus en arrière (`enVol` dans `useStore.js`).
- **v7.1** : page Aide refaite, vidéo en haut de page lancée toute seule, un thème de questions à la fois. Plan B quand Google n'ouvre pas un lien (`page.mjs`).
- **v5.4, IA** : la relecture (`Relecture.jsx`) permet de modifier, séparer, déplacer, ajouter ou supprimer un moment, et d'enlever une affaire ou une info. « Séparer » existe aussi dans le planning (`utils/separe.js`). Titres de séjour concis (« Ski - Val d'Isère »), une activité par séance.

- **v7.2** : vérification complète. Activités déplacées hors des dates, jour supprimé qui revenait, étapes et téléphones effacés, « Ajouter au budget » par personne présente, remboursements au centime, voyageur retiré sans casser les comptes, clore et archiver, invitations annulées, admin en direct.
- **v8** : 14 idées dans `src/idees/`, chacune avec son interrupteur dans `src/options.js` (`true` ou `false`). Champs ajoutés au séjour : `message`, `sondages`, `droits`, `courses`, `discord`, et `notes` sur les activités. 
- **v8.1** : choix d'Aharone. Discord (idée 11) est prêt mais éteint. Achats « Pour moi » : `courses` avec `prive: true`, rangés dans la partie privée. Programme à imprimer « Pour le groupe » ou « Pour moi ». Une personne ajoutée à la main puis inscrite retrouve sa place (`reunit` dans `utils/voyageurs.js`, `CestMoi.jsx`). Rappel : « Confier le séjour » demande de publier les règles Firebase de la v8. `src/data/editeur.js` est à compléter avant l'ouverture au public.
- **v8.2** : une seule fois chaque affaire dans la valise et le sac. `utils/doublons.js` : `pareil` (sûr, retiré tout seul à l'ajout et dans les suggestions), `proche` (probable, on demande). `Doublons.jsx` propose de réunir ce qui est déjà en double ; « Garder les deux » est retenu dans `distinct` sur l'affaire. L'IA reçoit la liste de ce qui est déjà dans les bagages.
- **v8.3** : trois idées (options 15 à 17). `MeteoValise.jsx` + `utils/meteoValise.js` : prévisions Open-Meteo sur 16 jours, conseils à partir de 10 jours avant, sans IA ; refus retenus dans `voyageurData[vid].meteoNon`. `Question.jsx` + `utils/question.js` : le séjour est résumé pour l'IA par la fonction `gemini`, sans références, QR codes ni e-mails, et les codes repérés sont masqués (`sansSecrets`) ; rien n'est enregistré. `Bilan.jsx` + `utils/bilanImage.js` : image story (1080 x 1920) ou carrée, dessinée sur l'appareil, sans aucun prix.
- **v8.4** : options 18 et 19. `SurPlace.jsx` : heure et date du lieu (fuseau donné par Open-Meteo), heure de chez soi et décalage à l'étranger, UTC, temps qu'il fait, sur un panneau à volets avec une horloge de quai (v8.5). `utils/alertes.js` : alertes sur les cinq prochains jours du séjour, croisées avec le programme (remplace `DangerAlert.jsx` et `utils/alerts.js`). `Moments.jsx` : la veille, le dernier jour (`voyageurData[vid].retour`) et les 14 jours après, selon les jours de chacun. Une fois sur place, la valise de l'aller n'est plus affichée sur la page Séjour.
- **v8.6** : options 20 et 21. `utils/passage.js` + `passages.css` : les écrans s'enchaînent comme des wagons, dans le sens du train (View Transitions ; sinon, l'ancien glissement), et les blocs arrivent en défilant (`animation-timeline: view()`). Rien ne bouge si l'appareil demande moins d'animations. `idees/Exemple.jsx` + `utils/exemple.js` : séjour exemple à l'adresse `/?exemple`, avec les vrais écrans et un `store` en mémoire (ni compte, ni Firestore, ni IA). L'accueil le montre dans un petit téléphone, d'où `X-Frame-Options = SAMEORIGIN` dans `netlify.toml`.
- **v8.7** : `idees/Bagage.jsx` + `objets.jsx` + `bagage.css` : valise et sac à dos dessinés, une trentaine d'objets reconnus par leur nom (les autres deviennent une pochette), cinq entrées et quatre sorties différentes, passage d'un bagage à l'autre, et une petite copie en bas de l'écran quand le dessin est hors de vue. FAQ en colonnes. Accueil : « Quatre arrêts » juste après le début. `responsive.css` (chargé en dernier) : corrections téléphone, tablette et PC.
- **v8.8** : option 22 (`conseils`). `idees/ConseilsBagages.jsx` + `utils/conseilsBagages.js` : l'IA propose quoi mettre dans la valise et le sac, d'après le programme, le lieu, la saison, la météo et ce qui est déjà noté. Même fonction Netlify que la recherche (`gemini`). Les idées sont gardées dans `voyageurData[vid].conseils` (`valise`, `sac`, `refus`), jamais ajoutées ni cochées toutes seules.
- **v8.9** : un nouveau lien d'invitation expire au bout de 30 jours par défaut (« Sans limite de temps » reste possible), et la liste des liens dit jusqu'à quand chacun marche. Les liens déjà créés ne changent pas.
- **v9.0** : le site s'appelle maintenant **Wagon 9** (Quai 9 était déjà le nom d'un site de jeu). Logo, accueil, aide, mentions, e-mails, messages, billet en image, bilan et vidéo sont changés. Gardés exprès : les noms internes `q9-…`, l'identifiant `@quai9` des agendas (sinon les événements déjà ajoutés seraient en double), l'adresse Gmail et l'adresse Netlify.

---

## Backlog

### Avant de faire connaître le site
- [ ] Compléter `src/data/editeur.js` (nom et contact des mentions légales)
- [ ] Activer la facturation Google sur le projet Gemini : les conditions de l'API n'autorisent pas l'offre gratuite pour un site ouvert aux utilisateurs en Europe (https://ai.google.dev/gemini-api/terms, lu le 23/12/2026)
- [ ] Search Console et plan du site

### À tester sur le terrain
- [ ] Multi-destination : flow complet création → gestion → switch étapes
- [ ] Valise/Sac refondus : catégories, suggestions, par jour
- [ ] Budget ↔ Activité : lien bidirectionnel, ajout auto
- [ ] Drag & drop sur mobile (touch)
- [ ] QR codes : scan et parcours complet d'invitation

### Améliorations futures
- [ ] Poids estimé du sac à dos
- [ ] Airbnb : champ lien hébergement avec preview
