import { useEffect, useState } from 'react'
import { OPTIONS } from '../options'

// Aide détaillée, rangée par thème
const SECTIONS = [
  { title: 'Débuter', items: [
    { q: "C'est quoi Wagon 9 ?", a: "Une application pour organiser tes séjours entre amis : vous votez pour la destination, l'IA vous aide à remplir le planning, et le budget, les valises et la météo sont au même endroit. Sur place, l'écran du jour affiche la suite du programme." },
    { q: "Comment créer un séjour ?", a: "Clique sur 'Nouveau séjour', en haut de la page. Remplis le nom, la destination et les dates, ou donne à l'IA le lien d'un séjour déjà organisé. Tu peux aussi ajouter plusieurs étapes." },
    { q: "On hésite entre plusieurs séjours, comment choisir ?", a: "Clique sur 'Nouveau séjour', puis donne les liens des pages. Avec plusieurs liens, choisis 'Comparer et voter entre amis'. Invite tes amis, chacun vote, puis l'organisateur clique sur 'Choisir'." },
    { q: "C'est quoi le multi-destination ?", a: "Un séjour peut avoir plusieurs étapes (ex: Val d'Isère → Grenoble → Annecy). Chaque étape a son propre planning, hébergement et météo. Clique sur 'Ajouter une étape' en haut du planning." },
    { q: "Comment modifier ou supprimer un séjour ?", a: "Clique sur 'Gérer', à côté de tes séjours en haut de la page. L'organisateur peut modifier, clore ou supprimer. Si tu changes les dates et que des activités tombent en dehors, Wagon 9 te prévient avant. Un invité peut quitter le séjour, sans rien supprimer pour les autres." },
    { q: "Je peux refaire le même séjour l'an prochain ?", a: "Oui. Clique sur 'Gérer', en haut, puis sur 'Dupliquer'. Le programme et les listes sont copiés à la nouvelle date, sans les dépenses ni les réservations." },
    { q: "Ça marche sans réseau ?", a: "Oui, si tu as déjà ouvert Wagon 9 sur cet appareil. Tu vois la dernière version reçue, et tes changements partent quand le réseau revient. L'IA et la météo ont besoin d'internet." },
    { q: "J'ai supprimé quelque chose par erreur ?", a: "Un message apparaît pendant quelques secondes : clique sur 'Annuler' et tout revient à sa place." },
    { q: "Comment changer le paysage dessiné ?", a: "Il suit ta destination. Pour en choisir un autre, clique sur 'Modifier', puis choisis dans 'Décor'. La nuit, la pluie et la neige apparaissent toutes seules." },
    { q: "Comment supprimer mon compte ?", a: "Clique sur 'Mon compte' en haut à droite, puis 'Mes informations', tout en bas. Ton compte et les séjours où tu es seul sont effacés pour toujours. Les séjours partagés continuent pour tes amis : si tu étais l'organisateur, l'un d'eux prend ta place." },
    OPTIONS.legal && { q: "Que garde Wagon 9 sur moi ?", a: "Tout est expliqué dans 'Mon compte', 'Mes informations', 'Tes données'." },
  ]},
  { title: 'Amis', items: [
    { q: "Comment inviter quelqu'un ?", a: "Sur la page Séjour, clique sur 'Inviter un ami'. Entre son e-mail : l'invitation apparaît dans son compte Wagon 9. Tu peux aussi créer un lien ou un QR code : il marche 30 jours, sauf si tu choisis une autre durée. Pour la prévenir, des messages tout prêts t'attendent dans 'Partager'." },
    OPTIONS.discord && { q: "Je peux envoyer dans notre salon Discord ?", a: "Oui. Dans 'Partager', choisis Discord, puis 'Envoyer directement dans un salon'. Colle l'adresse du webhook une fois, elle est gardée pour ce séjour." },
    { q: "Mon ami ne vient que quelques jours ?", a: "Choisis ses jours au moment de l'inviter, ou plus tard dans 'Voyageurs du séjour'. Si le séjour a plusieurs étapes, un bouton choisit tous les jours d'une étape d'un coup. Il ne paie que sa part des dépenses des jours où il est là." },
    { q: "Où se retrouve-t-on ?", a: "Sur ton billet, clique sur 'Ajouter un rendez-vous' : une heure et un lieu pour chaque jour d'arrivée. Ceux qui rejoignent en route voient le leur sur leur billet et dans leur invitation." },
    { q: "Que peuvent faire mes invités ?", a: "Remplir le planning, le budget et les listes avec toi. Toi seul peux inviter, retirer un voyageur qui a un compte, clore ou supprimer le séjour." },
    OPTIONS.sondage && { q: "Comment décider à plusieurs ?", a: "Sur la page Séjour, clique sur 'Poser une question au groupe'. Écris jusqu'à six réponses, chacun touche la sienne." },
    OPTIONS.message && { q: "Comment prévenir tout le groupe ?", a: "Sur la page Séjour, l'organisateur clique sur 'Épingler un message'. Il reste en haut pour tout le monde, et tu vois combien de personnes l'ont lu." },
    OPTIONS.confier && { q: "Je peux laisser quelqu'un d'autre organiser ?", a: "Oui. Dans 'Voyageurs du séjour', ouvre son prénom, puis clique sur 'Lui confier le séjour'. Tu restes à bord comme invité." },
    OPTIONS.droits && { q: "Je peux empêcher les autres de changer le programme ?", a: "Oui, si tu organises le séjour. Dans 'Voyageurs du séjour', règle 'Le programme' sur 'Moi seul peux le changer'. Les autres gardent leurs bagages, leurs billets, le budget, les votes et les messages." },
    { q: "Et si j'ai reçu un code ?", a: "Sur la page d'accueil, clique sur « J'ai un code », puis crée ton compte ou connecte-toi." },
    OPTIONS.exemple && { q: "Comment montrer le site à un ami sans compte ?", a: "Envoie-lui l'adresse du site suivie de /?exemple. Il visite un séjour exemple, avant, pendant et après le départ. Rien n'est enregistré." },
    { q: "Pourquoi je ne vois pas mon invitation ?", a: "Vérifie que ton ami a utilisé le même e-mail que celui de ton compte, et que tu as confirmé cet e-mail en cliquant sur le lien reçu à l'inscription." },
    { q: "Comment gérer les voyageurs ?", a: "Clique sur 'Mon compte' en haut à droite, puis sur 'Voyageurs du séjour'. Tu peux ajouter quelqu'un, choisir ses jours ou le retirer." },
    OPTIONS.prenoms && { q: "Comment changer un prénom ?", a: "Le tien se change dans 'Mon compte', 'Mes informations'. Pour un voyageur sans compte, ouvre son prénom dans 'Voyageurs du séjour'." },
    { q: "Je peux ajouter quelqu'un qui n'a pas de compte ?", a: "Oui, dans 'Voyageurs du séjour', clique sur 'Ajouter' et écris son prénom. Il compte dans les partages. S'il crée un compte et rejoint le séjour, la page Séjour lui demande si c'est lui, et il retrouve sa part, ses jours et sa valise." },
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
    { q: "Comment réorganiser les activités ?", a: "Dans une journée, elles se rangent toutes seules par heure. Pour l'ordre ou le jour, maintiens une activité et fais-la glisser, ou ouvre-la et clique sur 'Déplacer'. Si tu choisis une date en dehors du séjour, les dates du séjour s'allongent." },
    { q: "Comment supprimer une journée ?", a: "Le premier ou le dernier jour se supprime, et le séjour raccourcit. Une journée du milieu peut seulement être vidée." },
    { q: "Que se passe-t-il pendant le séjour ?", a: "La page Séjour affiche la journée comme un panneau de gare : le prochain rendez-vous, la météo et ce qu'il reste à mettre dans le sac. Donne une heure à tes activités pour voir le temps qu'il reste." },
    { q: "C'est quoi 'Pas fait' ?", a: "Si tu décides de ne pas faire une activité, clique 'Pas fait'. Elle sera barrée et exclue des statistiques (km, durée, coût) mais pas supprimée du planning." },
    OPTIONS.question && { q: "Je peux poser une question sur mon séjour ?", a: "Oui, sur la page Séjour, dans 'Demande à ton séjour' : 'À quelle heure est mon trajet ?', 'Je dois combien ?'. L'IA répond avec ce qui est noté, et rien d'autre. Chaque question compte dans tes 30 demandes à l'IA par jour." },
    { q: "D'où viennent les infos de l'IA ?", a: "L'IA (Gemini) utilise ses connaissances générales. La source est indiquée sous chaque suggestion. Pour les randonnées, vérifie toujours les infos sur les sites officiels (office de tourisme, topos IGN)." },
    { q: "D'où viennent la météo et les alertes ?", a: "Des prévisions d'Open-Meteo. Le site les compare à ton programme et te prévient jusqu'à cinq jours avant : orage, vent, neige, pluie, forte chaleur ou grand froid. C'est indicatif : en France, les alertes officielles sont sur Météo France Vigilance." },
    OPTIONS.surPlace && { q: "À l'étranger, quelle heure est affichée ?", a: "L'heure du lieu, puis celle de chez toi avec le décalage. L'heure UTC est indiquée à côté." },
    OPTIONS.moments && { q: "La page change pendant le séjour ?", a: "Oui. La veille, elle montre l'heure du départ, ton billet et ce qui manque dans ta valise. Sur place, le panneau du jour. Le dernier jour, la valise du retour. Ensuite, les comptes à régler et les photos." },
    { q: "La météo change avec les étapes ?", a: "Oui. Chaque étape a sa météo, et la page suit l'étape où tu es." },
  ]},
  { title: 'Billets', items: [
    { q: "Comment ajouter mes billets de train ou une réservation ?", a: "Sur la page Séjour ou Planning, clique sur 'Ajouter un billet, une info'. Donne un PDF, une capture d'écran ou le texte de l'e-mail : l'IA range chaque chose au bon jour, et tu relis avant d'enregistrer. Tu peux recommencer autant de fois que tu veux. Garde bien tes billets, Wagon 9 ne conserve pas les fichiers." },
    { q: "Wagon 9 peut afficher le QR code de mon billet ?", a: "Oui. Donne le PDF ou une photo nette du billet : le QR code est lu sur ton appareil, puis redessiné. Clique sur 'Montrer mon billet' pour l'avoir en grand, même sans réseau. Garde quand même ton billet d'origine, au cas où." },
    { q: "Où ranger mes billets et mes références ?", a: "Dans 'Infos', section 'Billets et réservations'. Choisis 'Pour moi' ou 'Pour le groupe'. Touche une référence pour la copier. Le jour même, le billet s'affiche aussi sur la page Séjour. Wagon 9 garde les numéros, les adresses et le QR code, pas les fichiers." },
    { q: "Qui voit mes billets et mes dépenses ?", a: "Ce qui est 'Pour moi' est rangé à part : les autres voyageurs ne peuvent pas le voir. Si tu notes un trajet dans le planning, le groupe peut voir l'heure à laquelle tu arrives, jamais ta référence ni ton QR code. La personne qui gère le site peut y accéder, pour dépanner." },
  ]},
  { title: 'Budget', items: [
    { q: "Comment fonctionne le budget ?", a: "Chacun a le sien. La page montre ce que le séjour te coûte à toi : tes dépenses, plus ta part de celles du groupe. Fixe ton budget, et elle te dit ce qu'il te reste." },
    { q: "On ne paie pas tous le même prix ?", a: "Dans une dépense 'Pour le groupe', choisis 'Un montant par personne' et écris ce que chacun doit. Sinon, la somme est partagée entre les personnes choisies, selon les jours où elles sont là." },
    { q: "Comment fonctionnent les remboursements ?", a: "Wagon 9 calcule qui doit combien à qui, au centime près, avec le moins de virements possible. Quand c'est payé, clique sur 'C'est réglé'." },
    OPTIONS.relance && { q: "Un ami oublie de me rembourser ?", a: "Dans 'Budget', à côté de ce qu'il te doit, clique sur 'Lui rappeler'. Un message poli est prêt, tu choisis où l'envoyer." },
    { q: "L'IA note aussi les prix ?", a: "Oui, ceux qui sont écrits sur tes billets, factures et confirmations. Avant d'enregistrer, vérifie chaque montant et choisis 'Pour moi' ou 'Pour le groupe'. Tu peux redonner un document : une dépense déjà notée est décochée. Les bons d'achat ne sont pas comptés, et si un prix n'est pas écrit, tu peux l'ajouter à la main." },
    { q: "Je peux ajouter un prix aux activités ?", a: "Oui. Écris le prix par personne dans 'Prix (€)'. Si tu coches 'Ajouter au budget', Wagon 9 le multiplie par le nombre de personnes présentes ce jour-là. Si tu changes le prix, la dépense suit." },
    { q: "Je peux lier une dépense à une activité ?", a: "Oui. Quand tu ajoutes ou modifies une dépense, choisis la journée puis l'activité." },
    { q: "Comment modifier ou supprimer une dépense ?", a: "Dans 'Budget', chaque dépense a ses boutons 'Modifier' et 'Supprimer'." },
  ]},
  { title: 'Bagages', items: [
    { q: "Comment ne rien oublier avant de partir ?", a: "Sur la page Séjour, la liste 'À faire avant de partir' dit qui fait quoi, et pour quand. Choisis 'Chacun doit le faire' pour un papier que tout le monde doit envoyer. L'IA remplit le début de la liste quand tu lui donnes une page ou un e-mail." },
    OPTIONS.meteoValise && { q: "La valise tient compte de la météo ?", a: "Oui. À partir de dix jours avant ton départ, la page Bagages compare la météo prévue à ta valise et te dit ce qu'il manque : bonnet, veste de pluie, crème solaire… Ajoute tout en un clic, ou réponds 'Pas besoin'." },
    OPTIONS.conseils && { q: "L'IA peut m'aider à faire mes bagages ?", a: "Oui. Dans 'Bagages', clique sur 'Demander des idées'. L'IA regarde le programme, le lieu, la saison et ce que tu as déjà noté, puis propose quoi mettre dans la valise et le sac à dos. Ajoute ce qui te plaît : c'est rangé dans 'À mettre', et tu coches quand c'est dedans." },
    { q: "Une affaire est notée deux fois, que faire ?", a: "Le site n'ajoute qu'une fois la même affaire, même écrite autrement ('Couteau' et '1 couteau'). S'il en reste, un encadré jaune apparaît au-dessus de la liste : 'N'en garder qu'un', 'Tout réunir', ou 'Garder les deux' si ce sont deux choses différentes." },
    { q: "Quelle différence entre valise et sac ?", a: "La valise = ce que tu emportes pour tout le séjour. Le sac à dos = ce que tu prends chaque jour en rando/sortie. Coche une affaire : elle saute dans le bagage dessiné. Décoche-la : elle en ressort. Quand tout y est, la valise se ferme." },
    { q: "Chaque voyageur a sa propre liste ?", a: "Oui ! En haut de la page Bagages, tu verras les prénoms des voyageurs. Clique sur un prénom pour voir et modifier sa liste." },
    { q: "Qui apporte la crème solaire ?", a: "Dans 'Bagages', la liste 'Qui apporte quoi' sert aux affaires communes. Une personne clique sur 'Je prends', et tout le monde le voit." },
    OPTIONS.courses && { q: "On peut faire une liste de courses ?", a: "Oui, sur la page Bagages. Tout le monde partage la même liste et coche ce qui est dans le chariot. Choisis 'Pour moi' pour un achat que toi seul verras." },
  ]},
  { title: 'Au retour', items: [
    { q: "Que se passe-t-il quand le séjour est fini ?", a: "La page Séjour passe en mode 'Souvenirs' avec un résumé du voyage. Tu peux ajouter des photos par journée et ranger le séjour dans tes archives. L'organisateur peut aussi le clore." },
    OPTIONS.carnet && { q: "Où retrouver mes anciens voyages ?", a: "Dans 'Mon compte', 'Mes voyages'. Tous les séjours terminés y sont, même archivés." },
    { q: "À quoi servent les trous sur le billet ?", a: "Un trou par journée terminée. Le jour même, appuie sur le rond du jour pour le poinçonner toi-même. À la fin, partage ton billet en souvenir." },
    OPTIONS.bilan && { q: "Je peux partager un souvenir du séjour ?", a: "Oui. Quand le séjour est fini, clique sur 'Créer mon souvenir' : une image au format story ou carré, avec ta photo, tes chiffres et tes meilleurs moments. Les prix n'y sont jamais, et les prénoms des autres seulement si tu coches la case." },
    { q: "Je peux ajouter des photos souvenirs ?", a: "Oui ! Sur la page Séjour, une fois rentré, clique sur 'Voir les photos'. Tu peux ajouter des photos pour chaque journée (5 par jour, 10 Mo maximum chacune)." },
    { q: "Clore ou archiver, quelle différence ?", a: "Clore, c'est pour tout le monde : seul l'organisateur peut le faire. Le programme ne bouge plus, mais les comptes et les photos restent ouverts, et il peut le rouvrir. Archiver, c'est juste chez toi : le séjour quitte ta liste, tes amis ne voient aucun changement, et tu le retrouves dans 'Gérer'." },
  ]},
].map(x => ({ ...x, items: x.items.filter(Boolean) }))

