import Icon from './Icon'
import { annulable, avertir, demander } from '../utils/dire'
import { useEffect, useState } from 'react'
import { getTodayStr } from '../utils'
import { safeUrl } from '../utils/safe'
import { isOrganizer, isThere } from '../utils/presence'
import { cap, ecart, enLettres, euros, jourMois, jourNumero, jourSemaine, nombre } from '../utils/texte'
import { addPhoto as savePhoto, removePhoto as deletePhoto, subscribeToPhotos } from '../firebase'
import Taches from './Taches'
import { estFaite } from '../utils/taches'
import { exemple, PHOTOS_EXEMPLE } from '../utils/exemple'
import InvitePanel from './InvitePanel'
import WeatherStrip from './WeatherStrip'
import Logo from './Logo'
import JourJ from './JourJ'
import Pistes from './Pistes'
import Bagage from '../idees/Bagage'
import { OPTIONS } from '../options'
import Mots from '../idees/Mots'
import CestMoi from '../idees/CestMoi'
import Nouveautes from '../idees/Nouveautes'
import { MeteoEnBref } from '../idees/MeteoValise'
import Question from '../idees/Question'
import Bilan from '../idees/Bilan'
import SurPlace from '../idees/SurPlace'
import Moments, { momentDe } from '../idees/Moments'

