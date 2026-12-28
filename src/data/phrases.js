import { EN } from '../langue'

// ─── phrasesEn ──────────────────────────────────────────────────────────

// Comment dire les phrases à voix haute, écrit pour quelqu'un qui lit l'anglais. Même ordre que PHRASES.
export const DIRE = {
  es: ['oh-la, bweh-nos dee-as', 'moo-chas gra-thee-as', 'por fa-vor', 'pair-don', 'la kwen-ta, por fa-vor', 'don-day es-ta el ban-yo', 'kwan-toh kwes-ta', 'no en-tyen-doh', 'ab-la een-gles', 'soh-kor-ro'],
  it: ['bwon-jor-no', 'grat-see-eh mee-leh', 'pair fa-vor-eh', 'mee skoo-zee', 'eel kon-toh, pair fa-vor-eh', 'doh-veh eel ban-yo', 'kwan-toh kos-ta', 'non ka-pee-sko', 'par-la een-gleh-zeh', 'eye-oo-toh'],
  de: ['goo-ten tahk', 'fee-len dank', 'bit-uh', 'ent-shool-dee-goong', 'dee resh-noong, bit-uh', 'voh zint dee toy-let-en', 'vee feel kos-tet dass', 'ish fair-shtay-uh nisht', 'shpresh-en zee eng-lish', 'hill-fuh'],
  pt: ['bom dee-uh', 'mween-too oh-bree-gah-doo, oh-bree-gah-duh', 'poor fuh-vor', 'kom lee-sen-suh', 'uh kon-tuh, poor fuh-vor', 'on-deh uh kah-zuh duh ban-yoo', 'kwan-too koosh-tuh', 'nowng kom-pree-en-doo', 'fah-luh een-glesh', 'soo-kor-roo'],
  nl: ['hah-lo, khoo-den-dahkh', 'dahnk oo vell', 'al-stoo-bleeft', 'par-don', 'duh ray-kuh-ning, al-stoo-bleeft', 'vahr iss het twah-let', 'hoo-fayl kost het', 'ik buh-khrape het neet', 'spraykt oo eng-uls', 'help'],
  el: ['yah sas', 'ef-ha-ree-stoh po-lee', 'pa-ra-ka-loh', 'see-gnoh-mee', 'ton lo-ga-ryaz-moh, pa-ra-ka-loh', 'poo ee-neh ee too-a-leh-ta', 'poh-so kah-nee', 'then ka-ta-la-veh-no', 'mee-lah-teh ang-glee-ka', 'vo-ee-thee-a'],
  hr: ['doh-bar dahn', 'hvah-la lyeh-pa', 'moh-leem', 'oh-pros-tee-teh', 'rah-choon, moh-leem', 'gdyeh yeh veh-tseh', 'koh-lee-koh kosh-ta', 'neh ra-zoo-mee-yem', 'go-vo-ree-teh lee eng-les-kee', 'oo-poh-moch'],
  cs: ['dob-ree den', 'dyeh-koo-yee mno-ho-kraht', 'pro-seem', 'pro-min-teh', 'oo-chet, pro-seem', 'gdeh ysoh toh-ah-leh-tee', 'koh-lik toh stoh-yee', 'neh-roh-zoo-meem', 'mloo-vee-teh ahn-glits-kee', 'poh-mots'],
  pl: ['jen dob-rih', 'jen-koo-yeh bar-dzoh', 'proh-sheh', 'psheh-prah-sham', 'poh-proh-sheh rah-hoo-nek', 'gjeh yest toh-ah-leh-ta', 'ee-leh toh kosh-too-yeh', 'nyeh roh-zoo-myem', 'chih moo-vee pahn (pah-nee) poh ahn-gyel-skoo', 'rah-toon-koo'],
  tr: ['mair-ha-ba', 'chok teh-shek-kur eh-deh-rim', 'loot-fen', 'ahf-feh-dair-sin-iz', 'heh-sahp, loot-fen', 'too-va-let neh-reh-deh', 'neh ka-dar', 'ahn-la-muh-yo-rum', 'in-gi-liz-jeh bi-li-yor moo-soo-nooz', 'im-daht'],
  ja: ['kon-nee-chee-wah', 'ah-ree-gah-toh goh-zah-ee-mass', 'oh-neh-guy shee-mass', 'soo-mee-mah-sen', 'oh-kai-kay oh oh-neh-guy shee-mass', 'toy-reh wah doh-koh dess kah', 'ee-koo-rah dess kah', 'wah-kah-ree-mah-sen', 'ay-goh oh hah-nah-seh-mass kah', 'tah-skeh-teh'],
  ar: ['as-sa-lah-moo a-lay-koom', 'shook-ran ja-zee-lan', 'min fad-lak', 'af-wan', 'al-hee-sahb, min fad-lak', 'ay-na al-ham-mahm', 'bee-kam hah-tha', 'la af-ham', 'hal ta-ta-kal-lam al-in-glee-zee-ya', 'an-naj-da'],
}

