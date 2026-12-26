import { useEffect, useRef, useState } from 'react'
import { Choix, Coche } from '../components/Champs'
import { genId, getTodayStr } from '../utils'
import { demandeIA } from '../utils/demandeIA'
import { avertir } from '../utils/dire'
import { enDevise, enEuros, tauxDuJour } from '../utils/devises'
import { panneIA } from '../utils/erreursIA'
import { jourDe, promptDictee, trieDictee } from '../utils/dictee'
import { isThere, tripDates } from '../utils/presence'
import { enListe } from '../utils/repas'
import { cap, jourMois, jourNumero } from '../utils/texte'
import { ACTIVITY_TYPES } from '../data/defaults'

const Reconnaissance = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
const PANNES_MICRO = {
  'not-allowed': 'Le micro est bloqué. Autorise-le dans les réglages du navigateur, ou écris ta phrase.', 'service-not-allowed': 'La dictée est bloquée sur cet appareil. Écris ta phrase, ou sers-toi du micro de ton clavier.',
  network: 'La dictée demande du réseau. Écris ta phrase en attendant.', 'no-speech': 'Je n\'ai rien entendu. Réessaie plus près du micro.', 'audio-capture': 'Je ne trouve pas de micro. Écris ta phrase.',
}
const GENRES = { activite: 'Au planning', depense: 'Dans le budget', tache: 'À faire', course: 'Aux courses' }

