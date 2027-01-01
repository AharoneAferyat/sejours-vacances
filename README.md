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
- Site : https://wagon9.netlify.app
- Code : https://github.dev/AharoneAferyat/sejours-vacances

## Firebase
- Project ID : `sejours-vacances`
- Auth : Google et « Adresse e-mail/Mot de passe » activés
- L'identifiant du projet garde l'ancien nom : ne pas le changer, les données y sont rattachées
- Domaines autorisés (Authentication → Paramètres → Domaines autorisés) : `wagon9.netlify.app` (les anciennes adresses `sejours-vacances.netlify.app` et `quai9.netlify.app` peuvent être retirées)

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

## Protections du site (`netlify.toml`)
- `Content-Security-Policy` : liste des adresses que le site a le droit d'appeler. Tout nouveau service appelé depuis le navigateur doit y être ajouté, sinon il est bloqué
- Contrôle des clés par Netlify à chaque mise en ligne. La clé Firebase du navigateur est publique par nature : elle est déclarée comme telle

## Où sont rangées les données
- `users/{uid}` : réglages personnels, liste fermée dans `reglages()` de `firestore.rules` : tout nouveau réglage doit y être ajouté (dont `ville` et `alertes` depuis la v9.2), lisibles par la personne seulement (contient encore l'ancienne copie des séjours d'avant la v3)
- `trips/{id}` : un document par séjour (`ownerUid`, `memberUids`, `invitedEmails`), lisible par ses membres et les personnes invitées
  - `mots[activité]` : messages sous une activité ; `sacs[jour][voyageur]` : ajouts au sac du jour. Hors du programme pour rester ouverts quand il est verrouillé (les anciens messages, dans `activité.notes`, sont toujours lus)
