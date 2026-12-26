import { useState } from 'react'
import { genId } from '../utils'
import { demandeIA } from '../utils/demandeIA'
import { panneIA } from '../utils/erreursIA'
import { promptControle, trieControle, verifie } from '../utils/controle'
import { nomPage } from '../utils/question'
import { enLettres, cap } from '../utils/texte'

const lit = cle => { try { return JSON.parse(localStorage.getItem(cle)) || {} } catch { return {} } }

// Le contrôleur passe avant le départ. On accepte (le point entre dans « À faire ») ou on ignore.
// Gardé sur l'appareil : mes billets « pour moi » servent au contrôle, le groupe ne doit rien en voir.
export default function Controleur({ trip, moi, setTab, onChange }) {
  const cle = `q9_controle:${trip.id}:${moi}`
  const [vu, setVu] = useState(() => lit(cle)) // { passe, ia: [points], regles: [ids] }
  const [cours, setCours] = useState(false), [erreur, setErreur] = useState('')
  const pose = c => setVu(x => { const n = { ...x, ...c }; try { localStorage.setItem(cle, JSON.stringify(n)) } catch {} return n })
  const regles = new Set(vu.regles || []), points = [...verifie(trip, moi), ...(vu.ia || [])].filter(p => !regles.has(p.id))
  const regle = id => pose({ regles: [...regles, id].slice(-80) })

  const controle = async () => {
    setCours(true); setErreur('')
    try {
      const r = await demandeIA('gemini', { prompt: promptControle(trip, moi, verifie(trip, moi)), exemple: 'controle' }), l = r.ok && trieControle(r.data)
      if (l) pose({ passe: Date.now(), ia: l })
      else setErreur(panneIA(r.error))
    } catch { setErreur(panneIA('RESEAU')) }
    setCours(false)
  }
  const accepte = p => {
    onChange(t => ((t.taches || []).some(x => x.texte.toLowerCase() === p.tache.toLowerCase()) ? {} : { taches: [...(t.taches || []), { id: genId('tache'), texte: p.tache, vid: '', pour: '', fait: false }] }))
    regle(p.id)
  }
  const n = points.length
  return (
    <section className="q9-soleil" id="controleur"><div className="q9-in q9-duo q9-haut">
      <div>
        <h2>Contrôle avant départ</h2>
        <p>{n ? `${cap(n === 1 ? 'un' : enLettres(n))} point${n > 1 ? 's' : ''} à regarder.` : vu.passe ? 'Tout est en règle. Bon voyage !' : 'Rien ne manque dans ce que le site vérifie seul.'} {!vu.passe && 'L\'IA peut relire tout le séjour, pour trouver ce qui ne colle pas.'}</p>
        <button className="q9-btn q9-jaune" disabled={cours} onClick={controle}>{cours ? 'Le contrôleur passe…' : vu.passe ? 'Contrôler encore' : 'Appeler le contrôleur'}</button>
        <p className="q9-erreur" role="alert">{erreur}</p>
      </div>
      <div className="q9-carte" aria-live="polite">
        {n ? <ul className="q9-controle">{points.map(p => (
          <li key={p.id}><b>{p.titre}</b><p>{p.detail}</p>
            <div><button className="q9-btn" aria-label={`À faire : ${p.tache}`} onClick={() => accepte(p)}>Noter à faire</button><button className="q9-lien" onClick={() => setTab(p.page)}>Voir dans {nomPage(p.page)}</button><button className="q9-lien" aria-label={`Ignorer : ${p.titre}`} onClick={() => regle(p.id)}>Ignorer</button></div></li>
        ))}</ul> : <p className="q9-composte"><span aria-hidden="true">Contrôlé</span>{vu.passe ? 'Billet composté.' : 'Rien à signaler pour l\'instant.'}</p>}
        {(vu.ia || []).length > 0 && <small>L'IA peut se tromper : vérifie avant de changer une réservation.</small>}
      </div>
    </div></section>
  )
}
