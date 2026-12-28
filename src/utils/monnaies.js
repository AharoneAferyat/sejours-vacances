import { OPTIONS } from '../options'
import { lisTexte, simplifie } from './base'
import { etapesDe } from './actions'

// Chaque étape a sa monnaie : celle choisie par quelqu'un (`devise` de l'étape, ou du séjour s'il n'en a pas), sinon celle du pays.
// Les comptes, eux, restent toujours en euros.

// ─── Le pays ───────────────────────────────────────────────────────────

// Le fuseau horaire du lieu, gardé sur l'appareil avec la météo, dit dans quel pays on est
const FUSEAUX = {
  EUR: 'Europe/(Paris|Monaco|Brussels|Luxembourg|Madrid|Lisbon|Rome|Vatican|San_Marino|Berlin|Busingen|Vienna|Amsterdam|Dublin|Athens|Helsinki|Mariehamn|Tallinn|Riga|Vilnius|Ljubljana|Bratislava|Zagreb|Malta|Andorra|Podgorica|Sofia)|Asia/(Nicosia|Famagusta)|Atlantic/(Canary|Madeira|Azores)|Africa/Ceuta|Indian/(Reunion|Mayotte)|America/(Martinique|Guadeloupe|Cayenne|Miquelon|Marigot|St_Barthelemy)',
  GBP: 'Europe/(London|Jersey|Guernsey|Isle_of_Man)', CHF: 'Europe/(Zurich|Vaduz)', CZK: 'Europe/Prague', PLN: 'Europe/Warsaw', HUF: 'Europe/Budapest', RON: 'Europe/Bucharest', RSD: 'Europe/Belgrade', ALL: 'Europe/Tirane', TRY: 'Europe/Istanbul',
  SEK: 'Europe/Stockholm', NOK: 'Europe/Oslo|Arctic/Longyearbyen', DKK: 'Europe/Copenhagen|Atlantic/Faroe', ISK: 'Atlantic/Reykjavik',
  USD: 'America/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Puerto_Rico|Kentucky/.*|Indiana/.*|Guayaquil|El_Salvador)|Pacific/Honolulu', CAD: 'America/(Toronto|Montreal|Vancouver|Winnipeg|Edmonton|Halifax|Regina|St_Johns|Moncton|Whitehorse)',
  MXN: 'America/(Mexico_City|Cancun|Merida|Monterrey|Tijuana|Mazatlan|Hermosillo|Chihuahua|Bahia_Banderas)', BRL: 'America/(Sao_Paulo|Bahia|Fortaleza|Recife|Manaus|Belem|Maceio|Cuiaba)', ARS: 'America/Argentina/.*', CLP: 'America/(Santiago|Punta_Arenas)|Pacific/Easter', COP: 'America/Bogota', PEN: 'America/Lima',
  MAD: 'Africa/Casablanca', TND: 'Africa/Tunis', DZD: 'Africa/Algiers', EGP: 'Africa/Cairo', ZAR: 'Africa/Johannesburg', KES: 'Africa/Nairobi', XOF: 'Africa/(Dakar|Abidjan|Bamako|Ouagadougou|Lome|Porto-Novo|Niamey)', XAF: 'Africa/(Douala|Libreville|Brazzaville|Ndjamena)', MUR: 'Indian/Mauritius',
  JPY: 'Asia/Tokyo', KRW: 'Asia/Seoul', CNY: 'Asia/(Shanghai|Urumqi)', HKD: 'Asia/Hong_Kong', TWD: 'Asia/Taipei', THB: 'Asia/Bangkok', VND: 'Asia/Ho_Chi_Minh', IDR: 'Asia/(Jakarta|Makassar|Pontianak|Jayapura)', MYR: 'Asia/(Kuala_Lumpur|Kuching)', SGD: 'Asia/Singapore', PHP: 'Asia/Manila',
  INR: 'Asia/(Kolkata|Calcutta)', LKR: 'Asia/Colombo', AED: 'Asia/Dubai', ILS: 'Asia/(Jerusalem|Tel_Aviv)', JOD: 'Asia/Amman', AUD: 'Australia/.*', NZD: 'Pacific/(Auckland|Chatham)', XPF: 'Pacific/(Tahiti|Noumea|Marquesas|Gambier)',
}
// Avant la première météo, ou sans réseau : le nom du pays ou d'une grande ville, en français ou en anglais
const MOTS = {
  GBP: 'royaume uni|united kingdom|\\buk\\b|angleterre|england|ecosse|scotland|pays de galles|wales|irlande du nord|londres|london|edimbourg|edinburgh|glasgow|manchester|liverpool|bristol|oxford|cambridge|brighton|cardiff|belfast|inverness|jersey|guernesey',
  CHF: 'suisse|switzerland|zurich|geneve|geneva|lausanne|\\bberne\\b|\\bbale\\b|basel|lucerne|zermatt|interlaken|montreux|verbier|liechtenstein',
  CZK: 'tcheque|tchequie|czech|prague', PLN: 'pologne|poland|varsovie|warsaw|cracovie|krakow|gdansk|wroclaw', HUF: 'hongrie|hungary|budapest', RON: 'roumanie|romania|bucarest|bucharest|transylvanie', RSD: 'serbie|serbia|belgrade', ALL: 'albanie|albania|tirana',
  TRY: 'turquie|turkey|istanbul|cappadoce|antalya|izmir', SEK: 'suede|sweden|stockholm|goteborg|malmo', NOK: 'norvege|norway|\\boslo\\b|bergen\\b(?! op)|tromso|lofoten|svalbard', DKK: 'danemark|denmark|copenhague|copenhagen|aarhus|feroe', ISK: 'islande|iceland|reykjavik',
  CAD: 'canada|quebec|montreal|toronto|vancouver|ottawa', USD: 'etats unis|united states|\\busa\\b|new york|los angeles|san francisco|las vegas|miami|chicago|boston|washington|hawai|floride|florida|californi|texas|orlando|seattle',
  MXN: 'mexique|mexico|cancun|yucatan|tulum', BRL: 'bresil|brazil|rio de janeiro|sao paulo', ARS: 'argentine|argentina|buenos aires|patagonie', CLP: 'chili|\\bchile\\b|santiago du chili', COP: 'colombie|colombia|bogota|carthagene|medellin', PEN: 'perou|\\bperu\\b|\\blima\\b|cusco|machu picchu',
  MAD: 'maroc|morocco|marrakech|casablanca|agadir|essaouira|tanger|\\bfes\\b', TND: 'tunisie|tunisia|\\btunis\\b|djerba|hammamet', DZD: 'algerie|algeria|\\balger\\b|\\boran\\b', EGP: 'egypte|egypt|le caire|cairo|louxor|hurghada', ZAR: 'afrique du sud|south africa|le cap\\b(?! ferret)|cape town|johannesburg', KES: 'kenya|nairobi',
  XOF: 'senegal|dakar|cote d ivoire|ivory coast|abidjan|\\bmali\\b|burkina|\\btogo\\b|\\bbenin\\b', XAF: 'cameroun|cameroon|gabon|\\btchad\\b', MUR: 'ile maurice|mauritius',
  JPY: 'japon|japan|tokyo|kyoto|osaka|hiroshima|hokkaido|okinawa', KRW: 'coree du sud|south korea|seoul|busan', HKD: 'hong kong', TWD: 'taiwan|taipei', CNY: '\\bchine\\b|\\bchina\\b|pekin|beijing|shanghai', THB: 'thailand|bangkok|phuket|chiang mai|koh ', VND: 'vietnam|hanoi|ho chi minh|saigon|baie d halong',
  IDR: 'indonesi|\\bbali\\b|jakarta|lombok', MYR: 'malaisie|malaysia|kuala lumpur|borneo', SGD: 'singapour|singapore', PHP: 'philippines|manille|manila|palawan', INR: '\\binde\\b|\\bindia\\b|delhi|mumbai|bombay|rajasthan|kerala|\\bgoa\\b', LKR: 'sri lanka|colombo', AED: 'dubai|abu dhabi|emirats|emirates',
  ILS: 'israel|tel aviv|jerusalem', JOD: 'jordanie|\\bjordan\\b|amman|\\bpetra\\b', AUD: 'australi|sydney|melbourne|brisbane|\\bperth\\b', NZD: 'nouvelle zelande|new zealand|auckland|queenstown', XPF: 'tahiti|bora bora|polynesie|moorea|nouvelle caledonie|noumea',
}
const deFuseau = zone => (zone && Object.keys(FUSEAUX).find(k => new RegExp(`^(${FUSEAUX[k]})$`).test(zone))) || ''
const deMots = texte => { const t = simplifie(texte || '').replace(/-/g, ' '); return Object.keys(MOTS).find(k => new RegExp(MOTS[k]).test(t)) || '' }
export const cleFuseau = (lat, lon) => (lat && lon ? `q9_fuseau:${(+lat).toFixed(1)},${(+lon).toFixed(1)}` : '')

// ─── Une étape, un jour ────────────────────────────────────────────────

// Ce que le site propose, sans tenir compte d'un choix fait à la main. Vide s'il ne reconnaît pas le pays.
export function devine(e) {
  const cle = cleFuseau(e?.lat, e?.lon), zone = cle && lisTexte(cle)
  return zone ? deFuseau(zone) : deMots([e?.destination, e?.name].filter(Boolean).join(' '))
}
export const deviseDe = e => (OPTIONS.monnaies ? e?.devise || devine(e) : 'EUR')

// La monnaie d'une journée, par son identifiant ou sa date. Deux étapes le même jour : celle où on arrive.
export function deviseDuJour(trip, { id, date } = {}) {
  const l = etapesDe(trip), e = l.length < 2 ? l[0] : l.find(x => id && x.days?.some(d => d.id === id)) || l.findLast(x => date && x.startDate <= date && x.endDate >= date)
  return e ? deviseDe(e) || (l.length > 1 ? 'EUR' : '') : ''
}
