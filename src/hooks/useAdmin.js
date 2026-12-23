import { useCallback, useEffect, useRef, useState } from 'react'
import { deleteTripCloud, removeMember, saveTrip, subscribeToTrips, tripContent } from '../firebase'
import { merge3 } from '../utils/merge'
import { retire } from '../utils/voyageurs'
import { avertir } from '../utils/dire'
import { fixTrip } from './useStore'

// Un administrateur ne lit pas les parties privées : ce qu'il note va dans le séjour, visible par le groupe
const visible = c => ({
  ...c,
  ...(c.resas && { resas: c.resas.map(({ prive, ...r }) => r) }),
  ...(c.courses && { courses: c.courses.map(({ prive, ...x }) => x) }),
  ...(c.infoBlocks && { infoBlocks: c.infoBlocks.map(({ prive, ...b }) => b) }),
})

// Mode admin : les séjours d'une autre personne, suivis en direct, et enregistrés comme les siens (sans rien écraser)
export function useAdmin(onFini) {
  const [ouvert, setOuvert] = useState(null) // { uid, email, nom, tripId }
  const [trips, setTrips] = useState([])
  const vus = useRef([]), recus = useRef(new Map()), envoi = useRef(Promise.resolve()), attente = useRef(new Map())
  const montre = l => { vus.current = l; setTrips(l) }

  const uid = ouvert?.uid
  useEffect(() => {
    if (!uid) return
    recus.current = new Map(); montre([])
    return subscribeToTrips(uid, docs => {
      const l = docs.map(d => {
        const frais = fixTrip(d), ici = vus.current.find(t => t.id === d.id)
        return ici && attente.current.get(d.id) ? { ...frais, ...merge3(tripContent(recus.current.get(d.id)), tripContent(ici), tripContent(frais)) } : frais
      }).sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))
      recus.current = new Map(docs.map(d => [d.id, fixTrip(d)]))
      montre(l)
      setOuvert(o => (o && !l.some(t => t.id === o.tripId) ? (l.length ? { ...o, tripId: l[0].id } : (onFini(), null)) : o))
    }, e => { console.warn('Mode admin :', e.code); avertir('Impossible de charger les séjours de cette personne.'); setOuvert(null) })
  }, [uid])

  const modifie = useCallback((tripId, changes) => {
    const t = vus.current.find(x => x.id === tripId)
    if (!t) return
    const { monBudget, ...voulu } = visible(typeof changes === 'function' ? changes(t) : changes)
    if (monBudget !== undefined) voulu.budget = monBudget
    montre(vus.current.map(x => (x.id === tripId ? { ...x, ...voulu } : x)))
    attente.current.set(tripId, (attente.current.get(tripId) || 0) + 1)
    envoi.current = envoi.current.then(async () => {
      const base = recus.current.get(tripId), ici = vus.current.find(x => x.id === tripId)
      if (!base || !ici) return
      const fait = await saveTrip(tripId, base, ici, fixTrip, Date.now())
      if (fait) recus.current.set(tripId, { ...recus.current.get(tripId), ...fait, id: tripId })
    }).catch(e => {
      console.warn('Mode admin :', e.code || e)
      avertir("Ce changement n'a pas été enregistré. Vérifie ta connexion et réessaie.")
      const vrai = recus.current.get(tripId)
      if (vrai) montre(vus.current.map(x => (x.id === tripId ? vrai : x)))
    }).finally(() => attente.current.set(tripId, attente.current.get(tripId) - 1))
  }, [])

  // Son séjour à lui : effacé pour tous. Celui d'un autre : il en est retiré.
  const supprime = async tripId => {
    const t = vus.current.find(x => x.id === tripId)
    try {
      if (t.ownerUid === uid) await deleteTripCloud(tripId, uid)
      else {
        const v = t.voyageurs?.find(x => x.uid === uid)
        if (v) { modifie(tripId, x => retire(x, v.id)); await envoi.current }
        await removeMember(tripId, uid)
      }
    } catch (e) { console.warn('Mode admin :', e.code); avertir("Ça n'a pas marché. Réessaie dans un instant.") }
  }

  const trip = trips.find(t => t.id === ouvert?.tripId) || null
  return { actif: !!ouvert, uid, email: ouvert?.email, nom: ouvert?.nom, trips, trip, modifie, supprime, ouvre: setOuvert, choisit: tripId => setOuvert(o => ({ ...o, tripId })), quitte: () => setOuvert(null) }
}