- `trips/{id}/prives/{uid}` (v7) : ce qui est « Pour moi » (`depenses`, `resas`, `infos`, `budget`), lisible par cette personne seulement (et l'admin)
- `trips/{id}/photos/{id}` : photos souvenirs, à part car un document est limité à 1 Mo
- `invites/{code}` : liens et QR codes d'invitation
- `guestAccess`, `inviteCodes`, `allowedUsers` : anciennes collections, plus utilisées et fermées
- Reprise des anciens séjours : automatique à la première connexion de chacun (`migrateOldTrips` dans `src/firebase.js`)
- Modifications simultanées : fusionnées (`src/utils/base.js`)

## Droits
- Si l'organisateur supprime son compte, le séjour partagé reste et le premier arrivé devient organisateur
- Organisateur : tout, y compris inviter, retirer un compte, clore, rouvrir et supprimer le séjour
- Invité : modifie planning, budget et listes, retire un voyageur sans compte ; peut quitter le séjour
- Séjour clos : plus rien ne change, sauf les comptes et les photos. Tout passe par `modifie` et `modifieComptes` dans `App.jsx`
- Idée `droits` : `trip.droits === 'lecture'` réserve le programme à l'organisateur, contrôlé par le site et, depuis la v9.7.3, par `firestore.rules`. La liste des champs du programme est à deux endroits, à garder identiques : `programme()` dans `firestore.rules` et `PROGRAMME` dans `src/utils/sejour.js`

## Limites
- IA : compte obligatoire, 30 demandes par personne et par jour (`DAILY_LIMIT` dans `netlify/lib/base.mjs`), comptées dans Netlify Blobs
- Photos : 40 demandes par minute et par adresse IP

## Où est le code
- `src/App.jsx` : relie le séjour ouvert aux écrans. `src/utils/actions.js` : tout ce qui change un séjour
- `src/ecrans/` : un fichier par écran (`Sejour`, `Planning`, `Budget`, `Bagages`, `Infos`, `Accueil`, `Aide`…). Dans chacun, un bandeau `// ─── Nom ───` marque le début de chaque partie
- Partagés par les écrans : `Elements.jsx` (champs, icônes, fenêtres), `Dessins.jsx` (paysage, visages), `Bagage.jsx` (valise et objets dessinés), `MesBagages.jsx` (le quai, transvaser), `Monnaies.jsx` (choix et taux), `EnTete.jsx` (barre, billet, train)
- `src/utils/` : les calculs, sans affichage. `base.js` (dates, textes, prix, mémoire du navigateur), `sejour.js` (présence, comptes, partie privée), `ia.js`, `importSejour.js`, `images.js`, `appareil.js` (alertes, hors connexion, passages entre écrans)
- `src/hooks/useSejours.js` : lecture, enregistrement et fusion des séjours. `src/firebase.js` : tout ce qui parle à Firebase
- `src/styles/` : `base`, `appli`, `idees`, `ecrans`, chargés dans cet ordre, plus `bagage` et `cartes` avec leur écran
- `netlify/functions/` : une porte par fonction. `netlify/lib/` : `base` (compte, limites), `ia`, `courrier`, `alertes`, `groupe`
- **Nouvel écran** : `const X = plusTard(() => import('./ecrans/Fichier').then(m => m.X))` dans `App.jsx`. Ne pas importer un fichier d'écran depuis `Accueil`, `EnTete` ou `Elements` : il serait chargé dès l'ouverture

## Architecture UI

### Intérieur (`src/styles/appli.css`, même construction que l'accueil)
- Barre du haut toujours visible (`Barre` dans `src/ecrans/EnTete.jsx`) : un onglet par séjour (prochains puis passés), « Nouveau séjour », « Gérer », « Mon compte »
- Haut de page `src/ecrans/EnTete.jsx` : paysage, titre de la page, billet avec photo
- Menu `src/ecrans/EnTete.jsx` : une ligne de train à 5 arrêts (Séjour, Planning, Budget, Bagages, Infos), en bas sur téléphone
- Le train roule jusqu'à l'arrêt ouvert ; on peut aussi l'attraper et le tirer (`useTrain`), le grand comme le petit
- Les pages glissent dans le sens du train ; animations coupées si l'appareil demande moins de mouvement
- Pages en sections de couleur pleine largeur, fenêtres dans `src/ecrans/Elements.jsx`, phrases et dates dans `utils/base.js`

### Thème dynamique
- Gradient qui change selon la **saison** ET l'**heure** (nuit/aube/matin/après-midi/soir)
- Photo de fond du header adaptée à la destination
- Cartes neutres/blanches pour la lisibilité

## Fonctionnalités

### Page d'accueil publique
- Visible par tout visiteur non connecté (`src/ecrans/Accueil.jsx`, styles dans `src/styles/base.css`)
- Ciel et collines selon l'heure et la saison, billet avec une autre destination et une autre photo à chaque visite
- Suit l'ordre d'un séjour : IA (idées, page ou billet à lire), vote, jour J, budget, bagages et objets du groupe, étapes jusqu'au billet poinçonné
- Le décor suit la destination du billet
- **À chaque nouveauté**, relire tout ce qui présente le site : cette page, `index.html` (texte pour Google et les partages), `src/ecrans/MesSejours.jsx`, l'aide `src/ecrans/Aide.jsx`, ce README
- Bouton « J'ai un code » : codes de séjour (SHR-…)

### Photos différentes à chaque visite
- `src/utils/images.js` garde jusqu'à 20 photos par destination dans le navigateur (renouvelées chaque semaine) et en choisit une autre à chaque ouverture
- Même photo dans le bandeau et sur le tableau de bord pendant la visite ; en multi-destination, chaque étape a la sienne
- Si Unsplash ne répond pas : dernière photo enregistrée du séjour, puis photo de secours

### Compte
- Inscription libre par e-mail ou Google, sans invitation (`src/ecrans/Accueil.jsx`)
- Mot de passe oublié, confirmation de l'e-mail, page « Mon compte », suppression du compte en autonomie
- Les invitations reçues n'apparaissent qu'après confirmation de l'e-mail

### Modèles de séjour
- Randonnée, ski, city trip, bord de mer : valise et sac préremplis (`src/utils/exemple.js`)

### Créer un séjour depuis une page
- On colle un lien (UCPA, agence, club…) et/ou un texte ; l'IA remplit programme, logement, valise, sac et infos, puis on relit avant de créer
- `src/ecrans/Import.jsx` et `utils/importSejour.js` côté site ; `netlify/functions/import.mjs` et `netlify/lib/ia.mjs` côté serveur (consignes données à l'IA et tri de sa réponse)
- Compléter un séjour existant : « Ajouter un billet, une info » (Séjour, Planning, Infos). PDF, captures, texte ou lien ; l'IA reçoit le programme actuel pour ne pas répéter, peut mettre à jour une activité, et le site range tout au bon jour (`ajouteAuSejour`)
- 6 fichiers et 4,2 Mo à la fois. Les fichiers ne sont pas conservés
- La page est ouverte par Google (outil `url_context`). S'il n'y arrive pas, `netlify/lib/ia.mjs` lit son texte (sites publics seulement, adresses internes refusées). Si rien n'a été lu, la réponse est refusée ; si d'autres documents sont joints, ils sont utilisés et la personne est prévenue
- Site installé sur Android : « Partager » une page vers Wagon 9 ouvre directement cet écran (`share_target` du manifeste)

### Modèles Gemini
- Liste dans `netlify/lib/ia.mjs`. Google en arrête régulièrement : https://ai.google.dev/gemini-api/docs/deprecations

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
- Rendez-vous par jour d'arrivée (`trip.rdv`, `src/ecrans/EnTete.jsx`, `utils/sejour.js`) : billet, invitation, jour J, messages et agenda
- Inviter pour une seule étape : boutons « … seulement » dans `src/ecrans/Voyageurs.jsx` ; le billet et le compte à rebours suivent les jours de chacun
- Planning, Infos, Météo, IA = scoped à l'étape active
- Rétrocompatible avec les séjours simple destination

### Invitation
- Par e-mail : l'invitation apparaît dans le compte de la personne et un e-mail part si l'adresse Gmail est branchée (variables Netlify)
- Par lien, code SHR-… ou QR code, avec expiration et nombre de places
- Depuis la page Séjour ou la fenêtre Voyageurs
- Pour tout le séjour ou certains jours seulement

### Partage
- Messages tout prêts et modifiables, adaptés à WhatsApp, Discord, SMS, e-mail ou autre (`ecrans/Partage.jsx`)
- Image du billet (`ecrans/Souvenirs.jsx`) et fichier d'agenda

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
- Dépenses communes partagées selon les jours de présence (`utils/sejour.js`), ou avec un montant par personne (`expense.parts: { vid: euros }`)
- Chacun voit son propre total (`monCout` dans `utils/sejour.js`) et fixe son propre budget
- Un remboursement marqué comme réglé efface la dette sans changer le total dépensé
- Lien activité ↔ dépense
- **Autres monnaies** (option 23, `utils/comptes.js`) : `amount` et `parts` restent toujours en euros, donc aucun calcul ne change. Une dépense payée ailleurs garde en plus `devise`, `montantDevise`, `partsDevise` et `taux` (ce que vaut 1 €). Taux du jour : Frankfurter (`api.frankfurter.dev`, gratuit, sans clé), copie sur l'appareil pour le hors connexion, modifiable à la main
- **Ticket en photo** (option 24, `utils/ia.js`, `netlify/lib/ia.mjs`) : fonction `import` avec `ticket: true`, modèles rapides d'abord. L'IA remplit le formulaire, rien n'est enregistré sans la personne, la photo est effacée après lecture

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
- `src/ecrans/Admin.jsx` : comptes et séjours, recherche, séjours créés et rejoints
- « Gérer » ouvre le séjour tel qu'il est, avec un bandeau pour quitter (`hooks/useSejours.js`). Lecture en direct, modifications fusionnées, rien de privé affiché
- « Nouveau séjour » et « Supprimer » agissent sur le séjour géré, jamais sur ceux de l'admin

### Voyageurs
- Ajout, jours de présence, invitation, retrait (`utils/sejour.js`)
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
- **Nouveau nom : Quai 9**, logo (`src/ecrans/Elements.jsx`) et icône
- **Page d'accueil publique** à la place de l'écran de connexion, avec l'IA mise en avant
- **Photo différente à chaque visite** (avant : figée à la première ouverture)
- **Corrigé** : un nouvel utilisateur sans accès donné par l'admin était déconnecté en revenant sur l'onglet
- **Corrigé** : les textes et liens des activités ne peuvent plus exécuter de code dans la page
- **Corrigé** : après un code saisi sur l'accueil, l'écran pour rejoindre le séjour ne s'affichait pas

### Session 7 — Décembre 2026 (v3)
- **Intérieur accordé à la page d'accueil** : billet, wagons pour les séjours, viaduc, mêmes couleurs et titres (`src/styles/base.css`)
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
- **Décor selon la destination** : montagne, falaises, mer, ville ou campagne, deviné d'après le lieu et le programme (`ecrans/Dessins.jsx`), modifiable dans « Modifier » (`trip.decor`). Étoiles la nuit, neige ou pluie quand il en tombe vraiment sur place.
- **Billet poinçonné** (`src/ecrans/EnTete.jsx`) : un trou par journée terminée ; celle du jour se poinçonne d'un appui (`day.validated`). « Voyage terminé » à la fin, aussi sur l'image à partager.
- **Jour J** (`src/ecrans/Sejour.jsx`) : pendant le séjour, l'écran s'ouvre sur un panneau de gare (prochain départ, météo, affaires à prendre).
- **Qui apporte quoi** (`src/ecrans/Bagages.jsx`) : `trip.partage: [{ id, text, vid }]`, page Bagages.
- **Comparer et voter** (`src/ecrans/Pistes.jsx`) : plusieurs liens collés, `trip.options` et `trip.votes` (par compte). L'organisateur choisit et donne la date, le séjour se remplit.
- Corrections : codes météo de la neige, météo du séjour précédent qui restait affichée, bulle du train trop étroite sur téléphone.
- **Accueil** : raconte un séjour du choix au souvenir, avec une section de questions courtes.
- **Aide** (`src/ecrans/Aide.jsx`) : vidéo tout en haut, lancée toute seule avec le son (`src/ecrans/EnTete.jsx`, dans `src/ecrans/EnTete.jsx`), « L'essentiel » en six arrêts, puis les questions, un thème à la fois, avec une recherche dans tous les thèmes.
- **Vidéo de présentation** (`src/ecrans/EnTete.jsx`, `public/wagon9.mp4` en largeur, `public/wagon9-telephone.mp4` en hauteur) : 57 secondes, sans voix, dessins du site et musique composée pour lui. Chargée seulement si on la lance. À refaire quand une grande fonction change.
- Règles Firebase inchangées depuis la v4.
- **v5.1** : IA passée à Gemini Helium (sorti le 18/12/2026, gratuit), avec trois modèles de secours.
- **v5.2** : quand l'IA échoue, le message dit pourquoi (`utils/ia.js`). Google refuse les clés « Standard » depuis septembre 2026 : en créer une neuve sur https://aistudio.google.com/api-keys, la mettre dans `GEMINI_API_KEY`, puis relancer un déploiement.
- **v5.3** : l'IA travaille en arrière-plan (plus d'erreur 504). `import` et `gemini` rangent la demande dans Netlify Blobs, `ia-background` la traite (15 minutes au plus), le site vient chercher le résultat avec `ia-suite` (`utils/ia.js`). Les fichiers sont effacés dès la fin du traitement, au plus tard à la première demande faite après une heure.

- **v5.4** : plus aucun élément au style du navigateur. `src/ecrans/Elements.jsx` dessine la date (`ChampDate`), l'heure (`ChampHeure`), les listes (`Choix`, s'écrit comme `<select>`), les cases (`Coche`) et les menus (`Menu`) ; styles dans `champs.css`. Pour poser une question ou afficher un message, utiliser `demander` et `avertir` (`utils/dire.js`), jamais `confirm` ni `alert`. Valise, sac et météo redessinés. Le rayon et les options d'une affaire ajoutée sont maintenant enregistrés.
- **v6** :
  - **À faire avant de partir** (`src/ecrans/Sejour.jsx`, `utils/sejour.js`) : `trip.taches: [{ id, texte, vid, pour, fait, faitPar }]`, `vid: 'chacun'` si tout le monde doit le faire. Page Séjour, jusqu'au départ. L'IA en remplit le début.
  - **Billets et réservations** (`src/ecrans/Infos.jsx`, `utils/sejour.js`) : `trip.resas`, page Infos et écran du jour J. Les fichiers ne sont pas gardés.
  - **Sans réseau** : `public/sw.js` garde le site, Firestore garde les séjours (`persistentLocalCache`), et ce qui n'a pas pu partir reste dans `localStorage` (`q9_attente`). Tout est effacé à la déconnexion.
  - **E-mails** : `rappels.mjs` (chaque jour vers 17 h, une semaine avant et la veille du premier jour de chacun) et `invitation.mjs`. L'adresse vient du compte Firebase, jamais du séjour. Chacun peut les couper dans « Mes informations ». Sans les variables, rien ne part et rien n'est affiché.
  - **Dupliquer** (`src/ecrans/MesSejours.jsx`, `ecrans/MesSejours.jsx`) dans « Gérer ».
  - **Annuler une suppression** : `annulable(message, action)` dans `utils/dire.js`. À utiliser pour toute suppression.
  - **Dépenses lues par l'IA** : `depenses` dans la réponse (création et ajout), relues ligne par ligne (`Depense` dans `src/ecrans/Import.jsx`), pour soi (`voyageurData[vid].depenses`) ou pour le groupe (`expenses`). Le total payé seulement, jamais le détail ni les bons d'achat. Les doublons sont repérés par le site (`depensesALire`), donc un document peut être redonné sans risque.
  - **Séjour affiché** (v6.1) : `aOuvrir` et `garde` dans `src/hooks/useSejours.js`. Le site n'ouvre jamais seul un séjour archivé ; s'il ne reste que des archives, on voit l'accueil (`EmptyState`) avec leur liste. Le décor n'est plus coupé sur les grands écrans.
  - **IA** : les modèles précis (20 demandes par jour chacun) servent à lire les pages et les billets, les légers (500 par jour) à chercher des activités.