// Dix phrases utiles par langue, dans l'ordre de PHRASES : [écrit, à dire tout haut]. Elles sont dans le site, donc lisibles sans réseau.

// ─── phrases ────────────────────────────────────────────────────────────

export const PHRASES = ['Bonjour', 'Merci beaucoup', 'S\'il vous plaît', 'Excusez-moi', 'L\'addition, s\'il vous plaît', 'Où sont les toilettes ?', 'Combien ça coûte ?', 'Je ne comprends pas', 'Parlez-vous anglais ?', 'Au secours !']
const TOUTES = {
  fr: ['Français', 'fr-FR', [['Bonjour', 'bon-zhoor'], ['Merci beaucoup', 'mair-see boh-koo'], ['S\'il vous plaît', 'seel voo play'], ['Excusez-moi', 'ex-koo-zay mwah'], ['L\'addition, s\'il vous plaît', 'la-dee-syon, seel voo play'], ['Où sont les toilettes ?', 'oo son lay twah-let'], ['Combien ça coûte ?', 'kom-byan sa koot'], ['Je ne comprends pas', 'zhuh nuh kom-pron pah'], ['Parlez-vous anglais ?', 'par-lay voo on-glay'], ['Au secours !', 'oh suh-koor']]],
  en: ['Anglais', 'en-GB', [['Hello', 'hélo'], ['Thank you very much', 'sank you véri meutch'], ['Please', 'pliiz'], ['Excuse me', 'exkiouz mi'], ['The bill, please', 'ze bil, pliiz'], ['Where are the toilets?', 'wère are ze toïlets'], ['How much is it?', 'hao meutch iz it'], ['I don\'t understand', 'aï donnt eunderstannd'], ['Do you speak French?', 'dou you spik frènch'], ['Help!', 'hèlp']]],
  es: ['Espagnol', 'es-ES', [['Hola, buenos días', 'ola, bouénoss diass'], ['Muchas gracias', 'moutchass grassiass'], ['Por favor', 'por favor'], ['Perdón', 'perdonn'], ['La cuenta, por favor', 'la couennta, por favor'], ['¿Dónde está el baño?', 'donndé esta el bagno'], ['¿Cuánto cuesta?', 'couannto couesta'], ['No entiendo', 'no enntienndo'], ['¿Habla inglés?', 'abla innglèss'], ['¡Socorro!', 'socorro']]],
  it: ['Italien', 'it-IT', [['Buongiorno', 'bouonn-djorno'], ['Grazie mille', 'gratsié millé'], ['Per favore', 'pèr favoré'], ['Mi scusi', 'mi scouzi'], ['Il conto, per favore', 'il connto, pèr favoré'], ['Dov\'è il bagno?', 'dovè il bagno'], ['Quanto costa?', 'couannto costa'], ['Non capisco', 'nonn capisco'], ['Parla inglese?', 'parla innglézé'], ['Aiuto!', 'a-iouto']]],
  de: ['Allemand', 'de-DE', [['Guten Tag', 'gouten tag'], ['Vielen Dank', 'filen dank'], ['Bitte', 'bité'], ['Entschuldigung', 'ent-chouldigoung'], ['Die Rechnung, bitte', 'di rechnoung, bité'], ['Wo sind die Toiletten?', 'vo zinnt di toiletten'], ['Wie viel kostet das?', 'vi fil kostet dass'], ['Ich verstehe nicht', 'ich fèrchté-e nicht'], ['Sprechen Sie Englisch?', 'chprèchen zi ènglich'], ['Hilfe!', 'hilfé']]],
  pt: ['Portugais', 'pt-PT', [['Bom dia', 'bonn dia'], ['Muito obrigado (un homme), muito obrigada (une femme)', 'mouïntou obrigadou, obrigada'], ['Por favor', 'pour favor'], ['Com licença', 'conn lissènssa'], ['A conta, por favor', 'a connta, pour favor'], ['Onde é a casa de banho?', 'onndé è a caza de bagnou'], ['Quanto custa?', 'couanntou couchta'], ['Não compreendo', 'naon comprièndou'], ['Fala inglês?', 'fala innglèch'], ['Socorro!', 'soucorrou']]],
  nl: ['Néerlandais', 'nl-NL', [['Hallo, goedendag', 'halo, rhoudèndarh'], ['Dank u wel', 'dannk u vèl'], ['Alstublieft', 'alstublift'], ['Pardon', 'pardonn'], ['De rekening, alstublieft', 'de rékening, alstublift'], ['Waar is het toilet?', 'vaar iss hèt toilet'], ['Hoeveel kost het?', 'houvél kost hèt'], ['Ik begrijp het niet', 'ik berhreïp hèt nit'], ['Spreekt u Engels?', 'sprékt u ènguels'], ['Help!', 'hèlp']]],
  el: ['Grec', 'el-GR', [['Γεια σας', 'ya sass'], ['Ευχαριστώ πολύ', 'efraristo poli'], ['Παρακαλώ', 'parakalo'], ['Συγγνώμη', 'signomi'], ['Τον λογαριασμό, παρακαλώ', 'ton logariazmo, parakalo'], ['Πού είναι η τουαλέτα;', 'pou iné i toualèta'], ['Πόσο κάνει;', 'posso kani'], ['Δεν καταλαβαίνω', 'dèn katalavèno'], ['Μιλάτε αγγλικά;', 'milaté anglika'], ['Βοήθεια!', 'vo-ithia']]],
  hr: ['Croate', 'hr-HR', [['Dobar dan', 'dobar dann'], ['Hvala lijepa', 'hvala liyèpa'], ['Molim', 'molim'], ['Oprostite', 'oprostité'], ['Račun, molim', 'ratchoun, molim'], ['Gdje je WC?', 'gdié yé vé-tsé'], ['Koliko košta?', 'koliko kochta'], ['Ne razumijem', 'né razoumiyèm'], ['Govorite li engleski?', 'govorité li ènglèski'], ['Upomoć!', 'oupomotch']]],
  cs: ['Tchèque', 'cs-CZ', [['Dobrý den', 'dobri dènn'], ['Děkuji mnohokrát', 'dièkouyi mnohokrat'], ['Prosím', 'prossim'], ['Promiňte', 'prominnté'], ['Účet, prosím', 'outchèt, prossim'], ['Kde jsou toalety?', 'gdé ysow toalèti'], ['Kolik to stojí?', 'kolik to stoyi'], ['Nerozumím', 'nèrozoumim'], ['Mluvíte anglicky?', 'mlouvité anglitski'], ['Pomoc!', 'pomots']]],
  pl: ['Polonais', 'pl-PL', [['Dzień dobry', 'djègne dobri'], ['Dziękuję bardzo', 'djinkouyè bardzo'], ['Proszę', 'prochè'], ['Przepraszam', 'pchépracham'], ['Poproszę rachunek', 'poprochè rarhounèk'], ['Gdzie jest toaleta?', 'gdjé yèst toalèta'], ['Ile to kosztuje?', 'ilé to kochtouyé'], ['Nie rozumiem', 'nié rozoumièm'], ['Czy mówi pan po angielsku? (à un homme), czy mówi pani po angielsku? (à une femme)', 'tchi mouvi pann, pani, po annguièlskou'], ['Pomocy!', 'pomotsi']]],
  tr: ['Turc', 'tr-TR', [['Merhaba', 'mèrhaba'], ['Çok teşekkür ederim', 'tchok téchèkur édèrim'], ['Lütfen', 'lutfènn'], ['Affedersiniz', 'afédèrsiniz'], ['Hesap, lütfen', 'héssap, lutfènn'], ['Tuvalet nerede?', 'touvalèt nérédé'], ['Ne kadar?', 'né kadar'], ['Anlamıyorum', 'annlameuyoroum'], ['İngilizce biliyor musunuz?', 'inguilizdjé biliyor moussounouz'], ['İmdat!', 'imdatt']]],
  ja: ['Japonais', 'ja-JP', [['こんにちは', 'konnitchiwa'], ['ありがとうございます', 'arigato gozaïmass'], ['お願いします', 'onégaï chimass'], ['すみません', 'soumimassèn'], ['お会計をお願いします', 'o-kaïké o onégaï chimass'], ['トイレはどこですか？', 'toïré wa doko dess ka'], ['いくらですか？', 'ikoura dess ka'], ['わかりません', 'wakarimassèn'], ['英語を話せますか？', 'éïgo o hanassémass ka'], ['助けて！', 'tasskété']]],
  ar: ['Arabe', 'ar', [['السلام عليكم', 'as-salam aleïkoum'], ['شكرا جزيلا', 'choukrann djazilann'], ['من فضلك', 'minn fadlik'], ['عفوا', 'afwann'], ['الحساب من فضلك', 'al-hissab, minn fadlik'], ['أين الحمام؟', 'aïna al-hammam'], ['بكم هذا؟', 'bikam hadha'], ['لا أفهم', 'la afham'], ['هل تتكلم الإنجليزية؟', 'hal tatakallam al-innglizia'], ['النجدة!', 'an-najda']]],
}
// La langue du site n'a pas à être apprise
const { fr, en, ...AILLEURS } = TOUTES
export const LANGUES = EN ? { fr, ...Object.fromEntries(Object.entries(AILLEURS).map(([k, [nom, code, l]]) => [k, [nom, code, l.map(([ecrit], i) => [ecrit, DIRE[k][i]])]])) } : { en, ...AILLEURS }

