import { useEffect, useRef, useState } from 'react'
import { OPTIONS } from '../options'
import { loadUser } from '../firebase'
import { exemple } from '../utils/exemple'
import { aEviter, traduis } from '../utils/traduire'
import { videRegime } from '../utils/regime'

const dit = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0])

// Un menu ou un panneau en photo : l'IA le traduit, le site signale ce que la personne ne mange pas
export default function Traduire({ trip, moi, uid }) {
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
        <input ref={photo} type="file" accept="image/*,application/pdf" className="q9-cache" tabIndex={-1} aria-label="Photo à traduire" onChange={prend} />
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
            return <li key={i} className={non.length ? 'non' : undefined}><span><b>{l.traduit}</b><small lang="und">{l.original}</small>{non.map(x => <small key={x.nom} className="q9-attention">À éviter pour {x.nom} : {dit(x.quoi)}</small>)}</span>{l.prix && <strong>{l.prix}</strong>}</li>
          })}</ul>
          {menu && <p><small>{gens.length ? 'L\'IA devine les ingrédients et peut se tromper. En cas d\'allergie, demande toujours au serveur.' : 'Note tes allergies dans « Qui cuisine ? », au planning, et les plats à éviter seront signalés.'}</small></p>}
        </>}
      </div>
    </div></section>
  )
}
