// Les affaires dessinées, dans une case de 80 sur 80 : le bas de l'objet est à 0, son milieu aussi.
const N = '#1d1838', R = '#d13f1f', RC = '#ea6a45', RF = '#a82f14', B = '#2f7fc4', BF = '#1c5f98', BC = '#bfe0f3', J = '#ffc552', JF = '#e09f22', W = '#fff', V = '#3d8a68', VF = '#2a6a4f'

const DESSINS = {
  gourde: <><path d="M-16 -56H16V-8Q16 0 8 0H-8Q-16 0 -16 -8Z" fill={B} /><path d="M4 -56H16V-8Q16 0 8 0H4Z" fill={BF} /><rect x="-11" y="-72" width="22" height="17" rx="4" fill={J} /><path d="M-16 -36H16" stroke={BC} strokeWidth="5" /></>,
  bonnet: <><circle cy="-66" r="11" fill={B} /><path d="M-32 -16C-32 -72 32 -72 32 -16Z" fill={R} /><path d="M-14 -52L0 -38L14 -52" fill="none" stroke={J} strokeWidth="5" /><rect x="-36" y="-20" width="72" height="20" rx="8" fill={RF} /></>,
  chapeau: <><path d="M-22 -18C-22 -58 22 -58 22 -18Z" fill={J} /><path d="M-23 -26H23V-14H-23Z" fill={N} /><ellipse cy="-9" rx="40" ry="9" fill={JF} /></>,
  gants: <><path d="M-34 0V-34C-34 -62 -8 -62 -8 -36L-4 -44C2 -50 8 -42 4 -34L-6 -16V0Z" fill={B} /><rect x="-37" y="-13" width="34" height="13" rx="4" fill={W} /><path d="M6 0V-30C6 -58 34 -58 34 -30V0Z" fill={BF} /><rect x="3" y="-13" width="34" height="13" rx="4" fill={BC} /></>,
  veste: <><path d="M-22 -72H22L38 -44L28 -34L24 -40V0H-24V-40L-28 -34L-38 -44Z" fill={V} /><path d="M0 -68V0" stroke={VF} strokeWidth="5" /><path d="M-13 -72L0 -56L13 -72" fill="none" stroke={W} strokeWidth="5" /><path d="M-18 -20H-8M8 -20H18" stroke={VF} strokeWidth="5" /></>,
  pull: <><path d="M-20 -70H20L38 -44L28 -34L24 -40V0H-24V-40L-28 -34L-38 -44Z" fill={RC} /><path d="M-24 -30H24M-24 -18H24" stroke={W} strokeWidth="5" /><path d="M-11 -70Q0 -58 11 -70" fill="none" stroke={RF} strokeWidth="5" /></>,
  tshirt: <><path d="M-18 -66H18L38 -48L28 -36L22 -42V0H-22V-42L-28 -36L-38 -48Z" fill={W} stroke={N} strokeWidth="3" /><path d="M-11 -65Q0 -52 11 -65" fill="none" stroke={N} strokeWidth="3" /><circle cy="-26" r="10" fill={J} /></>,
  pantalon: <><path d="M-24 -74H24L30 0H6L0 -46L-6 0H-30Z" fill={BF} /><path d="M-24 -74H24V-64H-24Z" fill={N} /></>,
  chaussures: <><path d="M-36 0V-46H-12L-6 -26L24 -18Q36 -14 36 0Z" fill={RF} /><path d="M-38 -7H38V0H-38Z" fill={N} /><path d="M-14 -38L-4 -40M-10 -28L2 -30" stroke={J} strokeWidth="5" /></>,
  chaussettes: <><path d="M-26 -66H-4V-28L14 -12Q18 0 6 0H-8Q-26 -8 -26 -24Z" fill={J} /><path d="M-26 -66H-4V-54H-26ZM-26 -44H-4V-36H-26Z" fill={R} /></>,
  trousse: <><path d="M-16 -46V-58H16V-46" fill="none" stroke={N} strokeWidth="6" /><rect x="-36" y="-48" width="72" height="48" rx="10" fill={BC} /><path d="M-36 -34H36" stroke={N} strokeWidth="4" /><path d="M0 -26V-8M-9 -17H9" stroke={R} strokeWidth="6" /></>,
  creme: <><path d="M-18 -62H18L14 -14H-14Z" fill={J} /><rect x="-12" y="-14" width="24" height="14" rx="3" fill={N} /><circle cy="-40" r="9" fill={R} /></>,
  maillot: <><path d="M-34 -50H34L28 -6L4 -4L0 -22L-4 -4L-28 -6Z" fill={R} /><path d="M-34 -50H34V-38H-34Z" fill={W} /><circle cx="-16" cy="-24" r="4" fill={J} /><circle cx="17" cy="-26" r="4" fill={J} /></>,
  serviette: <><path d="M-34 -40H34V0H-34Z" fill={BC} /><path d="M-34 -40H34V-22H-34Z" fill={W} /><path d="M-34 -31H34M-34 -10H34" stroke={B} strokeWidth="5" /></>,
  livre: <><path d="M-24 -66H24V0H-24Z" fill={VF} /><path d="M-24 -66H-14V0H-24Z" fill={N} /><path d="M-4 -48H16M-4 -36H10" stroke={W} strokeWidth="5" /></>,
  appareil: <><path d="M-14 -52H14L18 -42H-18Z" fill={N} /><rect x="-36" y="-44" width="72" height="44" rx="8" fill={N} /><circle cy="-21" r="16" fill={BC} /><circle cy="-21" r="8" fill={BF} /><circle cx="25" cy="-34" r="4" fill={J} /></>,
  chargeur: <><rect x="-18" y="-44" width="36" height="32" rx="7" fill={W} stroke={N} strokeWidth="3" /><path d="M-8 -44V-58M8 -44V-58" stroke={N} strokeWidth="6" /><path d="M0 -12C0 6 30 4 30 -14V-26" fill="none" stroke={N} strokeWidth="4" /><path d="M3 -38L-6 -27H6L-3 -17" fill="none" stroke={R} strokeWidth="4" /></>,
  papiers: <><path d="M-24 -64H24V0H-24Z" fill={RF} /><circle cy="-36" r="13" fill="none" stroke={J} strokeWidth="4" /><path d="M-13 -36H13M-12 -12H12" stroke={J} strokeWidth="4" /></>,
  lunettes: <><path d="M-36 -34H36" stroke={N} strokeWidth="6" /><path d="M-34 -34H-4V-22Q-4 -8 -19 -8T-34 -22ZM4 -34H34V-22Q34 -8 19 -8T4 -22Z" fill={N} /><path d="M-28 -28L-20 -16M12 -28L20 -16" stroke={BC} strokeWidth="4" /></>,
  lampe: <><path d="M-36 -40Q0 -56 36 -40V-26Q0 -40 -36 -26Z" fill={B} /><rect x="-17" y="-48" width="34" height="30" rx="8" fill={N} /><circle cy="-33" r="10" fill={J} /></>,
  carte: <><path d="M-34 -58L-12 -50L12 -58L34 -50V-4L12 -12L-12 -4L-34 -12Z" fill={W} stroke={N} strokeWidth="3" /><path d="M-12 -50V-4M12 -58V-12" stroke={N} strokeWidth="2" /><path d="M-26 -22Q-10 -40 4 -26T26 -36" fill="none" stroke={R} strokeWidth="4" strokeDasharray="6 5" /></>,
  parapluie: <><path d="M-38 -34C-34 -84 34 -84 38 -34Q28 -44 19 -34Q10 -44 0 -34Q-10 -44 -19 -34Q-28 -44 -38 -34Z" fill={R} /><path d="M0 -36V-8Q0 0 9 0T17 -8" fill="none" stroke={N} strokeWidth="5" /></>,
  duvet: <><rect x="-40" y="-40" width="80" height="40" rx="20" fill={V} /><circle cx="-20" cy="-20" r="13" fill={W} /><circle cx="-20" cy="-20" r="6" fill={V} /><path d="M8 -40V0M26 -40V0" stroke={N} strokeWidth="6" /></>,
  batons: <><path d="M-12 0L-8 -78M12 0L8 -78" stroke={N} strokeWidth="5" /><path d="M-9 -78L-10 -58M9 -78L10 -58" stroke={R} strokeWidth="9" strokeLinecap="round" /><path d="M-18 -10H-6M6 -10H18" stroke={J} strokeWidth="5" /></>,
  encas: <><path d="M0 -46C-16 -58 -34 -46 -32 -26C-30 -8 -16 4 0 -3C16 4 30 -8 32 -26C34 -46 16 -58 0 -46Z" fill={R} /><path d="M0 -44Q0 -60 10 -66" fill="none" stroke={N} strokeWidth="5" /><path d="M4 -56Q18 -70 28 -58Q16 -48 4 -56Z" fill={V} /></>,
  secours: <><rect x="-34" y="-50" width="68" height="50" rx="9" fill={R} /><path d="M-12 -50V-60H12V-50" fill="none" stroke={RF} strokeWidth="6" /><circle cy="-25" r="17" fill={W} /><path d="M0 -36V-14M-11 -25H11" stroke={R} strokeWidth="7" /></>,
  billet: <><path d="M-38 -44H38V-30A8 8 0 0 0 38 -14V0H-38V-14A8 8 0 0 0 -38 -30Z" fill={W} stroke={N} strokeWidth="3" /><path d="M-38 -44H38V-34H-38Z" fill={R} /><path d="M-24 -20H8M-24 -10H0" stroke={N} strokeWidth="4" /></>,
  couteau: <><path d="M-6 -78Q14 -62 8 -34H-6Z" fill="#d9dde6" /><rect x="-9" y="-36" width="18" height="36" rx="7" fill={R} /><path d="M0 -26V-10" stroke={W} strokeWidth="4" /></>,
  jeu: <><path d="M-30 -54L4 -62L14 -10L-20 -2Z" fill={W} stroke={N} strokeWidth="3" /><path d="M-4 -58H32V0H-4Z" fill={W} stroke={N} strokeWidth="3" /><path d="M14 -20C2 -28 4 -40 14 -34C24 -40 26 -28 14 -20Z" fill={R} /></>,
}
// Le premier mot reconnu gagne : du plus précis au plus vague
const MOTS = [
  ['secours', /secours|pharmacie|pansement|medicament|doliprane|first.?aid|medic|pharmac|plaster|paracetamol|painkiller/], ['gourde', /gourde|bouteille|thermos|camelbak|poche a eau|bottle|flask/], ['lampe', /frontale|lampe|torch|head.?lamp|flashlight|lantern/], ['batons', /baton|\bpoles?\b|walking stick/],
  ['duvet', /duvet|sac de couchage|couchage|matelas|tapis de sol|plaid|sleeping bag|mattress|blanket/], ['bonnet', /bonnet|cagoule|beanie|woolly hat|warm hat|balaclava/], ['chapeau', /chapeau|casquette|\bbob\b|\bcap\b|\bhat\b/], ['gants', /\bgant|moufle|glove|mitten/], ['lunettes', /lunette|masque de ski|^masque|glasses|goggles/],
  ['chaussettes', /chaussette|collant|\bsocks?\b|tights/], ['chaussures', /chaussure|basket|botte|sandale|tong|chausson|crampon|shoe|\bboots?\b|trainers|sneaker|sandal|flip.?flop|slippers/], ['maillot', /maillot|bikini|swim|trunks/], ['parapluie', /parapluie|umbrella/], ['veste', /veste|manteau|coupe.?vent|k.?way|doudoune|anorak|imper|blouson|parka|jacket|\bcoat|raincoat|waterproof|wind(proof|breaker)/],
  ['pull', /pull|polaire|sweat|gilet|sous.?couche|jumper|sweater|hoodie|fleece|base.?layer|cardigan/], ['pantalon', /pantalon|jean|short|legging|jogging|pyjama|trouser|(?<!under)pants/], ['tshirt', /t.?shirt|chemise|debardeur|sous.?vetement|culotte|calecon|slip|tenue|robe|jupe|shirt|underwear|underpants|\bbra\b|dress|skirt|\btops?\b|clothes/], ['serviette', /serviette|drap|towel/],
  ['creme', /creme|solaire|stick|baume|gel|shampo|sun.?(cream|screen)|lotion|lip balm/], ['trousse', /trousse|toilette|brosse|dentifrice|savon|rasoir|wash.?bag|toiletr|tooth|\bsoap|razor|deodorant/], ['chargeur', /charge|batterie|cable|prise|adaptateur|telephone|ecouteur|batter|\bplug|adapt|phone|earbuds|power ?bank/], ['appareil', /photo|camera|gopro|jumelle|binocular/],
  ['papiers', /passeport|identite|papier|permis|carte vitale|carte bancaire|\bcb\b|passport|\bid\b|identity|driving licence|documents|bank card|insurance/], ['billet', /billet|reservation|forfait|ticket|argent|monnaie|booking|\bpass\b|money|\bcash/], ['jeu', /jeu|cartes a jouer|\buno\b|\bgames?\b|playing cards/], ['carte', /carte|plan|gps|trace|guide|boussole|\bmaps?\b|compass/], ['livre', /livre|roman|carnet|magazine|liseuse|\bbooks?\b|notebook|novel|kindle/],
  ['couteau', /couteau|opinel|couvert|knife|cutlery/], ['encas', /en.?cas|gouter|snack|pique|sandwich|fruit|barre|biscuit|nourriture|repas|lunch|picnic|\bfood|biscuit|apple|cereal/],
]
const simple = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/['’]/g, ' ')
export const objetDe = texte => MOTS.find(([, r]) => r.test(simple(texte)))?.[0] || ''
export const chiffre = texte => [...simple(texte)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7)

// Une affaire inconnue : une pochette, une boîte ou un baluchon, toujours le même pour le même nom
const TEINTES = [[B, BF], [RC, RF], [V, VF], [BC, B]]
function Paquet({ n }) {
  const [a, b] = TEINTES[n % 4]
  return [
    <><rect x="-32" y="-42" width="64" height="42" rx="8" fill={a} /><path d="M-32 -30H32" stroke={N} strokeWidth="4" /><rect x="16" y="-35" width="7" height="15" rx="3" fill={W} /></>,
    <><path d="M-30 -46H30V0H-30Z" fill={a} /><path d="M-34 -56H34V-40H-34Z" fill={b} /><path d="M0 -56V0" stroke={W} strokeWidth="6" /></>,
    <><path d="M-9 -48C-46 -40 -40 0 -14 0H14C40 0 46 -40 9 -48L18 -64H-18Z" fill={a} /><path d="M-13 -48H13" stroke={N} strokeWidth="6" strokeLinecap="round" /></>,
  ][n % 3]
}
export const Objet = ({ texte }) => { const o = objetDe(texte); return o ? DESSINS[o] : <Paquet n={chiffre(texte)} /> }