- **v7** (règles Firebase à publier AVANT la mise en ligne) :
  - **C'est pour qui ?** : `utils/sejour.js`. À l'écran, la partie privée est réunie avec le séjour (`avecPrive`) ; à l'enregistrement, `updateTrip` la sépare (`separe`). Une réservation ou une info privée porte `prive: true` ; une activité pour une seule personne porte `pour: vid`. Les anciennes dépenses « Pour moi » sont déplacées toutes seules. Sans les nouvelles règles, le site marche comme avant et l'admin voit un bandeau.
  - **IA** : elle propose `pour` (moi ou groupe) sur chaque élément, la place, la ligne, l'avance conseillée et la date limite d'annulation gratuite.
  - **QR codes** : `utils/importSejour.js` lit le PDF ou la photo sur l'appareil (`zxing-wasm`, `pdfjs-dist`, chargés seulement à ce moment), `src/ecrans/Infos.jsx` les redessine. Les liens vers une appli sont écartés.
  - **Planning** : « Mon programme » ou « Tout le monde ».
  - **Correction** : une case décochée vite ou une suppression annulée tout de suite ne revient plus en arrière (`enVol` dans `src/hooks/useSejours.js`).
- **v7.1** : page Aide refaite, vidéo en haut de page lancée toute seule, un thème de questions à la fois. Plan B quand Google n'ouvre pas un lien (`netlify/lib/ia.mjs`).
- **v5.4, IA** : la relecture (`src/ecrans/Import.jsx`) permet de modifier, séparer, déplacer, ajouter ou supprimer un moment, et d'enlever une affaire ou une info. « Séparer » existe aussi dans le planning (`utils/actions.js`). Titres de séjour concis (« Ski - Val d'Isère »), une activité par séance.

