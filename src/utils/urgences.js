// Les numéros d'urgence du lieu, d'après son fuseau horaire (gardé avec la météo). Dans le doute, on ne donne que ce qui est sûr.
const FRANCE = ['Europe/Paris', 'Indian/Reunion', 'Indian/Mayotte', 'America/Martinique', 'America/Guadeloupe', 'America/Cayenne', 'America/Miquelon', 'America/Marigot', 'America/St_Barthelemy']
const DE = {
  FR: ['En France. Le 112 marche dans toute l\'Europe.', [['112', 'Urgences'], ['15', 'Samu'], ['18', 'Pompiers']]],
  GB: ['Au Royaume-Uni. Le 112 marche aussi.', [['999', 'Urgences']]],
  IE: ['En Irlande. Le 999 marche aussi.', [['112', 'Urgences']]],
  CH: ['En Suisse.', [['112', 'Urgences'], ['144', 'Ambulance'], ['118', 'Pompiers'], ['117', 'Police']]],
  US: ['Aux États-Unis et au Canada.', [['911', 'Urgences']]],
  JP: ['Au Japon.', [['119', 'Ambulance et pompiers'], ['110', 'Police']]],
  AU: ['En Australie.', [['000', 'Urgences']]],
  NZ: ['En Nouvelle-Zélande.', [['111', 'Urgences']]],
  EU: ['Le 112 marche dans toute l\'Europe, même sans crédit.', [['112', 'Urgences']]],
  MONDE: ['Le 112 marche dans beaucoup de pays, mais pas partout. Avant de partir, cherche les numéros du pays et note-les dans « Bon à savoir ».', [['112', 'Urgences']]],
}
const UE = 'Amsterdam Andorra Athens Berlin Bratislava Brussels Bucharest Budapest Busingen Copenhagen Gibraltar Helsinki Lisbon Ljubljana Luxembourg Madrid Malta Mariehamn Monaco Oslo Prague Riga Rome San_Marino Sofia Stockholm Tallinn Vaduz Vatican Vienna Vilnius Warsaw Zagreb'.split(' ').map(v => 'Europe/' + v)
const PAYS = {
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Zurich': 'CH', 'Asia/Tokyo': 'JP', 'Pacific/Auckland': 'NZ', 'Atlantic/Reykjavik': 'EU', 'Atlantic/Canary': 'EU', 'Atlantic/Madeira': 'EU', 'Atlantic/Azores': 'EU', 'Africa/Ceuta': 'EU', 'Asia/Nicosia': 'EU',
  ...Object.fromEntries('New_York Detroit Chicago Denver Boise Phoenix Los_Angeles Anchorage Toronto Vancouver Montreal Winnipeg Edmonton Halifax Regina St_Johns Moncton Whitehorse'.split(' ').map(v => ['America/' + v, 'US'])), 'Pacific/Honolulu': 'US',
}
// Sans fuseau connu (météo jamais chargée), on garde la France, avec une phrase qui le dit
export const urgences = zone => DE[!zone || FRANCE.includes(zone) ? 'FR' : PAYS[zone] || (UE.includes(zone) ? 'EU' : zone.startsWith('Australia/') ? 'AU' : 'MONDE')]
