import { useState } from 'react'
import { ChampDate, Choix, Fenetre } from './Elements'
import { nomsJours, departsPossibles, lirePistes, construitSejour } from '../utils/importSejour'
import { cap, jourCourt, liensDans, ecart, jourMois, enListe, getTodayStr, getDaysBetween, ajouteJours, formatDate, genId } from '../utils/base'
import { fallbackPhoto, useVisitPhotos, visitPhoto } from '../utils/images'
import { isOrganizer, tripDates, presenceText } from '../utils/sejour'
import { avertir, demander, annulable } from '../utils/dire'
import { rangeEtapes } from '../utils/actions'

// ─── Departs ───────────────────────────────────────────────────────────

// « Telle date ou telle date ? » : les départs trouvés par l'IA, à confirmer d'un geste
export function Departs({ sejour, possibles, value, onChange }) {
  if (!possibles.dates.length) return null
  return (
    <fieldset className="q9-jours q9-departs" id="q9-depart">
      <legend>{possibles.dates.length > 1 ? 'Quel départ ?' : "C'est bien ce départ ?"}</legend>
      <small>{possibles.ecrits ? "Dates écrites sur la page. Vérifie sur le site qu'il reste des places." : `La page ne donne pas les dates, mais le programme commence ${nomsJours(sejour)}. Vérifie sur le site que ce départ existe.`}</small>
      {possibles.dates.map(d => <button type="button" key={d} data-jour={d} aria-pressed={d === value} onClick={() => onChange(d)}>{cap(jourCourt(d))}</button>)}
    </fieldset>
  )
}

// ─── Pistes ────────────────────────────────────────────────────────────

// Les votes sont rangés par personne : { uid: [pistes] }
export const voteurs = (trip, id) => Object.entries(trip.votes || {}).filter(([, l]) => l?.includes(id)).map(([u]) => u)

function Choisir({ piste, onClose, onValide }) {
  const [debut, setDebut] = useState('')
  const [repere, setRepere] = useState(getTodayStr())
  const possibles = departsPossibles(piste.sejour.departs?.length || piste.sejour.debut ? '' : repere, piste.sejour)
  return (
    <Fenetre titre={`On part à ${piste.sejour.ville || piste.sejour.nom}`} onClose={onClose}>
      <p style={{ marginBottom: '1rem' }}>Le programme, la valise et les infos se remplissent. Les autres pistes disparaissent.</p>
      <Departs sejour={piste.sejour} possibles={possibles} value={debut} onChange={setDebut} />
      <div className="form-group"><label htmlFor="q9-choix-date">{possibles.dates.length ? 'Ou une autre date' : 'Début du programme'}</label><ChampDate id="q9-choix-date" etiquette="Début du programme" value={debut} onChange={e => { setDebut(e.target.value); setRepere(e.target.value) }} /></div>
      <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={!debut} onClick={() => onValide(debut)}>C'est décidé</button>
    </Fenetre>
  )
}