// L'essentiel, en quelques phrases
const ESSENTIEL = [
  ['Crée le séjour', "Une destination et des dates, ou le lien d'un séjour déjà organisé."],
  ['Invite tes amis', 'Par e-mail, lien ou QR code, pour tout le séjour ou quelques jours.'],
  ['Remplissez le planning', "À la main, avec les idées de l'IA, ou en lui donnant vos billets."],
  ['Notez les dépenses', 'Wagon 9 calcule qui doit combien.'],
  ['Préparez les bagages', "Une valise chacun, et une liste pour ce qui sert à tous."],
  ['Laisse-toi guider', "Sur place, la page Séjour affiche la suite de la journée."],
]

const simple = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
// Les petits mots ne comptent pas dans la recherche
const VIDES = new Set(['comment', 'est', 'que', 'quoi', 'les', 'des', 'une', 'mon', 'mes', 'pour', 'dans', 'faire', 'avec', 'puis'])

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

export default function FAQ() {
  const n = useColonnes()
  const [cherche, setCherche] = useState('')
  // Tout est visible d'un coup d'œil sur grand écran ; un thème à la fois sur téléphone, sinon la page est trop longue
  const [theme, setTheme] = useState(() => (n > 1 ? -1 : 0))
  const mots = simple(cherche).split(/[^a-z0-9]+/).filter(m => m.length > 2 && !VIDES.has(m))
  const sections = SECTIONS.map(x => ({ ...x, items: x.items.filter(({ q, a }) => mots.every(m => simple(q + ' ' + a).includes(m.replace(/s$/, '')))) })).filter(x => x.items.length)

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
          <input className="q9-cherche" type="search" aria-label="Chercher dans l'aide" value={cherche} onChange={e => setCherche(e.target.value)} placeholder="Billet, budget, inviter…" />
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