/* ── Activity Detail Modal (from hype up) ── */
function ActivityModal({ act, dayLabel, onClose, onValidate, onSkip, onGoTo }) {
  if (!act) return null
  const dur = act.durationMin || 0
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 460 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', marginBottom: '.75rem' }}>
          <span style={{ fontSize: '1.5rem' }}>{act.emoji || '🎯'}</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.3 }}>{act.title}</div>
            {act.subtitle && <div style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>{act.subtitle}</div>}
          </div>
          {act.done && <span style={{ fontSize: '.8rem', padding: '2px 8px', borderRadius: 8, background: 'var(--green-light)', color: 'var(--green)', fontWeight: 600 }}>Fait</span>}
        </div>

        {dayLabel && <div style={{ fontSize: '.8rem', color: 'var(--text-muted)', marginBottom: '.5rem' }}><Icon name="planning" size={17} /> {dayLabel}</div>}

        {/* Stats */}
        <div style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', marginBottom: '.65rem' }}>
          {act.startTime && <span style={{ fontSize: '.8rem', padding: '3px 10px', borderRadius: 8, background: 'var(--bg)', color: 'var(--text-muted)' }}><Icon name="heure" size={17} /> {act.startTime}{act.endTime ? ` – ${act.endTime}` : ''}</span>}
          {dur > 0 && <span style={{ fontSize: '.8rem', padding: '3px 10px', borderRadius: 8, background: 'var(--bg)', color: 'var(--text-muted)' }}><Icon name="heure" size={17} /> {dur >= 60 ? Math.floor(dur/60)+'h'+(dur%60||'') : dur+'min'}</span>}
          {act.distanceKm > 0 && <span style={{ fontSize: '.8rem', padding: '3px 10px', borderRadius: 8, background: 'var(--bg)', color: 'var(--text-muted)' }}><Icon name="distance" size={17} /> {act.distanceKm} km</span>}
          {act.dplus > 0 && <span style={{ fontSize: '.8rem', padding: '3px 10px', borderRadius: 8, background: 'var(--bg)', color: 'var(--text-muted)' }}><Icon name="monte" size={17} /> {act.dplus}m D+</span>}
          {act.difficulty && <span style={{ fontSize: '.8rem', padding: '3px 10px', borderRadius: 8, background: 'var(--bg)', color: 'var(--text-muted)' }}>{act.difficulty}</span>}
          {act.price && <span style={{ fontSize: '.8rem', padding: '3px 10px', borderRadius: 8, background: 'var(--bg)', color: 'var(--text-muted)' }}><Icon name="prix" size={17} /> {act.price}{/^[\d.,]+$/.test(act.price) && ' €'}</span>}
        </div>

        {/* Description */}
        {act.desc && <div style={{ fontSize: '.84rem', color: 'var(--text)', lineHeight: 1.55, marginBottom: '.65rem', padding: '.5rem .6rem', background: 'var(--bg)', borderRadius: 10 }}>{act.desc}</div>}

        {/* Tip */}
        {act.tip && <div style={{ fontSize: '.8rem', color: 'var(--amber)', background: 'var(--amber-light)', borderRadius: 10, padding: '.5rem .7rem', marginBottom: '.65rem' }}><b>Conseil :</b> {act.tip}</div>}

        {/* Links */}
        {(act.links || []).length > 0 && (
          <div style={{ display: 'flex', gap: '.35rem', flexWrap: 'wrap', marginBottom: '.65rem' }}>
            {act.links.map((l, i) => (
              <a key={i} href={safeUrl(l.url)} target="_blank" rel="noreferrer" style={{ fontSize: '.8rem', padding: '4px 12px', borderRadius: 8, background: 'var(--blue-light)', color: 'var(--blue)', textDecoration: 'none', fontWeight: 500 }}>
                {l.label} ↗
              </a>
            ))}
          </div>
        )}

        {/* Gear */}
        {(act.gear || []).length > 0 && (
          <div style={{ marginBottom: '.65rem' }}>
            <div style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '.3rem' }}>Matériel recommandé</div>
            <div style={{ display: 'flex', gap: '.3rem', flexWrap: 'wrap' }}>
              {act.gear.map((g, i) => <span key={i} style={{ fontSize: '.8rem', padding: '2px 8px', borderRadius: 6, background: 'var(--bg)', color: 'var(--text-muted)' }}>{g}</span>)}
            </div>
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: '.4rem', marginTop: '.5rem' }}>
          <button onClick={() => { onValidate(); onClose() }} className="btn btn-primary" style={{ flex: 1, justifyContent: 'center', borderRadius: 10 }}>
            {act.done ? 'Pas encore fait' : 'Marquer comme fait'}
          </button>
          <button onClick={() => { onSkip?.(); onClose() }} className="btn" style={{ justifyContent: 'center', borderRadius: 10, padding: '8px 12px', background: act.skipped ? 'var(--amber-light)' : 'transparent', color: act.skipped ? 'var(--amber)' : 'var(--text-muted)' }}>
            Pas fait
          </button>
          <button onClick={() => { onClose(); onGoTo?.() }} className="btn" style={{ flex: 1, justifyContent: 'center', borderRadius: 10 }}>
            Voir au planning
          </button>
          <button onClick={onClose} className="btn" style={{ justifyContent: 'center', borderRadius: 10, padding: '8px 14px' }} aria-label="Fermer"><Icon name="croix" size={17} /></button>
        </div>
      </div>
    </div>
  )
}

