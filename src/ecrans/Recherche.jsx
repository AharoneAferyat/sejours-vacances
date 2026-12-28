import { SOL, bagagesDe, contenu, nomDuBagage } from '../utils/bagages'
import { useState, useMemo } from 'react'
import { Fenetre, Icon } from './Elements'
import { rangeResas } from '../utils/sejour'
import { nomMoment, cuisiniers, nomSens } from './Organisation'
import { simplifie, jourCourt, prix, enListe } from '../utils/base'
import { avertir } from '../utils/dire'
import { messagesDe } from '../utils/actions'

// « Chercher dans tout le séjour » : tout se passe sur l'appareil, sans l'IA, même sans réseau.
// On ne trouve que ce que la personne voit déjà dans les écrans.

// ─── cherche ────────────────────────────────────────────────────────────

const court = (t, n = 110) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t)

function tout(trip, moi) {
  const gens = trip.voyageurs || [], nom = id => gens.find(v => v.id === id)?.name || '', mien = trip.voyageurData?.[moi] || {}
  const etapes = trip.destinations?.length ? trip.destinations : [trip]
  const l = []
  const pose = (groupe, tab, id, titre, detail, plus = {}, ...caches) => titre && l.push({ cle: `${groupe}-${id}`, groupe, tab, id, titre: String(titre), detail: detail || '', ...plus, foin: simplifie([titre, detail, ...caches].filter(Boolean).join(' ')) })
  etapes.forEach((e, i) => {
    if (e.accommodation) pose('Infos', 'infos', `logement${i}`, e.accommodation, 'Le logement', { copie: e.accommodation, etape: i }, 'hôtel adresse', e.accommodationPhone, etapes.length > 1 && e.name)
    if (e.accommodationPhone) pose('Infos', 'infos', `tel${i}`, e.accommodationPhone, 'Téléphone du logement', { copie: e.accommodationPhone, etape: i })
    ;(e.days || []).forEach(d => (d.activities || []).forEach(a => pose('Planning', 'planning', a.id, a.title, [d.date && jourCourt(d.date), a.startTime, a.lieu, a.pour && a.pour !== moi && `pour ${nom(a.pour)}`].filter(Boolean).join(', '), { jour: d.id, pour: a.pour, ...(a.lieu && { copie: a.lieu }) },
      a.subtitle, a.desc, a.tip, ...(a.gear || []), ...messagesDe(a, trip).map(n => n.texte))))
  })
  rangeResas(trip.resas || []).forEach(r => pose('Billets', 'infos', r.id, r.titre, [r.ref, r.date && jourCourt(r.date), r.heure, r.place, r.lieu].filter(Boolean).join(', '), { copie: r.ref || r.lieu }, r.ligne, r.note, 'billet réservation référence'))
  ;(trip.infoBlocks || []).forEach(b => pose('Infos', 'infos', b.id, b.title, '', { texte: (b.content || '').replace(/\*\*/g, '') }, b.content))
  ;[...(trip.expenses || []).filter(e => !e.settled), ...(mien.depenses || [])].forEach(e => pose('Budget', 'budget', e.id, e.label, [prix(parseFloat(e.amount) || 0), e.type === 'perso' ? 'pour toi seul' : nom(e.payerId) && `payé par ${nom(e.payerId)}`, e.date && jourCourt(e.date)].filter(Boolean).join(', ')))
  const bagages = bagagesDe(mien)
  bagages.forEach(b => contenu(mien, b.id).forEach(i => pose('Bagages', 'bagages', i.id, i.text, `${nomDuBagage(bagages, b)}, ${i.done ? 'déjà prêt' : 'à mettre'}`)))
  contenu(mien, SOL).forEach(i => pose('Bagages', 'bagages', i.id, i.text, 'Par terre, à ranger dans un bagage'))
  ;(trip.partage || []).forEach(o => pose('Bagages', 'bagages', o.id, o.text, nom(o.vid) ? `Pour le groupe, ${o.vid === moi ? 'tu l\'apportes' : `${nom(o.vid)} l'apporte`}` : 'Pour le groupe, personne pour l\'instant'))
  ;(trip.courses || []).forEach(c => pose('Bagages', 'bagages', c.id, c.texte, c.pris ? 'Dans les courses, déjà pris' : 'Dans les courses, à acheter'))
  ;(trip.repas || []).forEach(r => pose('Repas', 'planning', r.id, r.plat || 'Repas à décider', [nomMoment(r), enListe(cuisiniers(trip, r, moi)) && `par ${enListe(cuisiniers(trip, r, moi))}`].filter(Boolean).join(', '), {}, r.ingredients, 'repas cuisine dîner'))
  ;(trip.envies || []).forEach(e => pose('Envies', 'planning', e.id, e.titre, nom(e.de) && (e.de === moi ? 'Ton idée, sans date' : `L'idée de ${nom(e.de)}, sans date`), {}, 'envie idée sortie'))
  ;(trip.voitures || []).forEach(v => pose('Voitures', 'infos', v.id, v.vid === moi ? 'Ta voiture' : `La voiture de ${nom(v.vid)}`, [nomSens(v.sens), v.date && jourCourt(v.date), v.heure, v.lieu].filter(Boolean).join(', '), v.lieu ? { copie: v.lieu } : {}, ...(v.passagers || []).flatMap(p => [nom(p.vid), p.ou]), 'covoiturage'))
  ;(trip.corvees?.tours || []).forEach(t => pose('Corvées', 'planning', t.id, trip.corvees.liste?.find(c => c.id === t.corvee)?.nom, [t.vid === moi ? 'Toi' : nom(t.vid), jourCourt(t.date)].filter(Boolean).join(', '), {}, 'corvée'))
  ;(trip.taches || []).forEach(t => pose('À faire', 'dashboard', t.id, t.texte, t.vid === 'chacun' ? 'Chacun doit le faire' : nom(t.vid)))
  return l
}