// Dire ou écrire ce qu'on a prévu : l'IA range, la personne relit, puis ajoute
export default function Dicter({ trip, moi, lecteur, onActivite, onChange }) {
  const [texte, setTexte] = useState(''), [ecoute, setEcoute] = useState(false), [cours, setCours] = useState(false), [erreur, setErreur] = useState('')
  const [choses, setChoses] = useState(null) // ce que l'IA a compris, avec `non` pour ce qui est écarté
  const micro = useRef(null), dates = tripDates(trip), nom = id => (id === moi ? 'toi' : trip.voyageurs?.find(v => v.id === id)?.name)
  useEffect(() => () => micro.current?.abort(), [])

  const dicte = () => {
    if (ecoute) return micro.current?.stop()
    const r = new Reconnaissance(), avant = texte.trim()
    r.lang = 'fr-FR'; r.interimResults = true
    r.onresult = e => setTexte([avant, [...e.results].map(x => x[0].transcript).join('')].filter(Boolean).join(' ').slice(0, 500))
    r.onerror = e => e.error !== 'aborted' && setErreur(PANNES_MICRO[e.error] || 'La dictée n\'a pas marché. Écris ta phrase.')
    r.onend = () => setEcoute(false)
    micro.current = r; setErreur(''); setChoses(null)
    try { r.start(); setEcoute(true) } catch { setErreur('La dictée n\'a pas marché. Écris ta phrase.') }
  }
  const range = async e => {
    e.preventDefault()
    if (!texte.trim() || cours) return
    micro.current?.stop(); setErreur(''); setCours(true); setChoses(null)
    try {
      const r = await demandeIA('gemini', { prompt: promptDictee(trip, moi, texte.trim()), exemple: 'dictee' }), l = r.ok && trieDictee(r.data, trip, moi)
      if (l?.length) setChoses(l.map(c => ({ ...c, non: c.genre === 'activite' && lecteur })))
      else setErreur(l ? 'Je n\'ai rien trouvé à ranger. Essaie : « Resto samedi 20 h, 30 € chacun ».' : panneIA(r.error))
    } catch { setErreur(panneIA('RESEAU')) }
    setCours(false)
  }
  const change = (id, c) => setChoses(l => l.map(x => (x.id === id ? { ...x, ...c } : x)))
  const garde = (choses || []).filter(c => !c.non), sansJour = garde.some(c => c.genre === 'activite' && !c.date)

  const ajoute = async () => {
    if (sansJour) return avertir('Choisis le jour de chaque activité')
    setCours(true)
    // Une dépense en livres ou en yens : le taux du jour, comme dans le budget
    const taux = {}
    for (const c of garde.filter(x => x.genre === 'depense' && x.devise !== 'EUR')) taux[c.id] = (await tauxDuJour(c.devise, c.date || getTodayStr()))?.taux
    setCours(false)
    const rate = garde.find(c => c.id in taux && !(taux[c.id] > 0))
    if (rate) return avertir(`Je ne trouve pas le taux pour ${enDevise(rate.montant, rate.devise)}. Note cette dépense depuis le budget.`)
    garde.filter(c => c.genre === 'activite').forEach(c => onActivite(jourDe(trip, c.date).id, {
      id: genId('act'), title: cap(c.titre), subtitle: '', type: c.type, emoji: ACTIVITY_TYPES.find(a => a.id === c.type)?.emoji || '📌', difficulty: 'facile', startTime: c.heure, endTime: c.fin, lieu: c.lieu, price: c.prix ? String(c.prix) : '',
      desc: '', tip: '', gear: [], links: [], features: [], notes: [], done: false, _addToBudget: !!c.budget, _budgetType: 'common',
    }))
    const autres = garde.filter(c => c.genre !== 'activite')
    if (autres.length) onChange(t => {
      const de = g => autres.filter(c => c.genre === g), vus = new Set((t.courses || []).map(c => c.texte.toLowerCase()))
      const depenses = de('depense').map(c => {
        const jour = jourDe(t, c.date), autre = c.devise !== 'EUR'
        return { id: genId('exp'), label: cap(c.titre), amount: autre ? enEuros(c.montant, taux[c.id]) : c.montant, ...(autre && { devise: c.devise, montantDevise: c.montant, taux: taux[c.id] }), category: c.categorie, type: 'common', payerId: c.paye, participants: c.pour.length ? c.pour : (t.voyageurs || []).filter(v => isThere(v, c.date, t)).map(v => v.id), dayId: jour?.id || '', date: c.date, createdAt: Date.now() }
      })
      const courses = de('course').filter(c => !vus.has(c.titre.toLowerCase())).map(c => ({ id: genId('course'), texte: c.titre.slice(0, 60), pris: false }))
      const taches = de('tache').map(c => ({ id: genId('tache'), texte: cap(c.titre), vid: c.qui, pour: c.date, fait: false }))
      return { ...(depenses.length && { expenses: [...(t.expenses || []), ...depenses] }), ...(courses.length && { courses: [...(t.courses || []), ...courses] }), ...(taches.length && { taches: [...(t.taches || []), ...taches] }) }
    })
    avertir(garde.length === 1 ? 'C\'est rangé.' : `${garde.length} choses rangées.`)
    setChoses(null); setTexte('')
  }

  const dit = c => (c.genre === 'activite' ? [c.date && jourNumero(c.date), c.heure && (c.fin ? `de ${c.heure} à ${c.fin}` : `à ${c.heure}`), c.lieu, c.prix > 0 && `${enDevise(c.prix, 'EUR')} par personne`]
    : c.genre === 'depense' ? [enDevise(c.montant, c.devise), `payé par ${nom(c.paye)}`, c.pour.length ? `pour ${enListe(c.pour.map(nom))}` : 'pour le groupe', c.date && jourNumero(c.date)]
      : c.genre === 'tache' ? [c.qui ? `pour ${nom(c.qui)}` : 'personne pour l\'instant', c.date && `avant le ${jourMois(c.date)}`] : []).filter(Boolean).join(', ')

  return (
    <section className="q9-soleil" id="dicter"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Dis-le, c'est rangé</h2>
        <p>Une sortie, une dépense, une chose à acheter : une phrase suffit. L'IA la range au bon endroit, et tu relis avant d'ajouter.</p>
        {Reconnaissance && <button className="q9-btn q9-jaune" aria-pressed={ecoute} onClick={dicte}>{ecoute ? 'J\'écoute, touche pour finir' : 'Dicter'}</button>}
      </div>
      <div className="q9-carte">
        <form className="q9-envie" onSubmit={range}>
          <input aria-label="Ce qu'il faut ranger" value={texte} maxLength={500} onChange={e => setTexte(e.target.value)} placeholder="Resto samedi 20 h, 30 € chacun" />
          <button className="q9-btn q9-jaune" disabled={cours || !texte.trim()}>Ranger</button>
        </form>
        <p className="q9-erreur" role="alert">{erreur}</p>
        <div aria-live="polite">
          {cours && !choses && <p className="q9-vide-liste">Je cherche où le ranger…</p>}
          {choses && <>
            <ul className="q9-dictee">{choses.map(c => (
              <li key={c.id} className={c.non ? 'non' : undefined}>
                <Coche on={!c.non} onChange={on => (on && c.genre === 'activite' && lecteur ? avertir('L\'organisateur garde la main sur le programme.') : change(c.id, { non: !on }))}><b>{cap(c.titre)}</b><small>{[GENRES[c.genre], dit(c)].filter(Boolean).join(' : ')}</small></Coche>
                {!c.non && c.genre === 'activite' && !c.date && <div className="form-group"><label htmlFor={`dit-${c.id}`}>{c.hors ? 'Ce jour n\'est pas dans le séjour. Quel jour ?' : 'Quel jour ?'}</label><Choix id={`dit-${c.id}`} etiquette="Jour" value="" onChange={e => change(c.id, { date: e.target.value })}><option value="">Choisir un jour</option>{dates.map(d => <option key={d} value={d}>{jourNumero(d)}</option>)}</Choix></div>}
                {!c.non && c.genre === 'activite' && c.prix > 0 && <Coche on={!!c.budget} onChange={budget => change(c.id, { budget })}>Déjà payé par moi : l'ajouter au budget</Coche>}
              </li>
            ))}</ul>
            <button className="q9-btn q9-jaune" disabled={!garde.length || cours} onClick={ajoute}>Ajouter</button> <button className="q9-lien" onClick={() => setChoses(null)}>Annuler</button>
          </>}
        </div>
      </div>
    </div></section>
  )
}