// Plusieurs séjours possibles : chacun vote, puis l'organisateur en choisit un
export function Pistes({ trip, uid, monId, onChange }) {
  const [choix, setChoix] = useState(null)
  const [lien, setLien] = useState('')
  const [etat, setEtat] = useState('') // '' | 'lecture' | message d'erreur
  const pistes = trip.options || []
  useVisitPhotos(pistes.map(p => p.sejour.ville || p.sejour.nom))
  const moi = (trip.voyageurs || []).find(v => v.uid === uid)
  const organise = trip.ownerUid === uid || (moi && isOrganizer(moi, trip))
  const nom = u => (u === uid ? 'Toi' : (trip.voyageurs || []).find(v => v.uid === u)?.name || 'Un ami')
  const max = Math.max(...pistes.map(p => voteurs(trip, p.id).length), 0)

  const vote = id => onChange(t => { const l = t.votes?.[uid] || []; return { votes: { ...t.votes, [uid]: l.includes(id) ? l.filter(x => x !== id) : [...l, id] } } })
  const ajoute = async e => {
    e.preventDefault()
    const liens = liensDans(lien)
    if (!liens.length) return setEtat("Colle l'adresse entière de la page.")
    setEtat('lecture')
    const { pistes: lues, erreur } = await lirePistes(liens)
    if (lues.length) { onChange(t => ({ options: [...(t.options || []), ...lues] })); setLien('') }
    setEtat(erreur)
  }
  const decide = debut => onChange(t => {
    const { trip: { id, ...pret }, bagages } = construitSejour(choix.sejour, { nom: choix.sejour.nom, debut, lien: choix.lien })
    const mien = t.voyageurData?.[monId] || {}
    return { ...pret, infoBlocks: [...(t.infoBlocks || []), ...pret.infoBlocks], options: [], votes: {}, voyageurData: { ...t.voyageurData, [monId]: { ...mien, valise: [...(mien.valise || []), ...bagages.valise], sac: [...(mien.sac || []), ...bagages.sac] } } }
  })

  return (
    <section className="q9-soleil">
      <div className="q9-in">
        <h2>On part où ?</h2>
        <p>Vote pour tout ce qui te plaît. {organise ? 'Invite tes amis plus bas : ils votent aussi, et tu tranches.' : 'L\'organisateur tranche à la fin.'}</p>
        <ul className="q9-pistes">
          {pistes.map(p => {
            const s = p.sejour, v = voteurs(trip, p.id), pour = v.includes(uid), lieu = s.ville || s.nom
            return (
              <li key={p.id} className={max > 0 && v.length === max ? 'tete' : undefined}>
                <img src={visitPhoto(lieu)?.url || fallbackPhoto(s.nom, s.ville)} alt="" />
                <div>
                  <h3>{s.nom}</h3>
                  <p>{[s.sousTitre, `${s.nbJours} jour${s.nbJours > 1 ? 's' : ''}`, nomsJours(s) && `départ ${nomsJours(s)}`].filter(Boolean).join(', ')}</p>
                  {s.jours.length > 0 && <p className="q9-resume">{cap(s.jours.flatMap(j => j.activites.map(a => a.titre)).slice(0, 4).join(', '))}</p>}
                  <p className="q9-votes" aria-live="polite"><b>{v.length} vote{v.length > 1 ? 's' : ''}</b>{v.length > 0 && ` : ${v.map(nom).join(', ')}`}</p>
                  <div className="q9-actions">
                    <button className="q9-btn" aria-pressed={pour} onClick={() => vote(p.id)}>{pour ? 'Voté' : 'Je vote'}</button>
                    {organise && <button className="q9-btn q9-choix" onClick={() => setChoix(p)}>Choisir</button>}
                  </div>
                  <p className="q9-outils">{/^https?:\/\//.test(p.lien) && <a className="q9-lien" href={p.lien} target="_blank" rel="noreferrer">Voir la page</a>}{organise && <button className="q9-lien" onClick={() => onChange(t => ({ options: t.options.filter(x => x.id !== p.id) }))} aria-label={`Retirer ${s.nom}`}>Retirer</button>}</p>
                </div>
              </li>
            )
          })}
        </ul>
        <form className="q9-envie" onSubmit={ajoute}>
          <input name="q9-lien-autre-sejour" aria-label="Lien d'un autre séjour" inputMode="url" value={lien} onChange={e => { setLien(e.target.value); setEtat('') }} placeholder="Colle le lien d'un autre séjour" disabled={etat === 'lecture'} />
          <button className="q9-btn" disabled={etat === 'lecture'}>{etat === 'lecture' ? 'Je lis la page…' : 'Ajouter'}</button>
        </form>
        {etat && etat !== 'lecture' && <p role="alert">{etat}</p>}
      </div>
      {choix && <Choisir piste={choix} onClose={() => setChoix(null)} onValide={d => { decide(d); setChoix(null); window.scrollTo(0, 0) }} />}
    </section>
  )
}

// « Quand est-ce qu'on part ? » : trip.dispos = { du, au, jours, oui: { voyageur: [dates où il est libre] } }

// ─── dispos ─────────────────────────────────────────────────────────────

export const MAX_JOURS = 124 // quatre mois au plus
export const aRepondu = (dispos, vid) => Array.isArray(dispos?.oui?.[vid])

// Les meilleures périodes : d'abord le plus de monde du début à la fin, puis le plus de jours en commun.
// Deux propositions ne se chevauchent pas : la même semaine décalée d'un jour n'aide personne.
export function meilleures(dispos, gens, depuis, max = 3) {
  const jours = Math.max(1, +dispos.jours || 1), l = getDaysBetween(dispos.du, dispos.au), sets = gens.filter(v => aRepondu(dispos, v.id)).map(v => [v, new Set(dispos.oui[v.id])])
  if (!sets.length) return []
  const notes = l.slice(0, Math.max(0, l.length - jours + 1)).filter(d => d >= depuis).map(debut => {
    const dates = l.slice(l.indexOf(debut), l.indexOf(debut) + jours)
    const libres = sets.map(([v, s]) => [v, dates.filter(d => s.has(d))])
    return { debut, fin: dates.at(-1), complets: libres.filter(([, x]) => x.length === jours).map(([v]) => v), partiels: libres.filter(([, x]) => x.length && x.length < jours).map(([v, x]) => ({ v, dates: x })), absents: libres.filter(([, x]) => !x.length).map(([v]) => v), total: libres.reduce((s, [, x]) => s + x.length, 0) }
  }).filter(x => x.total).sort((a, b) => b.complets.length - a.complets.length || b.total - a.total || a.debut.localeCompare(b.debut))
  const garde = []
  for (const x of notes) if (garde.length < max && !garde.some(g => x.debut <= g.fin && x.fin >= g.debut)) garde.push(x)
  return garde
}

// Le séjour part aux dates choisies : le programme, les rendez-vous et la présence de chacun suivent.
export function poseDates(t, { debut, partiels = [] }, jours) {
  const avant = tripDates(t), n = t.startDate || avant[0] ? ecart(avant[0] || t.startDate, debut) : 0, decale = d => (d ? ajouteJours(d, n) : d)
  const bouge = l => (l || []).map(d => ({ ...d, date: decale(d.date), label: formatDate(decale(d.date)) }))
  let dates
  if (t.destinations?.length) dates = rangeEtapes(t.destinations.map(d => ({ ...d, startDate: decale(d.startDate), endDate: decale(d.endDate), days: bouge(d.days) })))
  else {
    const voulus = getDaysBetween(debut, ajouteJours(debut, jours - 1)), la = bouge(t.days), fin = voulus.at(-1)
    const days = voulus.map((date, i) => la.find(d => d.date === date) || { id: genId('day'), date, label: formatDate(date), type: i && date !== fin ? 'rando' : 'voyage', validated: false, activities: [] })
    // Séjour plus court : rien n'est perdu, les activités de trop vont au dernier jour
    const enTrop = la.filter(d => d.date > fin).flatMap(d => d.activities || [])
    if (enTrop.length) days[days.length - 1] = { ...days.at(-1), activities: [...days.at(-1).activities, ...enTrop] }
    dates = { startDate: debut, endDate: fin, days }
  }
  const fin = dates.endDate, dedans = l => l?.map(decale).filter(d => d >= debut && d <= fin)
  const suit = l => l?.map(x => (x.date ? { ...x, date: decale(x.date) < debut || decale(x.date) > fin ? fin : decale(x.date) } : x))
  return {
    ...dates, dispos: null,
    voyageurs: (t.voyageurs || []).map(v => {
      const p = partiels.find(x => x.v.id === v.id)
      if (p) return { ...v, days: p.dates, destinationIds: null }
      if (aRepondu(t.dispos, v.id)) return { ...v, days: null, destinationIds: null }
      const l = dedans(v.days)
      return v.days ? { ...v, days: l.length ? l : null } : v
    }),
    ...(t.rdv && { rdv: Object.fromEntries(Object.entries(t.rdv).map(([d, r]) => [decale(d), r]).filter(([d]) => d >= debut && d <= fin)) }),
    ...(t.repas && { repas: suit(t.repas) }), ...(t.voitures && { voitures: suit(t.voitures) }),
    ...(t.corvees && { corvees: { ...t.corvees, tours: (t.corvees.tours || []).map(x => ({ ...x, date: decale(x.date) })).filter(x => x.date <= fin) } }),
  }
}

// ─── Dates ─────────────────────────────────────────────────────────────

const SEMAINE = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'], ENTIER = ['lundis', 'mardis', 'mercredis', 'jeudis', 'vendredis', 'samedis', 'dimanches']
const rang = d => (new Date(d + 'T12:00:00').getDay() + 6) % 7

// Ouvre la recherche de dates : entre quand et quand, et pour combien de jours
export function ChercheDates({ trip, moi, onChange, onClose }) {
  const dates = tripDates(trip), auj = getTodayStr(), etapes = trip.destinations?.length > 0
  const [du, setDu] = useState(''), [au, setAu] = useState(''), [jours, setJours] = useState(dates.length || 3)
  const valide = e => {
    e.preventDefault()
    if (!du || !au) return avertir('Choisis la période où chercher')
    if (du < auj) return avertir('La période commence dans le passé')
    if (ecart(du, au) + 1 < jours) return avertir(`Il faut au moins ${jours} jours entre les deux dates`)
    if (ecart(du, au) + 1 > MAX_JOURS) return avertir('Choisis une période de quatre mois au plus')
    onChange(() => ({ dispos: { du, au, jours: +jours, de: moi, oui: {} } }))
    onClose()
  }
  return (
    <Fenetre titre="Trouver une date ensemble" onClose={onClose} fermer="Annuler">
      <form onSubmit={valide}>
        <p style={{ marginBottom: '1rem' }}>Chacun coche les jours où il est libre, et Wagon 9 trouve la meilleure période.{dates.length > 0 && ' Les dates actuelles ne bougent pas tant que tu n\'as pas choisi.'}</p>
        <div className="form-row">
          <div className="form-group"><label htmlFor="cd-du">Pas avant le</label><ChampDate id="cd-du" etiquette="Pas avant le" value={du} du={du} au={au} ouvre={auj} onChange={e => setDu(e.target.value)} /></div>
          <div className="form-group"><label htmlFor="cd-au">Pas après le</label><ChampDate id="cd-au" etiquette="Pas après le" value={au} du={du} au={au} ouvre={du || auj} onChange={e => setAu(e.target.value)} /></div>
        </div>
        {!etapes && <div className="form-group"><label htmlFor="cd-jours">Combien de jours sur place ?</label><Choix id="cd-jours" etiquette="Nombre de jours" value={jours} onChange={e => setJours(+e.target.value)}>{[...new Set([...Array.from({ length: 21 }, (_, i) => i + 1), dates.length || 3])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n === 1 ? 'Une journée' : `${n} jours`}</option>)}</Choix></div>}
        <button className="q9-btn q9-jaune" style={{ width: '100%' }}>Lancer la recherche</button>
      </form>
    </Fenetre>
  )
}

