import { useMemo, useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { avertir, annulable, demander } from '../utils/dire'
import { Choix, ChampDate, ChampHeure, Fenetre } from './Elements'
import { trace, lireCodes } from '../utils/importSejour'
import { avantHeure, TYPES_RESA, rangeResas } from '../utils/sejour'
import { cap, jourCourt, enListe, genId, safeUrl } from '../utils/base'
import { useWeather } from '../hooks/useWeather'
import { useFuseau } from './Plan'
import { OPTIONS } from '../options'
import { loadUser } from '../firebase'
import { exemple } from '../utils/exemple'
import { traduis, aEviter } from '../utils/ia'
import { videRegime } from './Organisation'
import { languesDe, LANGUES, PHRASES } from '../data/phrases'

// ─── MonBillet ─────────────────────────────────────────────────────────

// Un code redessiné : noir sur blanc, avec la marge qu'il faut aux lecteurs
export function Code({ code }) {
  const d = useMemo(() => trace(code), [code]), m = Math.max(3, Math.round(code.l * .06)), etire = code.h * 3 < code.l && code.h < 4 ? code.l / 3 : code.h
  return <svg className="q9-code" role="img" aria-label="Code du billet" viewBox={`${-m} ${-m} ${code.l + 2 * m} ${etire + 2 * m}`} shapeRendering="crispEdges"><rect x={-m} y={-m} width="100%" height="100%" fill="#fff" /><path d={d} fill="#000" transform={etire === code.h ? undefined : `scale(1 ${etire / code.h})`} /></svg>
}

// Le billet en plein écran, à montrer au conducteur. L'écran reste allumé.
export function MonBillet({ r, onClose }) {
  const [n, setN] = useState(0), codes = r.codes || []
  useEffect(() => {
    let verrou
    navigator.wakeLock?.request('screen').then(v => { verrou = v }).catch(() => {})
    const touche = e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }
    window.addEventListener('keydown', touche, true)
    return () => { verrou?.release().catch(() => {}); window.removeEventListener('keydown', touche, true) }
  }, [])
  const details = [['Place', r.place], ['Ligne', r.ligne], ['Sois là à', avantHeure(r)], ['Référence', r.ref]].filter(d => d[1])
  return createPortal(
    <div className="q9 q9-montre" role="dialog" aria-modal="true" aria-label={r.titre}>
      <div>
        <h2>{r.titre}</h2>
        <p>{[r.date && cap(jourCourt(r.date)), r.heure].filter(Boolean).join(', ')}{r.lieu && <><br />{r.lieu}</>}</p>
        {codes[n] && <Code code={codes[n]} />}
        {codes.length > 1 && <div className="q9-onglets petit" role="group" aria-label="Codes">{codes.map((_, i) => <button key={i} aria-pressed={i === n} onClick={() => setN(i)}>Code {i + 1}</button>)}</div>}
        {details.length > 0 && <dl>{details.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        <small>Mets l'écran au plus clair. Garde aussi ton billet d'origine, au cas où.</small>
        <button className="q9-btn q9-jaune" autoFocus onClick={onClose}>Fermer</button>
      </div>
    </div>, document.body)
}

// ─── Reservations ──────────────────────────────────────────────────────

const VIDE = { type: 'transport', titre: '', ref: '', date: '', heure: '', lieu: '', lien: '', note: '', vid: '', place: '', ligne: '', avance: '', prive: true }

function Modifier({ resa, voyageurs, moi, trip, onSave, onClose }) {
  const [r, setR] = useState(resa)
  const champ = k => ({ value: r[k] || '', onChange: e => setR(x => ({ ...x, [k]: e.target.value })) })
  const [lecture, setLecture] = useState(false)
  // Le code est lu sur l'appareil, sans l'IA
  const ajouteCode = async e => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    setLecture(true)
    try {
      const codes = (await lireCodes(f)).map(({ texte, ...c }) => c)
      codes.length ? setR(x => ({ ...x, codes })) : avertir("Je ne trouve pas de QR code dans ce fichier. Essaie avec le PDF du billet, ou une photo bien nette.")
    } catch (x) { console.warn('Code :', x); avertir("Ce fichier ne passe pas. Essaie avec le PDF du billet, ou une photo bien nette.") }
    setLecture(false)
  }
  const qui = r.prive ? 'prive' : r.vid || ''
  const enregistre = e => {
    e.preventDefault()
    if (!r.titre.trim()) return avertir('Donne un nom à cette réservation')
    if (r.lien?.trim() && !safeUrl(r.lien)) return avertir("Colle l'adresse entière du lien, avec https://")
    onSave({ ...r, titre: r.titre.trim(), vid: r.prive ? moi : r.vid === moi ? '' : r.vid })
  }
  return (
    <Fenetre titre={resa.id ? 'Modifier la réservation' : 'Nouvelle réservation'} onClose={onClose} fermer="Annuler">
      <form onSubmit={enregistre}>
        <div className="form-row">
          <div className="form-group"><label htmlFor="resa-titre">Nom</label><input id="resa-titre" maxLength={90} placeholder="Train aller" {...champ('titre')} /></div>
          <div className="form-group"><label htmlFor="resa-type">Type</label><Choix id="resa-type" etiquette="Type" {...champ('type')}>{TYPES_RESA.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Choix></div>
        </div>
        <div className="form-group"><label htmlFor="resa-ref">Référence</label><input id="resa-ref" maxLength={60} autoComplete="off" placeholder="QX7B2K" {...champ('ref')} /></div>
        <div className="form-row">
          <div className="form-group"><label htmlFor="resa-date">Date</label><ChampDate id="resa-date" etiquette="Date" ouvre={trip.startDate} du={trip.startDate} au={trip.endDate} {...champ('date')} /></div>
          <div className="form-group"><label htmlFor="resa-heure">Heure</label><ChampHeure id="resa-heure" etiquette="Heure" {...champ('heure')} /></div>
        </div>
        <div className="form-group"><label htmlFor="resa-lieu">Adresse ou gare</label><input id="resa-lieu" maxLength={200} {...champ('lieu')} /></div>
        <div className="form-group"><label htmlFor="resa-qui">Pour qui ?</label>
          <Choix id="resa-qui" etiquette="Pour qui" value={qui} onChange={e => { const v = e.target.value; setR(x => ({ ...x, prive: v === 'prive', vid: v === 'prive' ? moi : v })) }}><option value="prive">Pour moi</option><option value="">Pour le groupe</option>{voyageurs.filter(v => v.id !== moi).map(v => <option key={v.id} value={v.id}>Pour {v.name}</option>)}</Choix>
          <small>{r.prive ? 'Toi seul peux voir ce billet.' : 'Tout le groupe voit ce billet et sa référence.'}</small>
        </div>
        <div className="form-row">
          <div className="form-group"><label htmlFor="resa-place">Place</label><input id="resa-place" maxLength={40} placeholder="Voit. 12, pl. 45" {...champ('place')} /></div>
          <div className="form-group"><label htmlFor="resa-ligne">Ligne ou numéro</label><input id="resa-ligne" maxLength={40} placeholder="TGV 6421" {...champ('ligne')} /></div>
        </div>
        <div className="form-group">
          <span className="q9-etiquette">QR code</span>
          {r.codes?.length ? <p className="q9-code-pret">{r.codes.length > 1 ? `${r.codes.length} codes enregistrés` : 'Code enregistré'} <button type="button" className="q9-lien" onClick={() => setR(x => ({ ...x, codes: [] }))}>Enlever</button></p>
            : <label className="q9-fichiers"><input name="q9-file" type="file" accept="application/pdf,image/*" disabled={lecture} onChange={ajouteCode} />{lecture ? 'Je lis le billet…' : 'Choisir le billet (PDF ou photo)'}</label>}
        </div>
        <div className="form-group"><label htmlFor="resa-lien">Lien (facultatif)</label><input id="resa-lien" inputMode="url" maxLength={500} placeholder="https://…" {...champ('lien')} /></div>
        <div className="form-group"><label htmlFor="resa-note">Note (facultatif)</label><input id="resa-note" maxLength={300} placeholder="Prendre une pièce d'identité" {...champ('note')} /></div>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}

// La référence, en gros, à montrer au contrôleur ou à copier
export function Reference({ r }) {
  const [copie, setCopie] = useState(false)
  if (!r.ref) return null
  return <button className="q9-ref" aria-label={`Copier la référence ${r.ref}`} onClick={async () => { try { await navigator.clipboard.writeText(r.ref); setCopie(true); setTimeout(() => setCopie(false), 2000) } catch { avertir(r.ref) } }}><b>{r.ref}</b><small>{copie ? 'Copiée' : 'Copier'}</small></button>
}

export function Reservations({ trip, moi, onChange, onAjouter }) {
  const [ouverte, setOuverte] = useState(null)
  const [montre, setMontre] = useState(null)
  const resas = rangeResas(trip.resas || []), voyageurs = trip.voyageurs || []
  const change = fn => onChange(t => ({ resas: fn(t.resas || []) }))
  const enregistre = r => { change(l => (r.id ? l.map(x => (x.id === r.id ? { ...x, ...r } : x)) : [...l, { ...r, id: genId('resa') }])); setOuverte(null) }
  const qui = r => (r.prive ? 'Pour toi seul' : !r.vid ? 'Pour le groupe' : r.vid === moi ? 'Pour toi, visible par le groupe' : `Pour ${voyageurs.find(v => v.id === r.vid)?.name || 'un voyageur'}`)
  return (
    <section className="q9-soleil" id="billets">
      <div className="q9-in">
        <h2>Billets et réservations</h2>
        <p>{resas.length ? 'Un billet « pour toi seul » reste caché aux autres. Tout s\'ouvre sans réseau si le séjour a déjà été ouvert sur ton téléphone.' : 'Numéros de train, références, adresses : rangez-les ici, vous les aurez sous la main le jour J.'}</p>
        {resas.length > 0 && <ul className="q9-resas">
          {resas.map(r => (
            <li key={r.id} data-ligne={r.id}>
              <small>{[TYPES_RESA.find(t => t[0] === r.type)?.[1], qui(r)].filter(Boolean).join(', ')}</small>
              <h3>{r.titre}</h3>
              {(r.date || r.heure) && <p><b>{[r.date && cap(jourCourt(r.date)), r.heure].filter(Boolean).join(', ')}</b></p>}
              {r.lieu && <p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.lieu)}`} target="_blank" rel="noreferrer">{r.lieu}</a></p>}
              {(r.place || r.ligne || avantHeure(r)) && <p>{[r.ligne, r.place, avantHeure(r) && `sois là à ${avantHeure(r)}`].filter(Boolean).join(', ')}</p>}
              {r.note && <p>{r.note}</p>}
              {r.codes?.length > 0 && <button className="q9-btn q9-jaune" onClick={() => setMontre(r)} aria-label={`Montrer le billet ${r.titre}`}>Montrer mon billet</button>}
              <Reference r={r} />
              <p className="q9-outils">
                {safeUrl(r.lien) && <a className="q9-lien" href={safeUrl(r.lien)} target="_blank" rel="noreferrer">Ouvrir le lien</a>}
                <button className="q9-lien" onClick={() => setOuverte(r)} aria-label={`Modifier ${r.titre}`}>Modifier</button>
                <button className="q9-lien" onClick={() => annulable('Réservation supprimée', () => change(l => l.filter(x => x.id !== r.id)))} aria-label={`Supprimer ${r.titre}`}>Supprimer</button>
              </p>
            </li>
          ))}
        </ul>}
        <div className="q9-actions"><button className="q9-btn" onClick={onAjouter}>Donner un billet à l'IA</button><button className="q9-btn q9-vide" onClick={() => setOuverte(VIDE)}>Écrire une réservation</button></div>
      </div>
      {montre && <MonBillet r={montre} onClose={() => setMontre(null)} />}
      {ouverte && <Modifier resa={ouverte} voyageurs={voyageurs} moi={moi} trip={trip} onSave={enregistre} onClose={() => setOuverte(null)} />}
    </section>
  )
}

// ─── urgences ───────────────────────────────────────────────────────────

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

// ─── Traduire ──────────────────────────────────────────────────────────

// Un menu ou un panneau en photo : l'IA le traduit, le site signale ce que la personne ne mange pas
export function Traduire({ trip, moi, uid }) {
  const [etat, setEtat] = useState(null) // { cours } | { erreur } | { lu }
  const [compte, setCompte] = useState({}) // { regime } ou { panne } : le régime gardé dans mon compte
  const photo = useRef(null)
  const cherche = OPTIONS.regimes && uid && !exemple.actif, lu = etat?.lu, menu = lu?.genre === 'menu'
  const liste = trip.voyageurs || [], miens = compte.regime || liste.find(v => v.id === moi)?.regime
  // Mon régime, même gardé pour moi, puis ceux que les autres ont choisi de montrer
  const gens = OPTIONS.regimes ? [!videRegime(miens) && { nom: 'toi', regime: miens }, ...liste.filter(v => v.id !== moi && !videRegime(v.regime)).map(v => ({ nom: v.name, regime: v.regime }))].filter(Boolean) : []

  useEffect(() => {
    if (!cherche || !menu) return
    let la = true
    loadUser(uid).then(u => la && setCompte({ regime: u?.regime || null })).catch(e => { console.warn('Régime :', e.code); if (la) setCompte({ panne: true }) })
    return () => { la = false }
  }, [uid, cherche, menu])

  const prend = async e => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setEtat({ cours: true })
    try { setEtat({ lu: await traduis(f) }) } catch (err) { setEtat({ erreur: err.message }) }
  }
  return (
    <section className="q9-bleu" id="traduire"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Un menu, un panneau ?</h2>
        <p>Prends-le en photo, l'IA le traduit.{OPTIONS.regimes && ' Sur un menu, les plats à éviter sont signalés d\'après les allergies et régimes notés.'}</p>
        <input name="q9-photo-traduire" ref={photo} type="file" accept="image/*,application/pdf" className="q9-cache" tabIndex={-1} aria-label="Photo à traduire" onChange={prend} />
        <button className="q9-btn q9-jaune" disabled={etat?.cours} onClick={() => photo.current?.click()}>{etat?.cours ? 'Je lis la photo…' : lu ? 'Traduire une autre photo' : 'Traduire une photo'}</button>
        <p className="q9-erreur" role="alert">{etat?.erreur}</p>
      </div>
      <div className="q9-carte" aria-live="polite">
        {!lu ? <p className="q9-vide-liste">{etat?.cours ? 'Une dizaine de secondes, le temps de tout lire.' : 'La traduction s\'affichera ici. La photo est effacée après lecture.'}</p> : <>
          <h3>{menu ? 'Le menu' : 'Ce qui est écrit'}{lu.langue && <small className="q9-trad-langue">Traduit du texte en {lu.langue}</small>}</h3>
          {lu.resume && <p><b>{lu.resume}</b></p>}
          {menu && compte.panne && <p className="q9-attention" role="alert">Je n'ai pas pu lire les allergies gardées dans ton compte : vérifie chaque plat.</p>}
          <ul className="q9-trad">{lu.lignes.map((l, i) => {
            const non = menu ? gens.map(g => ({ nom: g.nom, quoi: aEviter(l, g.regime) })).filter(x => x.quoi.length) : []
            return <li key={i} className={non.length ? 'non' : undefined}><span><b>{l.traduit}</b><small lang="und">{l.original}</small>{non.map(x => <small key={x.nom} className="q9-attention">À éviter pour {x.nom} : {enListe(x.quoi)}</small>)}</span>{l.prix && <strong>{l.prix}</strong>}</li>
          })}</ul>
          {menu && <p><small>{gens.length ? 'L\'IA devine les ingrédients et peut se tromper. En cas d\'allergie, demande toujours au serveur.' : 'Note tes allergies dans « Qui cuisine ? », au planning, et les plats à éviter seront signalés.'}</small></p>}
        </>}
      </div>
    </div></section>
  )
}

// ─── Phrases ───────────────────────────────────────────────────────────

// La voix vient de l'appareil. Sans voix dans cette langue, on ne propose pas d'écouter.
const parle = typeof window !== 'undefined' && 'speechSynthesis' in window
function ecoute(texte, code) {
  const voix = speechSynthesis.getVoices(), la = voix.find(v => v.lang.replace('_', '-').toLowerCase().startsWith(code.slice(0, 2)))
  if (voix.length && !la) return avertir('Ton appareil n\'a pas de voix dans cette langue. Sers-toi de la prononciation écrite.')
  speechSynthesis.cancel()
  const d = new SpeechSynthesisUtterance(texte.replace(/\s*\([^)]*\)/g, ''))
  d.lang = code; d.rate = .85
  if (la) d.voice = la
  speechSynthesis.speak(d)
}

export function Phrases({ zone }) {
  const { langue, chezSoi } = languesDe(zone)
  const [choisie, setChoisie] = useState(''), [ouvert, setOuvert] = useState(false)
  const id = choisie || langue || Object.keys(LANGUES)[0], [nom, code, liste] = LANGUES[id]
  // En France, ou tant qu'on ne sait pas où c'est, la liste attend qu'on la demande
  if (!langue && !ouvert) return (
    <section id="phrases"><div className="q9-in"><h2>Quelques mots sur place</h2><p>{chezSoi ? 'Ici, on parle français. Un détour par un autre pays ?' : 'Dix phrases utiles, lisibles sans réseau.'}</p><button className="q9-btn" onClick={() => setOuvert(true)}>Choisir une langue</button></div></section>
  )
  return (
    <section id="phrases"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Quelques mots sur place</h2>
        <p>Dix phrases utiles, lisibles sans réseau. En dessous, comment les dire à voix haute.</p>
        <div className="form-group"><label htmlFor="phrases-langue">Langue</label><Choix id="phrases-langue" etiquette="Langue" value={id} onChange={e => setChoisie(e.target.value)}>{Object.entries(LANGUES).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</Choix></div>
      </div>
      <div className="q9-carte">
        <ul className="q9-phrases" aria-label={nom}>{liste.map(([ecrit, dire], i) => (
          <li key={i}><span><small>{id === 'en' && i === 8 ? 'Parlez-vous français ?' : PHRASES[i]}</small><b lang={code} dir={id === 'ar' ? 'rtl' : undefined}>{ecrit}</b><small>{dire}</small></span>
            {parle && <button className="q9-lien" aria-label={`Écouter : ${PHRASES[i]}`} onClick={() => ecoute(ecrit, code)}>Écouter</button>}</li>
        ))}</ul>
      </div>
    </div></section>
  )
}

// ─── InfosTab ──────────────────────────────────────────────────────────

const ICONS = ['📋','🏕','🚄','📞','🗺','🛡','🚌','🍽','💊','🏥','💰','🔑','⚠️','📸','🎒','🌤','🏊','⛷','🦌','🌿','🏔','🌊','🎯','📍','🗓','💡']

function BlockForm({ initial, onSave, onClose }) {
  const [form, setForm] = useState(initial || { icon: '📋', title: '', content: '' })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  return (
    <div className="info-card" style={{ border: '2px solid var(--green)' }}>
      <div style={{ display: 'flex', gap: '.3rem', flexWrap: 'wrap', marginBottom: '.6rem' }}>
        {ICONS.map(ic => (
          <button type="button" key={ic} className={`emoji-btn${form.icon === ic ? ' sel' : ''}`} aria-pressed={form.icon === ic} onClick={() => set('icon', ic)}>{ic}</button>
        ))}
      </div>
      <div className="form-group">
        <label>Titre</label>
        <input name="q9-title" value={form.title} onChange={e => set('title', e.target.value)} placeholder="ex: Parking, urgences" />
      </div>
      <div className="form-group">
        <label>Contenu</label>
        <textarea name="q9-content" value={form.content} onChange={e => set('content', e.target.value)}
          rows={6} placeholder={'• Info 1\n• Info 2\n\n**Texte en gras**\nhttps://lien.com'} />
      </div>
      <div className="form-group"><label htmlFor="info-qui">Pour qui ?</label><Choix id="info-qui" etiquette="Pour qui" value={form.prive ? 'moi' : ''} onChange={e => set('prive', e.target.value === 'moi')}><option value="">Pour le groupe</option><option value="moi">Pour moi</option></Choix></div>
      <div style={{ display: 'flex', gap: '.4rem', justifyContent: 'flex-end' }}>
        <button className="btn" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" onClick={() => {
          if (!form.title.trim()) return avertir('Donne un titre à cette info')
          onSave(form)
        }}>Enregistrer</button>
      </div>
    </div>
  )
}

function renderContent(text) {
  if (!text) return null
  return text.split('\n').map((line, i) => {
    const urlMatch = line.match(/https?:\/\/\S+/)
    if (urlMatch && !line.includes('**')) {
      const url = urlMatch[0]
      const label = line.replace(url, '').replace(/^[:\s]+/, '').trim()
      return (
        <div key={i}>
          {label && <span>{label} </span>}
          <a href={url} target="_blank" rel="noreferrer" style={{ color: 'var(--green)', fontWeight: 500 }}>{url} ↗</a>
        </div>
      )
    }
    const parts = line.split(/\*\*(.*?)\*\*/g)
    const rendered = parts.map((p, j) => j % 2 === 1 ? <strong key={j}>{p}</strong> : p)
    return <div key={i}>{rendered.some(Boolean) ? rendered : '\u00A0'}</div>
  })
}


export function InfosTab({ uid, voitures, trip, moi, onChange, onUpdateTrip, onEditTrip, onAjouter }) {
  const { weather } = useWeather(trip?.lat, trip?.lon), zone = useFuseau(trip?.lat, trip?.lon, weather?.zone)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const blocks = trip?.infoBlocks || []

  const save = (block) => {
    const newBlocks = blocks.map(b => b.id === block.id ? block : b)
    onUpdateTrip({ infoBlocks: newBlocks })
    setEditingId(null)
  }

  const add = (form) => {
    onUpdateTrip({ infoBlocks: [...blocks, { ...form, id: 'info_' + Date.now() }] })
    setAdding(false)
  }

  const del = (id) => {
    onUpdateTrip({ infoBlocks: blocks.filter(b => b.id !== id) })
  }

  if (!trip) return null

  const adresse = trip.accommodation, [phrase, numeros] = urgences(zone)
  return (
    <>
      <section className="q9-bleu">
        <div className="q9-in q9-duo q9-haut" data-ligne="logement">
          <div>
            <h2>Où vous dormez</h2>
            <p>{adresse || 'Pas encore de logement. Ajoute son adresse en modifiant le séjour.'}</p>
            <div className="q9-actions">
              {adresse && <a className="q9-btn" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`} target="_blank" rel="noreferrer">Voir sur la carte</a>}
              <button className="q9-btn" onClick={onEditTrip}>{adresse ? 'Modifier' : 'Ajouter le logement'}</button>
            </div>
          </div>
          <ul className="q9-lignes">
            {trip.startDate && <li><b>Arrivée</b><b>{cap(jourCourt(trip.startDate))}</b></li>}
            {trip.endDate && <li><b>Départ</b><b>{cap(jourCourt(trip.endDate))}</b></li>}
            {trip.accommodationPhone && <li><b>Téléphone</b><a href={`tel:${trip.accommodationPhone.replace(/\s/g, '')}`}>{trip.accommodationPhone}</a></li>}
          </ul>
        </div>
      </section>

      <Reservations trip={trip} moi={moi} onChange={onChange} onAjouter={onAjouter} />

      {voitures}

      <section>
        <div className="q9-in">
          <h2>Bon à savoir</h2>
          <p>Code de la porte, contacts, accès : le groupe voit ces infos, sauf celles que tu gardes pour toi.</p>
          <div className="q9-infos">
            {blocks.map(block => (editingId === block.id
              ? <BlockForm key={block.id} initial={block} onSave={save} onClose={() => setEditingId(null)} />
              : (
                <article key={block.id} data-ligne={block.id}>
                  <h3>{block.icon} {block.title}</h3>{block.prive && <small className="q9-pour">Pour toi seul</small>}
                  <div>{renderContent(block.content)}</div>
                  <p className="q9-outils"><button className="q9-lien" onClick={() => setEditingId(block.id)}>Modifier</button><button className="q9-lien" onClick={async () => await demander(`Supprimer « ${block.title} » ?`) && annulable('Info supprimée', () => del(block.id))}>Supprimer</button></p>
                </article>
              )))}
            {adding && <BlockForm onSave={add} onClose={() => setAdding(false)} />}
          </div>
          {!adding && <div className="q9-actions"><button className="q9-btn q9-jaune" onClick={onAjouter}>Donner un document à l'IA</button><button className="q9-btn" onClick={() => setAdding(true)}>Écrire une info</button></div>}
        </div>
      </section>

      {OPTIONS.traduire && !trip.closed && <Traduire trip={trip} moi={moi} uid={uid} />}

      {OPTIONS.phrases && !trip.closed && <Phrases key={zone} zone={zone} />}

      <section className="q9-nuit">
        <div className="q9-in">
          <h2>En cas de besoin</h2>
          <p>{phrase}</p>
          <div className="q9-secours">{numeros.map(([n, l]) => <a key={n} href={`tel:${n}`}><b>{n}</b>{l}</a>)}</div>
        </div>
      </section>
    </>
  )
}