- **v7.2** : vérification complète. Activités déplacées hors des dates, jour supprimé qui revenait, étapes et téléphones effacés, « Ajouter au budget » par personne présente, remboursements au centime, voyageur retiré sans casser les comptes, clore et archiver, invitations annulées, admin en direct.
- **v8** : 14 idées dans `src/idees/`, chacune avec son interrupteur dans `src/options.js` (`true` ou `false`). Champs ajoutés au séjour : `message`, `sondages`, `droits`, `courses`, `discord`, et `notes` sur les activités. 
- **v8.1** : choix d'Aharone. Discord (idée 11) est prêt mais éteint. Achats « Pour moi » : `courses` avec `prive: true`, rangés dans la partie privée. Programme à imprimer « Pour le groupe » ou « Pour moi ». Une personne ajoutée à la main puis inscrite retrouve sa place (`reunit` dans `utils/sejour.js`, `src/ecrans/Sejour.jsx`). Rappel : « Confier le séjour » demande de publier les règles Firebase de la v8. `src/ecrans/Legal.jsx` est à compléter avant l'ouverture au public.
- **v8.2** : une seule fois chaque affaire dans la valise et le sac. `ecrans/Bagage.jsx` : `pareil` (sûr, retiré tout seul à l'ajout et dans les suggestions), `proche` (probable, on demande). `src/ecrans/Bagages.jsx` propose de réunir ce qui est déjà en double ; « Garder les deux » est retenu dans `distinct` sur l'affaire. L'IA reçoit la liste de ce qui est déjà dans les bagages.
- **v8.3** : trois idées (options 15 à 17). `src/ecrans/Bagages.jsx` + `ecrans/Plan.jsx` : prévisions Open-Meteo sur 16 jours, conseils à partir de 10 jours avant, sans IA ; refus retenus dans `voyageurData[vid].meteoNon`. `src/ecrans/Sejour.jsx` + `utils/question.js` : le séjour est résumé pour l'IA par la fonction `gemini`, sans références, QR codes ni e-mails, et les codes repérés sont masqués (`sansSecrets`) ; rien n'est enregistré. `src/ecrans/Souvenirs.jsx` + `ecrans/Souvenirs.jsx` : image story (1080 x 1920) ou carrée, dessinée sur l'appareil, sans aucun prix.
- **v8.4** : options 18 et 19. `src/ecrans/Plan.jsx` : heure et date du lieu (fuseau donné par Open-Meteo), heure de chez soi et décalage à l'étranger, UTC, temps qu'il fait, sur un panneau à volets avec une horloge de quai (v8.5). `ecrans/Plan.jsx` : alertes sur les cinq prochains jours du séjour, croisées avec le programme (remplace `DangerAlert.jsx` et `utils/alerts.js`). `src/ecrans/Souvenirs.jsx` : la veille, le dernier jour (`voyageurData[vid].retour`) et les 14 jours après, selon les jours de chacun. Une fois sur place, la valise de l'aller n'est plus affichée sur la page Séjour.
- **v8.6** : options 20 et 21. `utils/appareil.js` + `styles/ecrans.css` : les écrans s'enchaînent comme des wagons, dans le sens du train (View Transitions ; sinon, l'ancien glissement), et les blocs arrivent en défilant (`animation-timeline: view()`). Rien ne bouge si l'appareil demande moins d'animations. `ecrans/MesSejours.jsx` + `utils/exemple.js` : séjour exemple à l'adresse `/?exemple`, avec les vrais écrans et un `store` en mémoire (ni compte, ni Firestore, ni IA). L'accueil le montre dans un petit téléphone, d'où `X-Frame-Options = SAMEORIGIN` dans `netlify.toml`.
- **v8.7** : `ecrans/Bagage.jsx` + `src/ecrans/Bagage.jsx` + `styles/bagage.css` : valise et sac à dos dessinés, une trentaine d'objets reconnus par leur nom (les autres deviennent une pochette), cinq entrées et quatre sorties différentes, passage d'un bagage à l'autre, et une petite copie en bas de l'écran quand le dessin est hors de vue. FAQ en colonnes. Accueil : « Quatre arrêts » juste après le début. `responsive.css` (chargé en dernier) : corrections téléphone, tablette et PC.
- **v8.8** : option 22 (`conseils`). `ecrans/Bagages.jsx` + `ecrans/Bagages.jsx` : l'IA propose quoi mettre dans la valise et le sac, d'après le programme, le lieu, la saison, la météo et ce qui est déjà noté. Même fonction Netlify que la recherche (`gemini`). Les idées sont gardées dans `voyageurData[vid].conseils` (`valise`, `sac`, `refus`), jamais ajoutées ni cochées toutes seules.
- **v8.9** : un nouveau lien d'invitation expire au bout de 30 jours par défaut (« Sans limite de temps » reste possible), et la liste des liens dit jusqu'à quand chacun marche. Les liens déjà créés ne changent pas.
- **v9.0** : le site s'appelle maintenant **Wagon 9** (Quai 9 était déjà le nom d'un site de jeu). Logo, accueil, aide, mentions, e-mails, messages, billet en image, bilan et vidéo sont changés. Gardés exprès : les noms internes `q9-…`, l'identifiant `@quai9` des agendas (sinon les événements déjà ajoutés seraient en double), l'adresse Gmail et l'adresse Netlify.
- **v9.1** : dépenses dans une autre monnaie, ticket en photo (options 23 et 24), prix en monnaie étrangère convertis dans les documents lus par l'IA. Invitations : petit mot dans l'e-mail (liens retirés), bouton « Renvoyer », 3 envois par jour et par ami, rappel de regarder dans les spams. Pseudo de l'éditeur dans les mentions légales. Revue complète : `src/ecrans/Planning.jsx` (une activité présentée partout pareil), `ecrans/Infos.jsx` (numéros du pays d'après le fuseau), dates et saison données à l'IA, budget par jour rangé par date, « Avancer / Reculer dans la journée » au doigt, écrans d'idées, de souvenirs et « Tous tes budgets » remis dans la DA.
- **v9.2** : options 25 à 27, aucune nouvelle variable Netlify, règles Firebase inchangées.
  - **Le plan du séjour** (`ecrans/Plan.jsx`, `ecrans/Plan.jsx`, `styles/cartes.css`) : une ligne par jour, un arrêt par activité, le logement en correspondance. Le premier jour, le trajet arrive au logement, puis la journée en repart. Un grand séjour est coupé en plusieurs plans. C'est un schéma : aucun lieu n'est nécessaire.
  - **Lieu d'une activité** (`lieu`, facultatif, rempli aussi par l'IA) : bouton « Y aller », et temps de marche depuis le logement (`ecrans/Plan.jsx`, Nominatim, une demande par seconde, réponses gardées sur l'appareil).
  - **Ton réseau** (`ecrans/Carnet.jsx`, `ecrans/Carnet.jsx`) dans « Mes voyages » : une gare par séjour terminé, une couleur par année, le prochain en pointillés. Contours des pays dans `data/pays.json` (Natural Earth, domaine public, allégés), chargés seulement sur cette page. Ville de départ facultative dans `users/{uid}.ville`.
  - **Alertes sur le téléphone** (`utils/appareil.js`, `ecrans/Compte.jsx`, `public/sw.js`) : une semaine avant, la veille (entre 17 h et 20 h à Paris), et dans les deux heures avant un rendez-vous, un billet de transport ou un trajet. `netlify/functions/alertes.mjs` donne la clé et envoie un essai, `alertes-passage.mjs` tourne toutes les 15 minutes. Les clés d'envoi se créent seules et restent dans Netlify Blobs (magasin `alertes`) : ne pas l'effacer, sinon chacun devra rallumer ses alertes. Appareils dans `users/{uid}.alertes`. Demande `FIREBASE_COMPTE`, déjà en place pour les e-mails. L'heure est celle de chez soi jusqu'au premier jour, puis celle du lieu.
  - **Installer Wagon 9** : bouton du navigateur quand il existe, sinon les étapes selon l'appareil.
- **v9.3** : petites touches, options 28 à 31. Aucune nouvelle variable Netlify, règles Firebase inchangées. Tout est dans `styles/idees.css`.
  - **Billet** : une pince poinçonne les journées finies, une fois la bande à l'écran (`src/ecrans/EnTete.jsx`). Il penche sous la souris ou le doigt (`utils/appareil.js`).
  - **Comptes réglés** : pluie de tickets (`utils/appareil.js`) quand la dernière dette disparaît grâce à un remboursement noté. « Il y avait des dettes » est retenu sur l'appareil (`q9_comptes_…`), donc la fête a lieu une seule fois.
  - **Chercher** (`ecrans/Recherche.jsx`, `ecrans/Recherche.jsx`) : sur l'appareil, sans IA. Chaque ligne trouvable porte `data-ligne="identifiant"` : une nouvelle liste doit l'avoir aussi, et être ajoutée dans `tout()`.
  - **Grands caractères** (`utils/appareil.js`) : `vite.config.js` multiplie chaque taille de texte des fichiers CSS par `--texte` ou `--titres`. Les tailles écrites en px dans le JSX n'en profitent pas : les mettre dans un fichier CSS.
  - **Photos souvenirs** : plusieurs d'un coup, envoyées une par une.
  - **Raccourcis de l'icône** : `shortcuts` du manifeste, adresses `/?vers=depense`, `billet` ou `chercher`.
- **v9.4** : la vie de groupe, options 32 à 38. Aucune nouvelle variable Netlify, règles Firebase inchangées. Tout est dans `styles/idees.css`.
  - **Budget prévu** (`ecrans/Budget.jsx`, `utils/comptes.js`) : une estimation par poste dans `trip.prevu`, par personne ou pour le groupe, comparée à ce qui est dépensé.
  - **Trouver une date** (`ecrans/Pistes.jsx`, `ecrans/Pistes.jsx`) : `trip.dispos` garde les jours cochés par voyageur. Un séjour peut être créé sans dates. Choisir une période pose les dates et efface `dispos`.
  - **Repas** (`ecrans/Organisation.jsx`, `ecrans/Organisation.jsx`) : `trip.repas`, un plat et une personne par midi ou soir. Les ingrédients vont dans les courses, sans doublon.
  - **Allergies et régimes** (`ecrans/Voyageurs.jsx`, `ecrans/Organisation.jsx`) : gardés dans `users/{uid}.regime`, copiés dans `voyageur.regime` seulement si la personne accepte de les montrer. Jamais envoyés à l'IA.
  - **Covoiturage** (`ecrans/Organisation.jsx`, `ecrans/Organisation.jsx`) : `trip.voitures`, une ligne par trajet, avec places et passagers.
  - **Corvées** (`ecrans/Organisation.jsx`, `ecrans/Organisation.jsx`) : `trip.corvees`. La roue choisit parmi les personnes qui en ont fait le moins.
  - **Rembourser** (`ecrans/Budget.jsx`, `netlify/functions/paiement.mjs`) : lien ou IBAN dans `users/{uid}.paiement`, jamais dans le séjour. Le serveur refait les comptes et ne les donne qu'à la personne qui doit de l'argent. Demande `FIREBASE_COMPTE`, déjà en place.
- **v9.5** : l'aide sur place, options 39 à 44. Aucune nouvelle variable Netlify, règles Firebase inchangées. Tout est dans `styles/idees.css`.
  - **Traduire** (`ecrans/Infos.jsx`, `utils/ia.js`, `netlify/lib/ia.mjs`) : passe par `import` avec `traduction: true`. L'IA dit ce que contient chaque plat, et la comparaison avec les allergies se fait sur l'appareil : elles ne partent jamais.
  - **Phrases** (`ecrans/Infos.jsx`, `data/phrases.js`) : dix phrases en treize langues, choisies d'après le fuseau horaire du lieu.
  - **Beau jour** (`ecrans/Planning.jsx`, `ecrans/Planning.jsx`) : échange deux journées de la même ville quand la météo s'y prête, à sept jours au plus. Repas, trajets, sorties payées et jours avec réservation ne bougent pas.
  - **Page famille** (`ecrans/Partage.jsx`, `ecrans/Famille.jsx`, `netlify/functions/famille.mjs`, `netlify/lib/groupe.mjs`) : adresse `/?famille=séjour.clé`, sans compte. `trip.famille` garde la clé. Le serveur choisit ce qu'il donne : ajouter un champ dans `pagePour` le rend public. Demande `FIREBASE_COMPTE`.
  - **Contrôleur** (`ecrans/Sejour.jsx`, `utils/question.js`) : `verifie` travaille sans IA, `promptControle` appelle l'IA. Le résultat reste sur l'appareil, car il se sert des billets « pour moi ».
  - **Dictée** (`ecrans/Dicter.jsx`, `ecrans/Dicter.jsx`) : reconnaissance vocale du navigateur quand elle existe, puis l'IA range la phrase. Rien n'est ajouté sans relecture.
  - **Vidéo** : annonce de gare, sifflet et départ du train au début, annonce à la fin (sons fabriqués, voir `mus.py`).
- **v9.6** : les dix idées visuelles, options 45 à 52. Aucune nouvelle variable Netlify, règles Firebase inchangées. Tout est dans `styles/ecrans.css`.
  - **Visages** (`ecrans/Dessins.jsx`, `ecrans/Dessins.jsx`) : gardés dans `users/{uid}.avatar` et recopiés dans `trip.voyageurs[].avatar`. Sans choix, un visage est tiré du prénom, avec une peau jaune neutre.
  - **Train des copains** (`ecrans/Sejour.jsx`) : 3, 4 ou 6 fenêtres par wagon selon l'écran, éteintes tant que l'invitation attend.
  - **Tableau des départs** (`ecrans/MesSejours.jsx`) : la page `sejours` remplace l'ancienne fenêtre « Mes séjours ».
  - **Billet qui grandit** (`entreBillet` dans `utils/appareil.js`), **paysage qui avance** (`enChemin` dans `ecrans/Dessins.jsx` : ville à plus de 30 jours, campagne, puis destination à 7 jours ; un décor choisi à la main gagne toujours).
  - **Écran de bord** (`ecrans/Plan.jsx`) : ne montre jamais les activités « pour moi ».
  - **Tampons** (`ecrans/Carnet.jsx`, `ecrans/Carnet.jsx`), **valise vue du dessus** (`ecrans/Bagages.jsx`), **ticket du séjour** (`ecrans/Souvenirs.jsx`, `ecrans/Souvenirs.jsx`), **pages vides** (`ecrans/Elements.jsx`).

---
- **v9.7** : le site en anglais, option 53. Aucune nouvelle variable Netlify, règles Firebase inchangées.
  - **Principe** (`langues.js`, à la racine) : le code reste écrit en français. À la construction, chaque fichier de `src` est lu une seconde fois et ses phrases sont remplacées par celles de `src/langues/en.json`. Le navigateur ne charge que sa langue (`src/demarre.js`).
  - **Changer un texte** : écrire la phrase française dans le code, puis sa traduction dans `en.json` avec la phrase française comme clé. Sans traduction, la phrase reste en français dans la version anglaise. Le format est expliqué en haut de `langues.js`.
  - **Choix de la langue** : adresse `?langue=en` ou `?langue=fr`, sinon le dernier choix sur cet appareil, sinon celle du navigateur (anglais seulement s'il ne connaît pas le français). Les moteurs de recherche voient le français.
  - **Serveur** (`netlify/lib/base.mjs`) : la langue est rangée dans `users/{uid}.langue` pour les rappels et les alertes. L'invitation part dans la langue de l'organisateur. Les demandes à l'IA restent en français, avec une consigne qui change la langue de la réponse.
  - **Vidéo** : `public/wagon9-en.mp4` et `public/wagon9-telephone-en.mp4`.

## Backlog

### Avant de faire connaître le site
- [ ] Compléter `src/ecrans/Legal.jsx` (nom et contact des mentions légales)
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
- **v9.7.1** : allègement, sans changement à l'écran. Aucune nouvelle variable Netlify, règles Firebase inchangées.
  - **Vidéos** réencodées (H.264, crf 29, même taille d'image) : presque deux fois plus légères.
  - **Écrans à part** (`utils/plusTard.jsx`) : aide, mentions légales, carnet, import, administration et page famille sont dans leurs propres fichiers, chargés juste après l'affichage puis gardés pour le hors connexion.
  - Code et styles qui ne servaient plus retirés.
- **v9.7.2** : code allégé, sans changement à l'écran. Aucune nouvelle variable Netlify, règles Firebase inchangées.
  - **Fichiers regroupés par écran** : voir « Où est le code ». Les noms cités dans l'historique ci-dessus renvoient aux nouveaux fichiers.
  - **Tous les écrans à part** : seuls l'accueil, l'en-tête et le séjour ouvert se chargent à l'ouverture, les autres arrivent juste après.
  - Code répété écrit une seule fois, 12 fichiers de styles réunis en 6, `App.jsx` allégé.
- **v9.7.3** : sécurité. **Republier `firestore.rules` après la mise en ligne.**
  - Programme verrouillé ou séjour clos : les règles Firebase refusent aussi les changements d'un invité.
  - Lien de paiement et IBAN : accord demandé séjour par séjour (`users/{uid}.paiement.sejours[id]`), vérifié par le serveur (`netlify/lib/groupe.mjs`).
  - Retirer un voyageur qui a un compte coupe tous les liens d'invitation du séjour.
  - Règles plus strictes : réglages, photos (vraies images seulement, moins de 1 Mo) et codes d'invitation.
  - Fonction IA d'arrière-plan : une clé par demande, connue du serveur seulement.
  - En-têtes de protection et contrôle des clés dans `netlify.toml`.
- **v9.7.4** : protection anti-robots, Firebase App Check avec reCAPTCHA Enterprise (`src/utils/robots.js`). Règles Firebase inchangées.
  - Appelée à la connexion et à l'ouverture d'une invitation, pas sur la page d'accueil publique.
  - Abandonne après 4 secondes si Google ne répond pas, pour ne jamais figer le site.
  - Une nouvelle adresse du site doit être ajoutée à la clé « Wagon 9 » (Google Cloud, Fraud Defense, Clés) avant de servir.
  - N'activer « Appliquer » pour Firestore dans Firebase, App Check, qu'une fois les demandes « validées » largement majoritaires.
- **v9.7.5** : adresse `wagon9.netlify.app` et e-mail de contact `wagon9.sejours@gmail.com` partout. `GMAIL_ADRESSE` et `GMAIL_MOT_DE_PASSE` (Netlify) doivent être ceux de cette adresse. Règles Firebase inchangées.
- **v9.9.0** : une facture pour plusieurs personnes. L'IA relève `noms`, `personnes` et `payeur` (`netlify/lib/ia.mjs`), `utils/pourQui.js` les relie aux voyageurs sur l'appareil, et la relecture (`Lesquelles` dans `ecrans/Import.jsx`) propose « Certaines personnes », la part de chacun et qui a payé. Même lecture pour la photo d'un ticket. Aucune nouvelle variable Netlify, règles Firebase inchangées.
- **v9.8.1** : l'intérieur du sac à dos (`DedansSac` dans `ecrans/Bagages.jsx`), avec poche du haut, compartiment et poche de devant. La gourde, les bâtons et le duvet restent dehors. « Vue de face » garde l'ancien dessin (`q9_sac` sur l'appareil).
- **v9.8.0** : bagages au choix et monnaies par étape. Aucune nouvelle variable Netlify, règles Firebase inchangées.
  - **Bagages** : `voyageurData[vid].bagages = [{ id, type: 'valise' | 'sac', nom }]` ; sans ce champ, une valise et un sac à dos, comme avant. Les affaires restent dans les listes `valise` et `sac`, avec `bag` (leur bagage, ou `sol` quand il a été enlevé). Calculs et phrases : `utils/bagages.js`. Le quai, les affaires par terre et « Transvaser » : `ecrans/MesBagages.jsx`. Sans valise, les conseils, les rappels et la page Séjour regardent le sac à dos.
  - **Monnaies** : `devise` sur l'étape (ou sur le séjour s'il n'a pas d'étape) ; vide = trouvée d'après le fuseau du lieu, sinon d'après son nom (`utils/monnaies.js`). Une activité payée ailleurs garde `price` en euros, plus `prixDevise`, `devise` et `taux`. Champs et taux communs : `ecrans/Monnaies.jsx`. Les comptes restent en euros.
  - Un nom sur chaque champ de saisie (demandé par Chrome).
- **v9.9.1** : finitions, sans changement de design. Aucune nouvelle variable Netlify, règles Firebase inchangées.
  - Lien partagé : une image d'aperçu (`public/apercu.jpg`, balises `og:image` dans `index.html`). Son adresse est écrite en entier : à changer si le site change d'adresse.
  - Photos : sans compte, `/api/unsplash` ne sert que les destinations de l'accueil (liste `ACCUEIL`, à tenir à jour avec `DESTINATIONS`). Unsplash est prévenu quand une photo part dans une image enregistrée ou partagée (`photoUtilisee`).
  - Avertissement quand un séjour dépasse 80 % de la place permise par Firebase (`remplissage` dans `src/firebase.js`).
  - Deux polices inutiles retirées, accueil mieux décrit aux lecteurs d'écran, `nodemailer` à jour.
- **v9.10.0** : horaires qui changent, remboursement en plusieurs fois, liste habituelle. **Republier `firestore.rules`** (nouveau réglage `habitudes`). Aucun fichier ni aucune variable Netlify en plus.
  - **Alerte quand le programme change** : à chaque passage (un quart d'heure), `netlify/lib/alertes.mjs` compare `horaires(séjour)` (`utils/sejour.js`) à la copie du passage précédent, rangée chez Netlify (`alertes`, clé `programmes`). `trip.auteurs[id] = { vid, le }`, posé par `signe` dans `actions.js`, évite de prévenir la personne qui a fait le changement. Rien pour les billets privés ; les activités ordinaires seulement la veille et le jour même (`pourLui`).
  - **Remboursement en plusieurs fois** : une dépense `settled` plus petite que la dette ; `calcBalances` donne le reste.
  - **Ma liste habituelle** : `users/{uid}.habitudes = [{ text, category, qty, liste }]`, 80 au plus. Bloc `Habitudes` dans `ecrans/Bagages.jsx`. `voyageurData[vid].habitudesNon` : pas pour ce séjour.
- **v9.13.4** : le logement compte dans les recherches. `situe` demande à l'IA la rue dans l'écriture du pays quand la carte ne la reconnaît pas (« Tsvi Graetz St 7 » devient « צבי גרץ 7 »), et c'est la carte qui place le point. Changer l'adresse relance la recherche toute seule. `RechercheIA` reçoit le logement et propose d'abord ce qui est proche. Le plan compte les pas depuis ce point. Aucun fichier, aucun champ, aucune règle à changer.
- **v9.13.3** : « Localiser pour la météo » ne s'arrête plus quand la rue est inconnue de la carte. `situe` (`hooks/useWeather.js`) essaie l'adresse avec la ville, puis des écritures plus simples, puis la ville seule, et le dit. Aucun fichier, aucun réglage à changer.
- **v9.13.2** : les quatre vidéos compressées, de 19 à 8 Mo en tout (1280 × 720 et 720 × 1280), pour que l'envoi sur GitHub passe en une fois.
- **v9.13.1** : vidéo de présentation refaite (57 secondes, français et anglais, PC et téléphone). Une nouvelle scène montre le vrai site sur téléphone, jours et corvées, et la scène du jour J montre l'alerte quand un horaire change. Corvées : la journée voisine ne dépasse plus au bord sur certains téléphones. Mêmes noms de fichiers, aucun réglage à changer.
- **v9.13.0** : le défilement de la v9.12.0 sur tout le site, pour qu'il soit harmonieux. Aucun fichier, aucune variable Netlify et aucun changement de règles Firebase.
  - `Volets` est posé une fois dans `App.jsx` (toutes les pages) et une fois dans `Accueil.jsx`. Il prend les blocs de la page qui ont un titre ; un bloc marqué `data-volets` (compte, voyages, mentions légales) donne ses morceaux. Une page d'un seul bloc n'a rien.
  - Sur téléphone et tablette, la barre de l'accueil et de la page des proches reste affichée, comme dans un séjour.
- **v9.12.0** : nouvelle version téléphone des pages Séjour et Planning (page d'essai validée). Elle remplace les blocs à ouvrir de la v9.11.0 (`Pli`, retiré). Aucun fichier, aucune variable Netlify et aucun changement de règles Firebase.
  - **Catégories qui s'ouvrent en défilant** : jusqu'à 820 px, `Volets` (`ecrans/Elements.jsx`) garde en haut la catégorie d'avant puis le titre de celle qu'on lit, et en bas la suivante, fermée (`data-ferme`) jusqu'aux deux tiers de l'écran. Les blocs directs de `main` qui ont un titre y entrent tout seuls ; `data-resume` donne le petit texte. Les informations sont les mêmes que sur ordinateur.
  - **Ligne de train** : les jours du Planning sont des gares (`.q9-rail`, `.q9-rame` dans `ecrans.css`).
  - **Barre du haut** : une seule ligne sur téléphone, toujours visible (logo, séjours, recherche, compte).
  - **Corvées jour par jour** : `Quai` (`ecrans/Organisation.jsx`), sur téléphone et ordinateur.
- **v9.11.0** : pages plus courtes sur téléphone et boîte à envies (maquettes validées). Aucun fichier, aucune variable Netlify et aucun changement de règles Firebase.
  - **Pages plus courtes** : jusqu'à 820 px, `Pli` (`ecrans/Elements.jsx`) réduit un bloc de Séjour ou de Planning à son titre, et une journée à ses horaires. Un bouton ou la recherche qui mène dans un bloc replié l'ouvre : `montreLigne` et `montreBloc` (`utils/appareil.js`) préviennent `useMontre`. Tout nouveau bloc replié doit donner ses `ids`.
  - **Boîte à envies** : `trip.envies = [{ id, titre, de, votes: { voyageur: true } }]`, hors du `programme` : un invité propose et vote même quand l'organisateur garde la main. Bloc `Envies` dans `ecrans/Organisation.jsx`, interrupteur `envies` dans `options.js`.