// Le bout de texte autour du mot trouvé
function extrait(texte, mots) {
  const lignes = texte.split('\n').map(x => x.trim()).filter(Boolean)
  return court(lignes.find(x => mots.some(m => simplifie(x).includes(m))) || lignes[0] || '')
}

export function cherche(trip, moi, question, max = 30) {
  const mots = simplifie(question).split(/\s+/).filter(Boolean)
  if (mots.join('').length < 2) return []
  const note = x => { const t = simplifie(x.titre); return (t.startsWith(mots[0]) ? 0 : mots.every(m => t.includes(m)) ? 1 : 2) }
  return tout(trip, moi).filter(x => mots.every(m => x.foin.includes(m))).map((x, i) => [note(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, max)
    .map(([, , x]) => ({ ...x, detail: x.texte ? extrait(x.texte, mots) : court(x.detail) }))
}

// ─── Recherche ─────────────────────────────────────────────────────────

const ICONES = { Planning: 'planning', Billets: 'carnet', Infos: 'infos', Budget: 'budget', Bagages: 'valise', 'À faire': 'valide' }

export function Recherche({ trip, moi, onAller, onClose }) {
  const [texte, setTexte] = useState('')
  const trouves = useMemo(() => cherche(trip, moi, texte), [trip, moi, texte]), assez = texte.replace(/\s/g, '').length > 1
  const copie = async x => { try { await navigator.clipboard.writeText(x.copie); avertir(`Copié : ${x.copie}`) } catch { avertir(x.copie) } }
  return (
    <Fenetre titre="Chercher dans le séjour" onClose={onClose}>
      <form role="search" className="q9-fouille" onSubmit={e => { e.preventDefault(); if (trouves[0]) onAller(trouves[0]) }}>
        <input name="q9-que-cherches" className="q9-champ" type="search" autoFocus enterKeyHint="search" autoComplete="off" maxLength={60} aria-label="Ce que tu cherches" placeholder="Train, wifi, adresse…" value={texte} onChange={e => setTexte(e.target.value)} />
      </form>
      <p className="q9-fouille-dit" role="status">{!assez ? 'Programme, billets, adresses, dépenses, bagages : tout y est, même sans réseau.' : !trouves.length ? `Rien ne contient « ${texte.trim()} ». Essaie un mot plus court.` : trouves.length === 1 ? 'Un résultat' : `${trouves.length === 30 ? 'Les 30 premiers' : trouves.length} résultats`}</p>
      {trouves.length > 0 && <ul className="q9-trouves">
        {trouves.map(x => (
          <li key={x.cle}>
            <button onClick={() => onAller(x)}><Icon name={ICONES[x.groupe]} size={22} /><span><b>{x.titre}</b><small>{[x.groupe, x.detail].filter(Boolean).join(' : ')}</small></span></button>
            {x.copie && <button className="q9-lien" onClick={() => copie(x)} aria-label={`Copier ${x.copie}`}>Copier</button>}
          </li>
        ))}
      </ul>}
    </Fenetre>
  )
}
