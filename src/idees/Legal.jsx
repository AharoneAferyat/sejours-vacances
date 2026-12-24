import { EDITEUR } from '../data/editeur'

const vide = <mark>à compléter</mark>
const TEXTES = [
  ['Qui fait ce site ?', <p key="a">Wagon 9 est un site personnel et gratuit, édité par {EDITEUR.nom || vide}. Pour toute question : {EDITEUR.contact ? <a href={`mailto:${EDITEUR.contact}`}>{EDITEUR.contact}</a> : vide}. Il est hébergé par Netlify, Inc. (San Francisco, États-Unis). Les séjours sont enregistrés chez Google (Firebase).</p>],
  ['Ce que Wagon 9 garde', <ul key="b"><li>Ton compte : prénom, e-mail, photo Google si tu en as une, dates d'inscription et de connexion.</li><li>Tes séjours : dates, lieux, programme, listes, photos souvenirs et dépenses.</li><li>Tes billets : ce que tu notes, et le QR code redessiné. Le fichier du billet n'est pas gardé.</li></ul>],
  ['Qui peut le voir', <p key="c">Les voyageurs d'un séjour voient ce qui est pour le groupe. Ce qui est « Pour moi » reste invisible pour eux. La personne qui gère le site peut accéder aux données pour dépanner. Rien n'est vendu, et il n'y a pas de publicité.</p>],
  ["Ce qui part vers d'autres services", <ul key="d"><li>L'IA de Google (Gemini) lit la page, le texte ou le document que tu lui donnes, tes recherches d'activités, ton programme et tes listes de bagages quand tu demandes des idées, et les notes du séjour quand tu lui poses une question dessus (jamais les références ni les codes des billets, et le site masque les codes et mots de passe qu'il repère). Google indique ne pas s'en servir pour améliorer ses produits pour les personnes en Europe. Évite quand même de lui donner un document sensible.</li><li>Le nom du lieu part vers OpenStreetMap pour le trouver sur la carte, et sa position vers Open-Meteo pour la météo.</li><li>Les photos de paysage viennent d'Unsplash, et les polices de caractères de Google.</li></ul>],
  ['Sur ton appareil', <p key="e">Wagon 9 garde sur ton appareil ta connexion, une copie de tes séjours pour les lire sans réseau, et quelques réglages. Aucun cookie publicitaire ni mesure d'audience.</p>],
  ['Tes droits', <p key="f">Tu peux tout changer dans le site, et supprimer ton compte dans « Mon compte », « Mes informations ». Tes données sont gardées tant que ton compte existe. Pour en recevoir une copie, ou pour toute demande, écris à l'adresse ci-dessus. Tu peux aussi saisir la CNIL, sur cnil.fr.</p>],
]

export default function Legal() {
  return <div className="q9-legal">{TEXTES.map(([t, c]) => <section key={t}><h2>{t}</h2>{c}</section>)}<p><small>Dernière mise à jour : {EDITEUR.maj}.</small></p></div>
}