export function Dates({ trip, moi, chef, onChange }) {
  const d = trip.dispos, gens = trip.voyageurs || [], auj = getTodayStr()
  const [qui, setQui] = useState(moi)
  const la = gens.find(v => v.id === qui) || gens[0], jours = getDaysBetween(d.du, d.au), mes = new Set(d.oui?.[la?.id] || [])
  // Sans compte, personne ne peut répondre à sa place : le groupe le fait
  const pour = gens.filter(v => v.id === moi || !v.uid), manquent = gens.filter(v => !aRepondu(d, v.id)), repondu = gens.length - manquent.length
  const pose = l => onChange(t => ({ dispos: { ...t.dispos, oui: { ...t.dispos?.oui, [la.id]: jours.filter(x => l.has(x)) } } }))
  const bascule = l => { const n = new Set(mes), tous = l.every(x => n.has(x)); l.forEach(x => (tous ? n.delete(x) : n.add(x))); pose(n) }
  const libres = x => gens.filter(v => d.oui?.[v.id]?.includes(x)).length
  const top = meilleures(d, gens, auj), nom = v => (v.id === moi ? 'toi' : v.name)
  const mois = [...new Set(jours.map(x => x.slice(0, 7)))]
  const choisit = async p => {
    const billets = (trip.resas || []).some(r => r.date), bouge = tripDates(trip).length > 0
    if (!await demander(`Partir du ${jourMois(p.debut)} au ${jourMois(p.fin)} ? ${bouge ? 'Le programme et les repas suivent.' : 'Les journées du séjour sont créées.'}${p.partiels.length ? ` ${enListe(p.partiels.map(x => cap(nom(x.v))))} ${p.partiels.length > 1 ? 'seront notés présents' : 'sera là'} seulement les jours cochés.` : ''}${billets ? ' Tes billets déjà notés gardent leur date : vérifie-les.' : ''}`)) return
    annulable('Dates choisies', () => onChange(t => poseDates(t, p, d.jours)))
  }
  return (
    <section className="q9-bleu" id="dates"><div className="q9-in">
      <div className="q9-duo q9-haut">
        <div>
          <h2>On part quand ?</h2>
          <p>Touche les jours où tu es libre, entre le {jourMois(d.du)} et le {jourMois(d.au)}. On cherche {d.jours > 1 ? `${d.jours} jours de suite` : 'une journée'}.</p>
          <p aria-live="polite">{repondu === 0 ? 'Personne n\'a encore répondu.' : manquent.length ? `${repondu} réponse${repondu > 1 ? 's' : ''} sur ${gens.length}. On attend ${enListe(manquent.map(nom))}.` : 'Tout le monde a répondu.'}</p>
          {top.length > 0 && <ol className="q9-periodes">{top.map((p, i) => (
            <li key={p.debut} className={i ? undefined : 'tete'}>
              <span><b>{p.debut === p.fin ? cap(jourCourt(p.debut)) : `${cap(jourCourt(p.debut))} au ${jourCourt(p.fin)}`}</b>
                <small>{p.complets.length === gens.length ? 'Tout le monde est libre' : `${p.complets.length} sur ${gens.length} libre${p.complets.length > 1 ? 's' : ''} du début à la fin`}</small>
                {p.partiels.map(x => <small key={x.v.id}>{cap(nom(x.v))} : {presenceText(x.dates)}</small>)}{p.absents.length > 0 && <small>Sans {enListe(p.absents.map(nom))}</small>}</span>
              {chef && <button className={`q9-btn${i ? '' : ' q9-jaune'}`} onClick={() => choisit(p)} aria-label={`Choisir du ${jourMois(p.debut)} au ${jourMois(p.fin)}`}>Choisir</button>}
            </li>
          ))}</ol>}
          {repondu > 0 && !top.length && <p>Aucune date en commun pour l'instant.</p>}
          {!chef && top.length > 0 && <p><small>L'organisateur choisit à la fin.</small></p>}
          {chef && <button className="q9-lien" onClick={() => annulable('Recherche de dates arrêtée', () => onChange(() => ({ dispos: null })))}>Arrêter la recherche</button>}
        </div>
        <div className="q9-carte q9-dispos">
          {pour.length > 1 && <div className="q9-onglets petit" role="group" aria-label="Je réponds pour">{pour.map(v => <button key={v.id} aria-pressed={v.id === la.id} onClick={() => setQui(v.id)}>{v.id === moi ? 'Moi' : `Pour ${v.name}`}</button>)}</div>}
          <div className="q9-actions"><button className="q9-lien" onClick={() => pose(new Set(jours))}>Tout cocher</button><button className="q9-lien" onClick={() => pose(new Set())}>{mes.size ? 'Tout décocher' : aRepondu(d, la.id) ? 'Aucun jour possible' : `${la.id === moi ? 'Je ne peux' : 'Ne peut'} aucun jour`}</button></div>
          <div className="q9-dispos-mois">{mois.map(m => {
            const l = jours.filter(x => x.startsWith(m))
            return (
              <div key={m}><h3>{cap(new Date(m + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))}</h3>
                <div className="q9-dispos-jours">
                  {SEMAINE.map((s, i) => { const x = l.filter(j => rang(j) === i); return <button key={s} className="sem" disabled={!x.length} aria-label={`Tous les ${ENTIER[i]} du mois`} onClick={() => bascule(x)}>{s}</button> })}
                  {Array.from({ length: rang(l[0]) }, (_, i) => <i key={i} />)}
                  {l.map(x => { const n = libres(x); return <button key={x} disabled={x < auj} aria-pressed={mes.has(x)} aria-label={`${jourCourt(x)}, ${n} personne${n > 1 ? 's' : ''} libre${n > 1 ? 's' : ''}`} className={n === gens.length ? 'tous' : undefined} onClick={() => bascule([x])}><b>{+x.slice(8)}</b>{n > 0 && <small>{n}</small>}</button> })}
                </div></div>
            )
          })}</div>
          <p className="q9-note">Le petit chiffre dit combien de personnes sont libres. Touche « sam » pour cocher tous les samedis du mois.</p>
        </div>
      </div>
    </div></section>
  )
}