// La langue la plus utile d'après le fuseau horaire du lieu
const VILLES = {
  en: 'Europe/London Europe/Dublin Europe/Malta Europe/Gibraltar Africa/Johannesburg Pacific/Auckland Pacific/Honolulu America/New_York America/Detroit America/Chicago America/Denver America/Boise America/Phoenix America/Los_Angeles America/Anchorage America/Toronto America/Vancouver America/Winnipeg America/Edmonton America/Halifax',
  es: 'Europe/Madrid Atlantic/Canary Africa/Ceuta Europe/Andorra America/Mexico_City America/Cancun America/Bogota America/Lima America/Santiago America/Argentina/Buenos_Aires America/Havana America/Costa_Rica America/Guayaquil America/Santo_Domingo America/Montevideo America/Panama',
  it: 'Europe/Rome Europe/Vatican Europe/San_Marino', de: 'Europe/Berlin Europe/Vienna Europe/Busingen Europe/Vaduz', pt: 'Europe/Lisbon Atlantic/Madeira Atlantic/Azores America/Sao_Paulo America/Bahia America/Fortaleza America/Recife', nl: 'Europe/Amsterdam',
  el: 'Europe/Athens Asia/Nicosia', hr: 'Europe/Zagreb', cs: 'Europe/Prague', pl: 'Europe/Warsaw', tr: 'Europe/Istanbul', ja: 'Asia/Tokyo', ar: 'Africa/Casablanca Africa/Tunis Africa/Cairo Africa/Algiers Asia/Dubai Asia/Amman Asia/Qatar Asia/Riyadh Asia/Muscat',
}
const DE = Object.fromEntries(Object.entries(VILLES).flatMap(([l, z]) => z.split(' ').map(x => [x, l])))
// Là où le français suffit. À Bruxelles, Montréal ou Genève aussi.
const FRANCAIS = new Set('Europe/Paris Europe/Monaco Europe/Brussels Europe/Luxembourg Europe/Zurich America/Montreal Indian/Reunion Indian/Mayotte America/Martinique America/Guadeloupe America/Cayenne America/Miquelon America/Marigot America/St_Barthelemy Pacific/Tahiti Pacific/Noumea'.split(' '))
// `chezSoi` : là-bas, on parle déjà la langue du site
export function languesDe(zone) {
  const francais = FRANCAIS.has(zone), l = DE[zone] || (zone?.startsWith('Australia/') ? 'en' : '')
  return EN ? { langue: francais ? 'fr' : l === 'en' ? '' : l, chezSoi: l === 'en' } : { langue: l, chezSoi: francais }
}
