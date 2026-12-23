import { useState } from 'react'
import Film from './Film'

// Aide détaillée, rangée par thème
const SECTIONS = [
  { title: 'Général', items: [
    { q: "C'est quoi Quai 9 ?", a: "Une application pour organiser tes séjours entre amis : vous votez pour la destination, l'IA vous aide à remplir le planning, et le budget, les valises et la météo sont au même endroit. Sur place, l'écran du jour affiche la suite du programme." },
    { q: "Comment créer un séjour ?", a: "Clique sur 'Nouveau séjour', en haut de la page. Remplis le nom, la destination et les dates, ou donne à l'IA le lien d'un séjour déjà organisé. Tu peux aussi ajouter plusieurs étapes." },
    { q: "On hésite entre plusieurs séjours, comment choisir ?", a: "Clique sur 'Nouveau séjour', puis donne les liens des pages. Avec plusieurs liens, choisis 'Comparer et voter entre amis'. Invite tes amis, chacun vote, puis l'organisateur clique sur 'Choisir'." },
    { q: "Comment changer le paysage dessiné ?", a: "Il suit ta destination. Pour en choisir un autre, clique sur 'Modifier', puis choisis dans 'Décor'. La nuit, la pluie et la neige apparaissent toutes seules." },
    { q: "À quoi servent les trous sur le billet ?", a: "Un trou par journée terminée. Le jour même, appuie sur le rond du jour pour le poinçonner toi-même. À la fin, partage ton billet en souvenir." },
    { q: "Qui apporte la crème solaire ?", a: "Dans 'Bagages', la liste 'Qui apporte quoi' sert aux affaires communes. Une personne clique sur 'Je prends', et tout le monde le voit." },
    { q: "C'est quoi le multi-destination ?", a: "Un séjour peut avoir plusieurs étapes (ex: Val d'Isère → Grenoble → Annecy). Chaque étape a son propre planning, hébergement et météo. Clique sur 'Ajouter une étape' en haut du planning." },
    { q: "Comment modifier ou supprimer un séjour ?", a: "Clique sur 'Gérer', à côté de tes séjours en haut de la page. Chaque séjour a ses boutons 'Modifier' et 'Supprimer'." },
  ]},
  { title: 'Invitations & Voyageurs', items: [
    { q: "Comment inviter quelqu'un ?", a: "Sur la page Séjour, clique sur 'Inviter un ami'. Entre son e-mail : l'invitation apparaît dans son compte Quai 9. Tu peux aussi créer un lien ou un QR code. Pour la prévenir, des messages tout prêts t'attendent dans 'Partager'." },
    { q: "Où se retrouve-t-on ?", a: "Sur ton billet, clique sur 'Ajouter un rendez-vous' : une heure et un lieu pour chaque jour d'arrivée. Ceux qui rejoignent en route voient le leur sur leur billet et dans leur invitation." },
    { q: "Mon ami ne vient que quelques jours ?", a: "Choisis ses jours au moment de l'inviter, ou plus tard dans 'Voyageurs du séjour'. Si le séjour a plusieurs étapes, un bouton choisit tous les jours d'une étape d'un coup. Il ne paie que sa part des dépenses des jours où il est là." },
    { q: "Et si j'ai reçu un code ?", a: "Sur la page d'accueil, clique sur « J'ai un code », puis crée ton compte ou connecte-toi." },
    { q: "Comment ne rien oublier avant de partir ?", a: "Sur la page Séjour, la liste 'À faire avant de partir' dit qui fait quoi, et pour quand. Choisis 'Chacun doit le faire' pour un papier que tout le monde doit envoyer. L'IA remplit le début de la liste quand tu lui donnes une page ou un e-mail." },
    { q: "Où ranger mes billets et mes références ?", a: "Dans 'Infos', section 'Billets et réservations'. Choisis 'Pour moi' ou 'Pour le groupe'. Touche une référence pour la copier. Le jour même, le billet s'affiche aussi sur la page Séjour. Quai 9 garde les numéros, les adresses et le QR code, pas les fichiers." },
    { q: "Quai 9 peut afficher le QR code de mon billet ?", a: "Oui. Donne le PDF ou une photo nette du billet : le QR code est lu sur ton appareil, puis redessiné. Clique sur 'Montrer mon billet' pour l'avoir en grand, même sans réseau. Garde quand même ton billet d'origine, au cas où." },
    { q: "Qui voit mes billets et mes dépenses ?", a: "Ce qui est 'Pour moi' est rangé à part : les autres voyageurs ne peuvent pas le voir. Si tu notes un trajet dans le planning, le groupe peut voir l'heure à laquelle tu arrives, jamais ta référence ni ton QR code. La personne qui gère le site peut y accéder, pour dépanner." },
    { q: "L'IA note aussi les prix ?", a: "Oui, ceux qui sont écrits sur tes billets, factures et confirmations. Avant d'enregistrer, vérifie chaque montant et choisis 'Pour moi' ou 'Pour le groupe'. Tu peux redonner un document : une dépense déjà notée est décochée. Les bons d'achat ne sont pas comptés, et si un prix n'est pas écrit, tu peux l'ajouter à la main." },
    { q: "Ça marche sans réseau ?", a: "Oui, si tu as déjà ouvert Quai 9 sur cet appareil. Tu vois la dernière version reçue, et tes changements partent quand le réseau revient. L'IA et la météo ont besoin d'internet." },
    { q: "J'ai supprimé quelque chose par erreur ?", a: "Un message apparaît pendant quelques secondes : clique sur 'Annuler' et tout revient à sa place." },
    { q: "Je peux refaire le même séjour l'an prochain ?", a: "Oui. Clique sur 'Gérer', en haut, puis sur 'Dupliquer'. Le programme et les listes sont copiés à la nouvelle date, sans les dépenses ni les réservations." },
    { q: "Que peuvent faire mes invités ?", a: "Remplir le planning, le budget et les listes avec toi. Toi seul peux inviter, retirer quelqu'un ou supprimer le séjour." },
    { q: "Pourquoi je ne vois pas mon invitation ?", a: "Vérifie que ton ami a utilisé le même e-mail que celui de ton compte, et que tu as confirmé cet e-mail en cliquant sur le lien reçu à l'inscription." },
    { q: "Comment supprimer mon compte ?", a: "Clique sur 'Mon compte' en haut à droite, puis 'Mes informations', tout en bas. Ton compte et les séjours où tu es seul sont effacés pour toujours. Les séjours partagés continuent pour tes amis : si tu étais l'organisateur, l'un d'eux prend ta place." },
    { q: "Comment gérer les voyageurs ?", a: "Clique sur 'Mon compte' en haut à droite, puis sur 'Voyageurs du séjour'. Tu pourras ajouter ou retirer des participants. Si ton séjour a plusieurs étapes, tu peux choisir qui participe à quelle étape." },
    { q: "Un voyageur peut participer à une seule étape ?", a: "Oui ! En multi-destination, chaque voyageur peut être assigné à certaines étapes seulement dans la gestion des voyageurs." },
  ]},
  { title: 'Planning & Activités', items: [
    { q: "Comment ajouter une activité ?", a: "Dans le planning, clique sur 'Ajouter une activité' sous le jour voulu. Remplis le titre, l'heure, la durée, la distance, le prix, etc." },
    { q: "Mon séjour est déjà organisé (UCPA, agence, club) ?", a: "Clique sur 'Nouveau séjour', puis sur 'Séjour déjà organisé ?' et colle le lien de la page ou ajoute son PDF. L'IA prépare le programme, la valise et les infos pratiques, et tu relis avant de créer. Si la page ne s'ouvre pas, colle son texte." },
    { q: "J'arrive avant le séjour organisé, ou je reste après ?", a: "Donne ta date d'arrivée à toi. L'IA te propose les départs les plus proches, tu touches le bon, et tes jours d'avant restent libres. Si la page n'affiche pas ses dates, vérifie-les sur le site de l'organisateur. À la relecture, coche 'J'arrive avant le programme' ou 'Je reste après le programme'. Si tu dors dans une autre ville, écris-la : elle devient une étape à part. Séjour déjà créé ? Clique sur 'Ajouter une étape' dans le planning, même pour une date d'avant." },
    { q: "Comment corriger ce que l'IA a préparé ?", a: "Pendant la relecture, touche le crayon à côté d'un moment : tu changes le titre, l'heure ou le jour. 'Séparer en deux' coupe une activité en deux séances. Une fois le séjour créé, ouvre l'activité dans le planning : les mêmes boutons y sont." },
    { q: "Comment ajouter mes billets de train ou une réservation ?", a: "Sur la page Séjour ou Planning, clique sur 'Ajouter un billet, une info'. Donne un PDF, une capture d'écran ou le texte de l'e-mail : l'IA range chaque chose au bon jour, et tu relis avant d'enregistrer. Tu peux recommencer autant de fois que tu veux. Garde bien tes billets, Quai 9 ne conserve pas les fichiers." },
    { q: "L'IA peut proposer des activités ?", a: "Oui ! Clique sur 'Demander à l'IA' en haut du planning ou sous un jour. L'intelligence artificielle te proposera des idées d'activités en fonction de ta destination. Elle ne te reproposera pas celles que tu as déjà ajoutées." },
    { q: "D'où viennent les infos de l'IA ?", a: "L'IA (Gemini) utilise ses connaissances générales. La source est indiquée sous chaque suggestion. Pour les randonnées, vérifie toujours les infos sur les sites officiels (office de tourisme, topos IGN)." },
    { q: "Mon trajet n'est pas celui des autres ?", a: "Dans l'activité, choisis ton prénom dans 'Pour qui ?'. Dans le planning, 'Mon programme' montre seulement ce qui te concerne, et 'Tout le monde' montre qui arrive quand." },
    { q: "Comment réorganiser les activités ?", a: "Tu peux maintenir une activité et la faire glisser pour changer l'ordre dans la journée. Tu peux aussi la déplacer vers un autre jour avec le bouton 'Déplacer'." },
    { q: "Que se passe-t-il pendant le séjour ?", a: "La page Séjour affiche la journée comme un panneau de gare : le prochain rendez-vous, la météo et ce qu'il reste à mettre dans le sac. Donne une heure à tes activités pour voir le temps qu'il reste." },
    { q: "C'est quoi 'Pas fait' ?", a: "Si tu décides de ne pas faire une activité, clique 'Pas fait'. Elle sera barrée et exclue des statistiques (km, durée, coût) mais pas supprimée du planning." },
    { q: "Je peux ajouter un prix aux activités ?", a: "Oui ! Le champ 'Prix (€)' est dans le formulaire. Tu peux aussi cocher 'Ajouter au budget' pour créer automatiquement une dépense (commune ou perso)." },
  ]},
  { title: 'Budget & Dépenses', items: [
    { q: "Comment fonctionne le budget ?", a: "Chacun a le sien. La page montre ce que le séjour te coûte à toi : tes dépenses, plus ta part de celles du groupe. Fixe ton budget, et elle te dit ce qu'il te reste." },
    { q: "On ne paie pas tous le même prix ?", a: "Dans une dépense 'Pour le groupe', choisis 'Un montant par personne' et écris ce que chacun doit. Sinon, la somme est partagée entre les personnes choisies, selon les jours où elles sont là." },
    { q: "Comment fonctionnent les remboursements ?", a: "Façon Splitwise : le système calcule automatiquement qui doit combien à qui, en fonction des dépenses communes. Tu peux marquer un remboursement comme réglé." },
    { q: "Je peux lier une dépense à une activité ?", a: "Oui ! Quand tu ajoutes ou modifies une dépense, tu peux choisir la journée puis l'activité concernée. Un petit indicateur vert s'affichera sur la dépense pour que tu saches à quelle activité elle est liée." },
    { q: "Comment modifier ou supprimer une dépense ?", a: "Dans 'Budget', chaque dépense a ses boutons 'Modifier' et 'Supprimer'." },
  ]},
  { title: 'Valise & Sac à dos', items: [
    { q: "Quelle différence entre valise et sac ?", a: "La valise = ce que tu emportes pour tout le séjour. Le sac à dos = ce que tu prends chaque jour en rando/sortie. Les deux sont des listes à cocher partagées par voyageur." },
    { q: "Chaque voyageur a sa propre liste ?", a: "Oui ! En haut de la page Bagages, tu verras les prénoms des voyageurs. Clique sur un prénom pour voir et modifier sa liste." },
  ]},
  { title: 'Météo', items: [
    { q: "D'où vient la météo ?", a: "Les données proviennent d'Open-Meteo (API gratuite). C'est indicatif — pour les alertes officielles, consulte Météo France Vigilance." },
    { q: "La météo change avec les étapes ?", a: "Oui ! En multi-destination, la météo s'adapte à l'étape active (coordonnées GPS différentes)." },
  ]},
  { title: 'Après le séjour', items: [
    { q: "Que se passe-t-il quand le séjour est fini ?", a: "La page Séjour passe en mode 'Souvenirs' avec un récap des stats. Tu peux ajouter des photos par journée, clore le séjour, ou l'archiver." },
    { q: "Clore vs Archiver ?", a: "Clore signifie que le séjour est officiellement terminé — il n'est plus modifiable. Archiver signifie qu'il disparaît de ta liste principale pour ne pas l'encombrer, mais tu peux toujours le retrouver en cliquant sur 'Gérer', à côté de tes séjours en haut de la page. Les séjours sont archivés automatiquement au bout de 6 mois." },
    { q: "Je peux ajouter des photos souvenirs ?", a: "Oui ! Sur la page Séjour, une fois rentré, clique sur 'Voir les photos'. Tu peux ajouter des photos pour chaque journée (max 2 Mo par photo)." },
  ]},
]

