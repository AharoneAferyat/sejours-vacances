import { useState } from 'react'
import { genId, getTodayStr } from '../utils'
import { demandeIA } from '../utils/demandeIA'
import { annulable } from '../utils/dire'
import { panneIA } from '../utils/erreursIA'
import { datesOf } from '../utils/presence'
import { conseilsDe, promptBagages, trieConseils } from '../utils/conseilsBagages'
import { useMeteo } from './MeteoValise'

const OU = { valise: 'dans la valise', sac: 'dans le sac à dos' }
const nouvelle = (a, liste) => ({ id: genId(liste === 'sac' ? 'si' : 'vi'), text: a.text, done: false, qty: a.qty || 1, category: a.category || 'autre' })
const range = (v, liste, l) => ({ ...v, [liste]: [...(v[liste] || []), ...l.map(a => nouvelle(a, liste))] })

function Idees({ conseils, listes, onChange, encore }) {
  const restent = listes.filter(k => conseils[k].length)
  const tout = v => restent.reduce((x, k) => range(x, k, conseils[k]), v)
  const refuse = v => ({ ...v, conseils: { ...v.conseils, refus: [...new Set([...(v.conseils?.refus || []), ...restent.flatMap(k => conseils[k].map(a => a.text))])].slice(-80) } })
  return <>
    {restent.map(k => (
      <div key={k}>
        {listes.length > 1 && <p className="q9-conseil-ou"><b>À mettre {OU[k]}</b></p>}
        <div className="q9-idees">{conseils[k].map(a => <button key={a.text} onClick={() => onChange(v => range(v, k, [a]))}>+ {a.text}{a.qty > 1 && ` × ${a.qty}`}</button>)}</div>
      </div>
    ))}
    <div className="q9-actions">
      <button className="q9-btn q9-jaune" onClick={() => annulable('Affaires ajoutées', () => onChange(tout))}>Tout ajouter</button>
      <button className="q9-lien" onClick={() => annulable("C'est noté", () => onChange(refuse))}>Pas besoin</button>
      {encore && <button className="q9-lien" onClick={encore}>D'autres idées</button>}
    </div>
  </>
}

// Dans la carte de la valise : l'IA regarde le séjour et propose. Rien n'entre dans les listes sans un appui, et rien n'est coché.
export default function ConseilsBagages({ trip, vid, autre, onChange }) {
  const [cours, setCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [rien, setRien] = useState(false)
  const { conseil } = useMeteo(trip, vid)
  const v = trip.voyageurs?.find(x => x.id === vid), fin = v && datesOf(v, trip).at(-1)
  if (trip.closed || (fin && fin < getTodayStr())) return null

  const conseils = conseilsDe(trip, vid), reste = conseils ? conseils.valise.length + conseils.sac.length : 0
  const demande = async () => {
    if (cours) return
    setErreur(''); setRien(false); setCours(true)
    const propose = [...(conseil?.manque || []), ...(conseils?.valise || []), ...(conseils?.sac || [])].map(a => a.text)
    try {
      const r = await demandeIA('gemini', { prompt: promptBagages(trip, vid, { meteo: conseil?.phrase, propose, ami: !!autre }), exemple: 'bagages' }), lu = r.ok && trieConseils(r.data, trip, vid, propose)
      if (!lu) setErreur(panneIA(r.error))
      else {
        // Ce qui attendait encore une réponse reste proposé, à côté des nouvelles idées
        onChange(x => ({ ...x, conseils: { ...x.conseils, valise: [...(conseils?.valise || []), ...lu.valise], sac: [...(conseils?.sac || []), ...lu.sac] } }))
        setRien(!lu.valise.length && !lu.sac.length)
      }
    } catch { setErreur(panneIA('RESEAU')) }
    setCours(false)
  }
  return (
    <div className="q9-meteo-valise q9-conseils">
      <h3>{reste ? "L'IA te conseille aussi" : 'Rien oublié ?'}</h3>
      <div aria-live="polite">
        {cours ? <p className="q9-cherche-ia">Je regarde le programme, le lieu et la saison</p>
          : rien ? <p>Rien à ajouter : les bagages couvrent déjà ce séjour.</p>
            : !reste && <p>{conseils ? 'Toutes les idées sont rangées. Le programme a changé ? Redemande.' : `L'IA regarde le programme, le lieu et la saison, puis dit quoi mettre dans la valise et le sac${autre ? ` de ${autre}` : ''}.`}</p>}
      </div>
      {!cours && reste > 0 && <Idees conseils={conseils} listes={['valise', 'sac']} onChange={onChange} encore={demande} />}
      {!cours && !reste && <div className="q9-actions"><button className="q9-btn q9-jaune" onClick={demande}>{conseils ? 'Redemander' : 'Demander des idées'}</button></div>}
      <p className="q9-erreur" role="alert">{erreur}</p>
    </div>
  )
}

// Dans la carte du sac : seulement ce qui va dans le sac
export function ConseilsSac({ trip, vid, onChange }) {
  const conseils = conseilsDe(trip, vid), v = trip.voyageurs?.find(x => x.id === vid), fin = v && datesOf(v, trip).at(-1)
  if (!conseils?.sac.length || trip.closed || (fin && fin < getTodayStr())) return null
  return <div className="q9-meteo-valise q9-conseils"><h3>L'IA te conseille aussi</h3><Idees conseils={conseils} listes={['sac']} onChange={onChange} /></div>
}