/* ── Souvenir Photos per day ── */
function SouvenirPhotos({ trip, uid, all }) {
  const days = trip.days || []

  const compressImage = (file, maxWidth = 800, quality = 0.6) => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let w = img.width, h = img.height
        if (w > maxWidth) { h = Math.round(h * maxWidth / w); w = maxWidth }
        canvas.width = w; canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = URL.createObjectURL(file)
    })
  }

  const addPhoto = async (dayId, e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (exemple.actif) return avertir("C'est un exemple : ta photo n'est pas ajoutée.")
    if (file.size > 10 * 1024 * 1024) return avertir('Photo trop lourde (max 10 Mo)')
    try {
      let data = await compressImage(file)
      if (data.length > 650000) data = await compressImage(file, 600, 0.4)
      await savePhoto(trip.id, uid, dayId, data)
    } catch (err) {
      avertir("La photo n'a pas pu être ajoutée. Réessaie dans un instant.")
    }
    e.target.value = ''
  }

  const removePhoto = async photoId => {
    if (exemple.actif) return avertir("C'est un exemple : les photos restent en place.")
    if (!await demander('Supprimer cette photo ?')) return
    deletePhoto(trip.id, photoId).catch(() => avertir("La photo n'a pas pu être supprimée."))
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem', marginBottom: '.5rem' }}>
      {days.map(day => {
        const photos = all.filter(p => p.dayId === day.id)
        const acts = day.activities || []
        return (
          <div key={day.id} style={{ background: 'var(--bg)', borderRadius: 10, padding: '.6rem .7rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '.35rem' }}>
              <div style={{ fontSize: '.8rem', fontWeight: 600 }}>
                {day.label}
                {acts.length > 0 && <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: '.3rem' }}>{acts[0]?.title}</span>}
              </div>
              <label style={{ fontSize: '.8rem', color: photos.length >= 5 ? 'var(--text-muted)' : 'var(--green)', fontWeight: 500, cursor: photos.length >= 5 ? 'default' : 'pointer', flexShrink: 0 }}>
                {photos.length >= 5 ? '5/5' : 'Ajouter une photo'}
                <input type="file" accept="image/*" onChange={e => addPhoto(day.id, e)} style={{ display: 'none' }} disabled={photos.length >= 5} />
              </label>
            </div>
            {photos.length > 0 ? (
              <div style={{ display: 'flex', gap: '.35rem', overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 2 }}>
                {photos.map(p => (
                  <div key={p.id} style={{ position: 'relative', flexShrink: 0, width: 72, height: 72, borderRadius: 8, overflow: 'hidden' }}>
                    <img src={p.data} alt={`Souvenir, ${day.label}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button onClick={() => removePhoto(p.id)}
                      style={{ position: 'absolute', top: 2, right: 2, width: 18, height: 18, borderRadius: '50%', background: 'rgba(0,0,0,.6)', color: '#fff', border: 'none', cursor: 'pointer', fontSize: '.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1, padding: 3 }} aria-label="Supprimer la photo"><Icon name="croix" size={12} /></button>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: '.8rem', color: 'var(--text-light)', fontStyle: 'italic' }}>Pas encore de photos</div>
            )}
          </div>
        )
      })}
    </div>
  )
}

const ENVIES = [['Une sortie sans trop marcher', 'Balade ou visite, à votre rythme'], ["Au chaud s'il pleut", 'Musée, spa, jeux'], ['Une bonne table du coin', 'Cuisine locale, tous budgets']]
const prevues = day => (day?.activities || []).filter(a => !a.skipped)

// Les activités d'une journée, comme les arrêts d'une ligne
function Arrets({ day, onOpen }) {
  return (
    <ul className="q9-arrets">
      {day.activities.map(a => (
        <li key={a.id} className={a.done || a.skipped ? 'fait' : undefined}>
          <time>{a.startTime}</time>
          <button onClick={() => onOpen(a, day)}><b>{a.title}</b><small>{a.skipped ? 'Non fait' : a.done ? 'Fait' : a.subtitle}</small></button>
        </li>
      ))}
    </ul>
  )
}

function Presence({ trip }) {
  const days = (trip.days || []).filter(d => d.date)
  return (
    <div className="q9-presence" tabIndex={0} role="region" aria-label="Présence de chacun, jour par jour">
      <table>
        <thead><tr><th><span className="q9-cache">Voyageur</span></th>{days.map(d => <th key={d.id} scope="col">{cap(jourSemaine(d.date).slice(0, 3))}. {Number(d.date.slice(8))}</th>)}</tr></thead>
        <tbody>
          {(trip.voyageurs || []).map(v => (
            <tr key={v.id}>
              <th scope="row">{v.name}{isOrganizer(v, trip) && <small>Organise</small>}</th>
              {days.map(d => { const la = isThere(v, d.date, trip); return <td key={d.id}><i className={la ? 'la' : undefined}><span className="q9-cache">{la ? 'Présent' : 'Absent'}</span></i></td> })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Dashboard({ trip, complet, retrouve, uid, admin, chef, monId, sac, onChange, valise, depense, lieu, onToggleValise, onUpdateActivity, onUpdateTrip, onScrollToDay, onAskAI, onInvite, onOpenVoyageurs, onAjouter, setTab }) {
  const [selected, setSelected] = useState(null) // { actId, dayId }
  const [envie, setEnvie] = useState('')
  const [voirPhotos, setVoirPhotos] = useState(false)
  const [photos, setPhotos] = useState([])
  const [bilan, setBilan] = useState(false)

  const today = getTodayStr()
  const days = trip.days || []
  const fini = !!trip.endDate && today > trip.endDate
  const avant = trip.startDate ? ecart(today, trip.startDate) : null
  const jour = days.find(d => d.date >= today) || days[0]
  const demain = avant <= 0 && jour ? days[days.indexOf(jour) + 1] : null
  const vide = days.find(d => d.date >= today && !prevues(d).length)
  const budget = trip.budget || 0
  const manque = valise.filter(i => !i.done)

  // Photos souvenirs, seulement une fois le séjour terminé
  useEffect(() => {
    setPhotos([])
    if (fini && exemple.actif) return setPhotos(PHOTOS_EXEMPLE)
    if (fini) return subscribeToPhotos(trip.id, setPhotos)
  }, [fini, trip.id])

  const day = selected && days.find(d => d.id === selected.dayId)
  const act = day?.activities.find(a => a.id === selected.actId)
  const change = fn => onUpdateActivity(day.id, act.id, fn)
  const ouvrir = (a, d) => setSelected({ actId: a.id, dayId: d.id })
  const envoieEnvie = e => { e.preventDefault(); onAskAI(envie.trim()) }

  const somme = champ => days.reduce((t, d) => t + prevues(d).reduce((x, a) => x + (parseFloat(a[champ]) || 0), 0), 0)
  const km = somme('distanceKm'), montee = somme('dplus'), nb = days.reduce((t, d) => t + prevues(d).length, 0)

  return (
    <>
      {retrouve && <CestMoi key={'m' + trip.id} trip={complet} moi={monId} uid={uid} onChange={onChange} />}
      {OPTIONS.nouveautes && !admin && <Nouveautes key={trip.id} trip={complet} moi={monId} />}
      {OPTIONS.surPlace && !fini && !trip.options?.length && <SurPlace key={'h' + trip.id} trip={trip} complet={complet} vid={monId} lieu={lieu} />}
      {(OPTIONS.message || OPTIONS.sondage) && !(trip.closed && !trip.message && !trip.sondages?.length) && <Mots trip={trip} moi={monId} chef={chef} onChange={onChange} />}
      {trip.options?.length > 0 && <Pistes trip={trip} uid={uid} monId={monId} onChange={onChange} />}
      {OPTIONS.moments && <Moments trip={complet} vid={monId} fini={fini} photos={photos} setTab={setTab} onChange={onChange} onPhotos={() => { setVoirPhotos(true); setTimeout(() => document.getElementById('souvenirs')?.scrollIntoView({ behavior: 'smooth' }), 50) }} onBilan={OPTIONS.bilan && (() => setBilan(true))} />}
      {fini ? (
        <section id="souvenirs">
          <div className="q9-in q9-duo q9-haut">
            <div>
              <h2>Vos souvenirs</h2>
              <p>{[`${days.length} jour${days.length > 1 ? 's' : ''}`, `${nb} activité${nb > 1 ? 's' : ''}`, km > 0 && `${nombre(km)} km`, montee > 0 && `${montee} m de montée`].filter(Boolean).join(', ')}. Chacun peut ajouter ses photos.</p>
              <div className="q9-actions">
                {OPTIONS.bilan && <button className="q9-btn q9-jaune" onClick={() => setBilan(true)}>Créer mon souvenir</button>}
                <button className="q9-btn" onClick={() => setVoirPhotos(v => !v)}>{voirPhotos ? 'Masquer les photos' : `Voir les photos (${photos.length})`}</button>
                {!trip.closed && trip.ownerUid === uid && <button className="q9-btn" onClick={async () => await demander('Clore ce séjour ? Plus personne ne pourra le changer, sauf les comptes et les photos. Tu pourras le rouvrir.') && onUpdateTrip(trip.id, { closed: true })}>Clore le séjour</button>}
                {!trip.archived && !admin && <button className="q9-btn" onClick={async () => await demander('Archiver ce séjour ? Il est rangé chez toi seulement. Tu le retrouveras dans « Gérer », en haut.') && annulable('Séjour archivé', () => onUpdateTrip(trip.id, { archived: true }))}>Archiver</button>}
              </div>
            </div>
            {voirPhotos && <SouvenirPhotos trip={trip} uid={uid} all={photos} />}
          </div>
        </section>
      ) : jour?.date === today && avant <= 0 ? (
        <JourJ trip={trip} moi={monId} jour={jour} numero={days.indexOf(jour) + 1} total={days.length} sac={sac} onOpen={ouvrir} onAjouter={onAjouter} onPlanning={() => setTab('planning')} />
      ) : jour && (
        <section>
          <div className="q9-in q9-duo q9-haut q9-jour-duo">
            <div>
              <h2>{avant > 0 ? `Ça commence ${avant === 1 ? 'demain' : avant < 7 ? jourSemaine(jour.date) : `le ${jourMois(jour.date)}`}` : 'Aujourd\'hui'}</h2>
              <p>{jour.activities.length ? (avant > 0 ? 'Voici votre première journée.' : `${jourNumero(jour.date)}, jour ${days.indexOf(jour) + 1} sur ${days.length}.`) : 'Rien de prévu ce jour-là pour le moment.'}</p>
              {prevues(demain).length > 0 && <p>Demain : {prevues(demain).map(a => a.title).join(', ')}.</p>}
              <div className="q9-actions">
                <button className="q9-btn q9-jaune" onClick={onAjouter}>Ajouter un billet, une info</button>
                <button className="q9-btn" onClick={() => setTab('planning')}>{days.length > 1 ? `Voir les ${enLettres(days.length)} jours` : 'Voir le planning'}</button>
              </div>
            </div>
            {jour.activities.length > 0 && <Arrets day={jour} onOpen={ouvrir} />}
          </div>
        </section>
      )}

      {bilan && <Bilan trip={complet} moi={monId} photos={photos} onClose={() => setBilan(false)} />}

      {OPTIONS.question && !trip.options?.length && days.length > 0 && <Question key={'q' + trip.id} trip={complet} moi={monId} setTab={setTab} />}

      {!fini && !trip.options?.length && (avant === null || avant > 0 || (trip.taches || []).some(t => !estFaite(t, monId))) && <Taches trip={trip} moi={monId} onChange={onChange} />}

      {!fini && days.length > 0 && (
        <section className="q9-rouge">
          <div className="q9-in q9-duo">
            <div>
              <h2>{vide ? `${jourNumero(vide.date)} est encore vide` : 'Envie d\'autre chose ?'}</h2>
              <p>Dis à l'IA ce que vous aimez. Elle propose des activités à {lieu}, tu gardes ce qui te plaît.</p>
              <form className="q9-envie" onSubmit={envoieEnvie}>
                <input id="envie" aria-label="Ce que vous aimez" value={envie} onChange={e => setEnvie(e.target.value)} placeholder="Une sortie en famille" />
                <button className="q9-btn q9-jaune">Chercher</button>
              </form>
            </div>
            <div className="q9-chat"><ul>{ENVIES.map(([t, d]) => <li key={t}><span><b>{t}</b><small>{d}</small></span><button onClick={() => onAskAI(t)} aria-label={`Chercher : ${t}`}>Chercher</button></li>)}</ul></div>
          </div>
        </section>
      )}

      {!trip.options?.length && <section className="q9-bleu">
        <div className="q9-in q9-duo q9-inverse">
          <div>
            <p className="q9-chiffre">{euros(depense)}</p>
            {budget > 0 && <div className="q9-jauge"><i style={{ width: `${Math.min(100, depense / budget * 100)}%` }} /></div>}
            <p>{budget > 0 ? `pour toi, sur ${euros(budget)}` : 'pour toi, pour le moment'}</p>
          </div>
          <div>
            <h2>{!budget ? 'Ce que ça te coûte' : depense > budget ? 'Le budget est dépassé' : 'Le budget tient'}</h2>
            <p>{!budget ? 'Note ce que chacun paie : Wagon 9 calcule qui doit combien.' : depense > budget ? `Tu as dépensé ${euros(depense - budget)} de plus que prévu.` : fini ? `Il t'est resté ${euros(budget - depense)}.` : `Il te reste ${euros(budget - depense)} pour les repas et les sorties.`}</p>
            <button className="q9-btn" onClick={() => setTab('budget')}>Voir les comptes</button>
          </div>
        </div>
      </section>}

      {/* Une fois sur place, la valise de l'aller n'intéresse plus personne */}
      {!fini && !trip.options?.length && !(OPTIONS.moments && ['sejour', 'dernier', 'retour'].includes(momentDe(complet, monId))) && (
        <section className="q9-soleil">
          <div className="q9-in q9-duo">
            <div>
              <h2>{!valise.length ? 'Ta valise est vide' : !manque.length ? 'Ta valise est prête' : manque.length === 1 ? 'Il manque une chose dans ta valise' : `Il manque ${enLettres(manque.length)} choses dans ta valise`}</h2>
              {manque.length > 0 && <div className="q9-liste">{manque.slice(0, 5).map(i => <label key={i.id}><input type="checkbox" checked={false} onChange={() => onToggleValise(i.id)} /><span>{i.text}</span></label>)}</div>}
              {OPTIONS.meteoValise && <MeteoEnBref trip={complet} vid={monId} />}
              <button className="q9-btn" onClick={() => setTab('bagages')}>Ouvrir les bagages</button>
            </div>
            <Bagage type="valise" cle={trip.id + monId} items={valise} />
          </div>
        </section>
      )}

      {!fini && !trip.options?.length && (
        <section id="meteo">
          <div className="q9-in q9-duo q9-haut q9-jour-duo">
            <div><h2>Le temps à {lieu}</h2><p>Aujourd'hui, heure par heure.</p></div>
            <WeatherStrip lat={trip.lat} lon={trip.lon} locationName={lieu} />
          </div>
        </section>
      )}

      <section className="q9-nuit" id="a-bord">
        <div className="q9-in">
          <h2>{fini ? 'Qui était là' : trip.options?.length ? 'Qui vote' : 'Qui est là, et quand'}</h2>
          {!fini && days.length > 0 && <p>Chacun vient pour tout le séjour ou seulement quelques jours.</p>}
          <div className="q9-abord">
            <div>
              <Presence trip={trip} />
              <button className="q9-btn q9-vide" onClick={onOpenVoyageurs}>Gérer les voyageurs</button>
            </div>
            {!fini && <div className="q9-carte"><h3>Inviter un ami</h3><InvitePanel trip={trip} uid={uid} admin={admin} onInvite={onInvite} onChange={onChange} /></div>}
          </div>
          <footer><Logo size={28} /><span>Organise tes séjours entre amis</span></footer>
        </div>
      </section>

      {act && (
        <ActivityModal act={act} dayLabel={day.label} onClose={() => setSelected(null)}
          onGoTo={() => { setSelected(null); onScrollToDay(day.id) }}
          onSkip={() => change(a => ({ skipped: !a.skipped, done: false }))}
          onValidate={() => change(a => ({ done: !a.done, skipped: false }))} />
      )}
    </>
  )
}