// L'essentiel, en quelques phrases
const ESSENTIEL = [
  ['Crée le séjour', "Une destination et des dates, ou le lien d'un séjour déjà organisé."],
  ['Invite tes amis', 'Par e-mail, lien ou QR code, pour tout le séjour ou quelques jours.'],
  ['Remplissez le planning', "À la main, avec les idées de l'IA, ou en lui donnant vos billets."],
  ['Notez les dépenses', 'Quai 9 calcule qui doit combien.'],
  ['Préparez les bagages', "Une valise chacun, et une liste pour ce qui sert à tous."],
  ['Laisse-toi guider', "Sur place, la page Séjour affiche la suite de la journée."],
]

const simple = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
// Les petits mots ne comptent pas dans la recherche
const VIDES = new Set(['comment', 'est', 'que', 'quoi', 'les', 'des', 'une', 'mon', 'mes', 'pour', 'dans', 'faire', 'avec', 'puis'])

export default function FAQ() {
  const [cherche, setCherche] = useState('')
  const mots = simple(cherche).split(/[^a-z0-9]+/).filter(m => m.length > 2 && !VIDES.has(m))
  const sections = SECTIONS.map(x => ({ ...x, items: x.items.filter(({ q, a }) => mots.every(m => simple(q + ' ' + a).includes(m.replace(/s$/, '')))) })).filter(x => x.items.length)

  return (
    <>
      <section className="q9-nuit"><div className="q9-in q9-duo">
        <div><h2>Le tour en une minute</h2><p>Tout le site en vidéo, avec sa musique d'ascenseur.</p></div>
        <Film />
      </div></section>
      <section><div className="q9-in q9-duo q9-haut">
        <div><h2>L'essentiel</h2><p>Six arrêts, et tu sais tout.</p></div>
        <ol className="q9-arrets q9-numeros">{ESSENTIEL.map(([t, d], i) => <li key={t}><time>{i + 1}</time><div><b>{t}</b><small>{d}</small></div></li>)}</ol>
      </div></section>
      <section className="q9-bleu"><div className="q9-in q9-duo q9-haut">
        <div>
          <h2>Une question ?</h2>
          <input className="q9-cherche" type="search" aria-label="Chercher dans l'aide" value={cherche} onChange={e => setCherche(e.target.value)} placeholder="Billet, budget, inviter…" />
        </div>
        <div className="q9-questions">
          {sections.map(x => (
            <div key={x.title}>
              <h3>{x.title}</h3>
              {x.items.map(({ q, a }) => <details key={q + (mots.length > 0)} open={mots.length > 0 && sections.length === 1 && x.items.length === 1}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          ))}
          {!sections.length && <p>Rien sur « {cherche} ». Essaie avec un seul mot.</p>}
        </div>
      </div></section>
    </>
  )
}
