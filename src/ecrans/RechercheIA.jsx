import { useState, useRef, useEffect } from 'react'
import { jourLong, getTodayStr } from '../utils/base'
import { Roule } from './Dessins'
import { Icon, Choix } from './Elements'
import { Faits, Details } from './Planning'
import { exemple } from '../utils/exemple'
import { demandeIA, panneIA } from '../utils/ia'
import { avertir } from '../utils/dire'
import { sansSecrets } from '../utils/question'

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const days = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam']
  const months = ['jan', 'fév', 'mar', 'avr', 'mai', 'juin', 'juil', 'août', 'sep', 'oct', 'nov', 'déc']
  return `${days[date.getDay()]} ${d} ${months[m - 1]}`
}

async function callGemini(prompt) {
  const r = await demandeIA('gemini', { prompt, exemple: exemple.actif || undefined })
  if (!r.ok) throw new Error(r.error)
  return r.data // tableau déjà lu par le serveur
}

// ── Carte activité (mode recherche libre) ────────────────────────────────────

function ActivityCard({ act, days, targetDayId, selectedDayId, onSelectDay, onAdd }) {
  const [open, setOpen] = useState(false)
  const jour = targetDayId || selectedDayId

  return (
    <article className="q9-idee">
      <button className="q9-idee-tete" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span><b>{act.title}</b>{act.subtitle && <small>{act.subtitle}</small>}</span>
        <Icon name={open ? 'moins' : 'bas'} size={22} />
      </button>
      <Faits act={act} />
      {open && <>
        <Details act={act} />
        {!targetDayId && days?.length > 0 && (
          <Choix etiquette="Jour" value={selectedDayId || ''} onChange={e => onSelectDay(e.target.value)}>
            <option value="">Choisir un jour…</option>
            {days.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
          </Choix>
        )}
        <div className="q9-idee-actions"><button className="btn btn-primary" disabled={!jour} onClick={() => jour && onAdd(act, jour)}>Ajouter au planning</button></div>
      </>}
    </article>
  )
}

// ── Carte planning semaine (mode planning) ───────────────────────────────────

function PlanningDayCard({ dayPlan, dayObj, onAccept, onRefuse, onAlternative, status, alternative, altLoading }) {
  const act = alternative || dayPlan.activity
  const ajoute = status === 'accepted', passe = status === 'refused'

  return (
    <article className={`q9-idee${ajoute ? ' ajoute' : passe ? ' passe' : ''}`}>
      <p className="q9-idee-jour">{dayObj ? formatDate(dayObj.date) : dayPlan.dayLabel}{ajoute ? ' · Ajouté' : passe ? ' · Passé' : ''}</p>
      <div className="q9-idee-tete"><span><b>{act.title}</b>{act.subtitle && <small>{act.subtitle}</small>}</span></div>
      {!passe && <><Faits act={act} /><Details act={act} /></>}
      <div className="q9-idee-actions">
        {ajoute ? <button className="btn" onClick={() => onRefuse()}>Annuler</button>
          : passe ? <button className="btn" onClick={() => onAccept(act)}>Finalement, ajouter</button>
            : <>
              <button className="btn btn-primary" onClick={() => onAccept(act)}>Ajouter</button>
              <button className="btn" disabled={altLoading} onClick={() => onAlternative()}>{altLoading ? 'Je cherche…' : 'Autre idée'}</button>
              <button className="btn" onClick={() => onRefuse()}>Passer</button>
            </>}
      </div>
    </article>
  )
}

// ── Composant principal ───────────────────────────────────────────────────────

export function AIRandoSearch({ trip, destination, logement = '', days, targetDayId, onSelectActivity, onRetire, onClose, demande = '', inline = false }) {
  const [mode, setMode] = useState('search') // 'search' | 'planning'

  // Mode recherche libre
  const [query, setQuery] = useState(demande)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState(null)
  const [error, setError] = useState(null)
  const [selectedDayId, setSelectedDayId] = useState(targetDayId || null)

  // Mode planning semaine
  const [planLoading, setPlanLoading] = useState(false)
  const [planError, setPlanError] = useState(null)
  const [planDays, setPlanDays] = useState(null) // [{dayLabel, dayId, activity}]
  const [planStatus, setPlanStatus] = useState({}) // {dayId: 'accepted'|'refused'}
  const [planAlternatives, setPlanAlternatives] = useState({}) // {dayId: activity}
  const [altLoading, setAltLoading] = useState({}) // {dayId: bool}

  // ── Mode recherche libre ──

  // Les idées partent du logement, quand son adresse est notée
  const pres = logement.trim() && `Logement: ${sansSecrets(logement).slice(0, 200)}. C'est le point de départ. Sauf demande contraire, propose d'abord ce qui est proche, et commence "subtitle" par le trajet approximatif depuis le logement (exemple : "Environ 10 min à pied").`

  // Sans les dates, l'IA proposerait une baignade en décembre, et « demain » ne voudrait rien dire
  const quand = () => {
    const vise = targetDayId && days?.find(d => d.id === targetDayId), l = days?.filter(d => d.date) || []
    return [`Nous sommes le ${jourLong(getTodayStr())}.`, vise ? `L'activité est pour le ${jourLong(vise.date)}.` : l.length > 0 && `Le séjour va du ${jourLong(l[0].date)} au ${jourLong(l.at(-1).date)}.`, trip?.voyageurs?.length > 1 && `Ils sont ${trip.voyageurs.length}.`, 'Propose seulement ce qui est ouvert et faisable à cette saison.'].filter(Boolean).join(' ')
  }

  const search = async () => {
    if (!query.trim()) return
    setLoading(true); setError(null); setResults(null)
    const existingActs = days?.flatMap(d => d.activities?.map(a => a.title) || []).join(', ') || 'aucune'
    const prompt = `Tu es un expert en activités de voyage à ${destination || 'France'}.
Recherche: "${query}"
Lieu: ${destination || 'France'}${pres ? `\n${pres}` : ''}
Dates: ${quand()}
Activités DÉJÀ planifiées (NE PAS reproposer celles-ci ni des variantes trop similaires): ${existingActs}

Réponds UNIQUEMENT avec un tableau JSON valide, sans texte avant ou après, sans markdown.
Format exact (3 activités):
[{"emoji":"🥾","title":"Nom","subtitle":"Court résumé","lieu":"Nom du lieu ou du point de départ","difficulty":"facile","distanceKm":5,"dplus":300,"durationMin":180,"price":"gratuit","desc":"Description courte","tip":"Conseil pratique","gear":["Item 1"],"type":"randonnée","links":[]}]
difficulty: facile | moyen | sportif | repos
type: randonnée | visite | activité | repos | sport | culture
RÈGLES IMPORTANTES:
- NE PROPOSE PAS d'activités déjà planifiées ou trop similaires.
- distanceKm et dplus uniquement pour randonnées/treks, sinon mettre 0.
- Pour les prix, donne une estimation en euros, sans inventer de source.
- Sois honnête sur les chiffres: si tu n'es pas sûr de la distance ou du dénivelé, indique-le dans "tip".`

    try {
      const activities = await callGemini(prompt)
      if (!Array.isArray(activities) || activities.length === 0) throw new Error('Réponse vide')
      // Filter out anything too similar to existing
      const existingLower = (days?.flatMap(d => d.activities?.map(a => a.title?.toLowerCase()) || []) || [])
      const filtered = activities.filter(act => {
        const titleLower = (act.title || '').toLowerCase()
        return !existingLower.some(ex => ex && (titleLower.includes(ex) || ex.includes(titleLower) || titleLower === ex))
      })
      const results = filtered.length > 0 ? filtered : activities
      const withLinks = results.map(act => {
        const t = (act.type || '').toLowerCase()
        const isHike = /rando|trek|marche|sentier|hike|hiking|trail/.test(t) || (act.distanceKm > 0 && act.dplus > 0)
        const links = [
          { url: `https://www.google.com/search?q=${encodeURIComponent(act.title + ' ' + destination)}`, label: 'Google' },
        ]
        if (isHike) {
          links.push({ url: `https://www.alltrails.com/explore?q=${encodeURIComponent(act.title)}`, label: 'AllTrails' })
          links.push({ url: `https://www.visorando.com/recherche/?s=${encodeURIComponent(act.title)}`, label: 'Visorando' })
        }
        return { ...act, links }
      })
      setResults(withLinks)
    } catch (e) { setError(panneIA(e.message)) }
    finally { setLoading(false) }
  }

  // ── Mode planning semaine ──

  const buildTripContext = () => {
    const voyageurs = trip?.voyageurs?.length || 1
    const budget = trip?.monBudget ? `budget ${trip.monBudget} € par personne` : 'budget non précisé'
    const dateRange = days?.length ? `du ${formatDate(days[0]?.date)} au ${formatDate(days[days.length-1]?.date)}` : ''
    const existingActs = days?.flatMap(d => d.activities?.map(a => a.title) || []).join(', ') || 'aucune'
    return `Lieu: ${destination}, ${dateRange}, ${voyageurs} voyageur(s), ${budget}. Activités déjà planifiées: ${existingActs}.${pres ? ` ${pres}` : ''}`
  }

  const generatePlanning = async () => {
    setPlanLoading(true); setPlanError(null); setPlanDays(null)
    setPlanStatus({}); setPlanAlternatives({})

    const dates = days?.filter(d => d.date) || [], aVenir = dates.filter(d => d.date >= getTodayStr()), tripDays = aVenir.length ? aVenir : dates // un jour passé n'a plus besoin d'idées
    if (tripDays.length === 0) { setPlanError('Aucun jour trouvé dans ce séjour.'); setPlanLoading(false); return }

    const daysList = tripDays.map((d, i) => `Jour ${i + 1} (${formatDate(d.date)}): ${d.title || 'Journée libre'} — activités existantes: ${d.activities?.map(a => a.title).join(', ') || 'aucune'}`).join('\n')
    const ctx = buildTripContext()

    const prompt = `Tu es un expert en voyages. Voici un séjour:
${ctx}
${quand()}

Jours du séjour:
${daysList}

Propose UN programme complet, une activité principale par jour, adaptée au lieu et aux voyageurs.
Ne propose pas d'activités déjà planifiées.

Réponds UNIQUEMENT avec un tableau JSON, une entrée par jour, sans texte avant ou après:
[{"dayIndex":0,"activity":{"emoji":"🥾","title":"Nom","subtitle":"Court résumé","lieu":"Nom du lieu ou du point de départ","difficulty":"facile","distanceKm":5,"dplus":300,"durationMin":180,"price":"gratuit","desc":"Description courte sans apostrophes","tip":"Conseil pratique sans apostrophes","gear":[],"type":"randonnée","links":[]}}]
dayIndex = index du jour (0 = premier jour). difficulty: facile | moyen | sportif | repos
type: randonnée | visite | activité | repos | sport | culture
IMPORTANT: Le champ "type" détermine les liens. distanceKm et dplus uniquement pour randonnées/treks, sinon mettre 0.`

    try {
      const parsed = await callGemini(prompt)
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Réponse vide')

      const result = parsed.map(item => {
        const act = item.activity || {}
        const t = (act.type || '').toLowerCase()
        const isHike = /rando|trek|marche|sentier|hike|hiking|trail/.test(t) || (act.distanceKm > 0 && act.dplus > 0)
        const links = [
          { url: `https://www.google.com/search?q=${encodeURIComponent((act.title||'') + ' ' + destination)}`, label: 'Google' },
        ]
        if (isHike) {
          links.push({ url: `https://www.alltrails.com/explore?q=${encodeURIComponent(act.title||'')}`, label: 'AllTrails' })
          links.push({ url: `https://www.visorando.com/recherche/?s=${encodeURIComponent(act.title||'')}`, label: 'Visorando' })
        }
        return {
          dayId: tripDays[item.dayIndex]?.id,
          dayLabel: formatDate(tripDays[item.dayIndex]?.date),
          activity: { ...act, links }
        }
      }).filter(item => item.dayId)

      setPlanDays(result)
    } catch (e) { setPlanError(panneIA(e.message)) }
    finally { setPlanLoading(false) }
  }

  // Demande écrite sur l'écran « Séjour » : la recherche part toute seule
  const lancee = useRef(false)
  useEffect(() => { if (demande && !lancee.current) { lancee.current = true; search() } }, [])

  const getAlternative = async (dayId, dayLabel, currentTitle) => {
    setAltLoading(prev => ({ ...prev, [dayId]: true }))
    const acceptedTitles = Object.entries(planStatus)
      .filter(([, s]) => s === 'accepted')
      .map(([id]) => planDays?.find(d => d.dayId === id)?.activity?.title || planAlternatives[id]?.title || '')
      .filter(Boolean)
    const ctx = buildTripContext()

    const prompt = `Tu es un expert en voyages. Séjour: ${ctx}
${quand()}
Pour le ${dayLabel}, propose UNE AUTRE activité (pas "${currentTitle}", pas: ${acceptedTitles.join(', ') || 'aucune'}).
Réponds UNIQUEMENT avec un objet JSON:
{"emoji":"🥾","title":"Nom","subtitle":"Court résumé","lieu":"Nom du lieu ou du point de départ","difficulty":"facile","distanceKm":0,"dplus":0,"durationMin":120,"price":"gratuit","desc":"Description courte","tip":"Conseil","gear":[],"type":"randonnée | visite | sport | repos | culture"}`

    try {
      const altArr = await callGemini(prompt)
      const alt = Array.isArray(altArr) ? altArr[0] : altArr
      if (!alt || !alt.title) throw new Error('Activité invalide')
      setAltLoading(prev => ({ ...prev, [dayId]: false }))
      setPlanAlternatives(prev => ({ ...prev, [dayId]: alt }))
      // Reset status si refusé pour permettre de valider la nouvelle
      setPlanStatus(prev => prev[dayId] === 'refused' ? { ...prev, [dayId]: undefined } : prev)
    } catch (e) {
      avertir(panneIA(e.message))
      setAltLoading(prev => ({ ...prev, [dayId]: false }))
    }
  }

  const poses = useRef({}) // { jour: activité ajoutée }, pour que « Annuler » l'enlève du planning
  const acceptDay = async (dayId, act) => {
    const id = await onSelectActivity({ ...act, notes: [], done: false }, dayId)
    if (!id) return
    poses.current[dayId] = id
    setPlanStatus(prev => ({ ...prev, [dayId]: 'accepted' }))
  }

  const refuseDay = (dayId) => {
    if (poses.current[dayId]) { onRetire?.(dayId, poses.current[dayId]); delete poses.current[dayId] }
    setPlanStatus(prev => {
      const next = { ...prev }
      delete next[dayId]
      return { ...next, [dayId]: prev[dayId] === 'accepted' ? undefined : 'refused' }
    })
  }

  const acceptedCount = Object.values(planStatus).filter(s => s === 'accepted').length

  return (
    <div className={inline ? undefined : 'modal-overlay'} onClick={e => !inline && e.target === e.currentTarget && onClose()}>
      <div className={inline ? 'q9-ia-page' : 'modal'} style={{ maxWidth: inline ? undefined : 600 }}>
        {!inline && <>
          <h2 className="q9-titre">Que faire à {destination || 'destination'} ?</h2>
          <p className="q9-ia-aide">L'IA connaît ta destination, ton logement et ce qui est déjà prévu. Tu as 30 demandes par jour.</p>
        </>}

        {/* Sélecteur de mode */}
        <div className="q9-onglets petit" role="group" aria-label="Ce que tu veux faire">
          <button aria-pressed={mode === 'search'} onClick={() => setMode('search')}>Chercher une idée</button>
          <button aria-pressed={mode === 'planning'} onClick={() => setMode('planning')}>Remplir le séjour</button>
        </div>

        {/* ── MODE RECHERCHE LIBRE ── */}
        {mode === 'search' && (
          <>
            <p style={{ fontSize: '.8rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              Décris ce que tu cherches, ou pars d'une idée ci-dessous. Vérifie les horaires et les prix avant d'y aller : l'IA peut se tromper.
            </p>
            <div style={{ display: 'flex', gap: '.5rem', marginBottom: '1rem' }}>
              <input name="q9-rando-spa-resto" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && search()}
                placeholder="Rando, spa, resto" className="q9-champ" style={{ flex: 1, minWidth: 0, maxWidth: "none" }}
              />
              <button className="btn btn-primary" onClick={search} disabled={loading} style={{ whiteSpace: 'nowrap' }}>
                {loading ? 'Je cherche…' : 'Chercher'}
              </button>
            </div>
            <div style={{ display: 'flex', gap: '.35rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
              {['Idées pour demain', 'Activité s\'il pleut', 'Sortie famille', 'Sport extrême', 'Bonne table', 'Détente et spa', 'Vue panoramique', 'Expérience locale'].map(s => (
                <button key={s} className="btn" style={{ fontSize: '.8rem' }} onClick={() => setQuery(s)}>{s}</button>
              ))}
            </div>
            {error && <div style={{ background: 'var(--red-light)', color: 'var(--red)', padding: '.65rem .9rem', borderRadius: 8, fontSize: '.82rem', marginBottom: '1rem' }}>{error}</div>}
            {loading && (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                <Roule />
                <div style={{ fontSize: '.85rem' }}>Je cherche des idées…</div>
              </div>
            )}
            {results && (
              <div>
                <div style={{ fontSize: '.8rem', color: 'var(--text-muted)', marginBottom: '.65rem', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '.06em' }}>
                  {`${results.length} activité${results.length > 1 ? 's' : ''} trouvée${results.length > 1 ? 's' : ''}`}
                </div>
                {results.map((act, i) => (
                  <ActivityCard key={i} act={act} days={days} targetDayId={targetDayId}
                    selectedDayId={selectedDayId} onSelectDay={setSelectedDayId}
                    onAdd={async (a, dayId) => { if (await onSelectActivity({ ...a, notes: [], done: false }, dayId)) onClose() }}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* ── MODE PLANNING SEMAINE ── */}
        {mode === 'planning' && (
          <>
            {/* Résumé du séjour */}
            <div style={{ background: 'var(--green-light)', borderRadius: 8, padding: '.65rem .9rem', marginBottom: '1rem', fontSize: '.8rem', color: 'var(--text)' }}>
              <div style={{ fontWeight: 600, marginBottom: '.25rem' }}>Ton séjour</div>
              <div style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
                <strong>{trip?.name}</strong> · {destination}
                {days?.length > 0 && ` · ${formatDate(days[0]?.date)} → ${formatDate(days[days.length-1]?.date)}`}
                {trip?.voyageurs?.length > 0 && ` · ${trip.voyageurs.length} voyageur${trip.voyageurs.length > 1 ? 's' : ''}`}
                {trip?.monBudget > 0 && ` · Budget ${trip.monBudget} €`}
              </div>
            </div>

            {!planDays && !planLoading && (
              <>
                <p style={{ fontSize: '.82rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                  L'IA propose une activité par jour. Tu ajoutes celles qui te plaisent, et tu passes les autres.
                </p>
                <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', fontSize: '.88rem', padding: '10px' }}
                  onClick={generatePlanning}>
                  Préparer le programme
                </button>
              </>
            )}

            {planLoading && (
              <div style={{ textAlign: 'center', padding: '2.5rem', color: 'var(--text-muted)' }}>
                <Roule />
                <div style={{ fontSize: '.85rem' }}>Je prépare ton programme…</div>
                <div style={{ fontSize: '.8rem', marginTop: '.35rem', opacity: .7 }}>Ça peut prendre 10-20 secondes</div>
              </div>
            )}

            {planError && (
              <div style={{ background: 'var(--red-light)', color: 'var(--red)', padding: '.65rem .9rem', borderRadius: 8, fontSize: '.82rem', marginBottom: '1rem' }}>
                {planError}
                <button className="btn" style={{ marginTop: '.5rem', fontSize: '.8rem' }} onClick={generatePlanning}>Réessayer</button>
              </div>
            )}

            {planDays && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.75rem' }}>
                  <div style={{ fontSize: '.8rem', color: 'var(--text-muted)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '.06em' }}>
                    {`${acceptedCount} / ${planDays.length} activité${planDays.length > 1 ? 's' : ''} ajoutée${acceptedCount > 1 ? 's' : ''}`}
                  </div>
                  <button className="btn" style={{ fontSize: '.8rem' }} onClick={generatePlanning}>Refaire</button>
                </div>
                <div style={{ maxHeight: '55vh', overflowY: 'auto', paddingRight: '.25rem' }}>
                  {planDays.map(({ dayId, dayLabel, activity }) => (
                    <PlanningDayCard
                      key={dayId}
                      dayPlan={{ dayLabel, activity }}
                      dayObj={days?.find(d => d.id === dayId)}
                      status={planStatus[dayId]}
                      alternative={planAlternatives[dayId]}
                      altLoading={altLoading[dayId]}
                      onAccept={(act) => acceptDay(dayId, act)}
                      onRefuse={() => refuseDay(dayId)}
                      onAlternative={() => getAlternative(dayId, dayLabel, planAlternatives[dayId]?.title || activity.title)}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {!inline && <div className="modal-actions">
          <button className="btn" onClick={onClose}>Fermer</button>
        </div>}
      </div>
    </div>
  )
}
