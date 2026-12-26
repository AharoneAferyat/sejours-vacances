import { useEffect, useState } from 'react'
import Fenetre from '../components/Fenetre'
import { Coche } from '../components/Champs'
import { loadUser, saveUser } from '../firebase'
import { exemple } from '../utils/exemple'
import { avertir } from '../utils/dire'
import { propreRegime, REGIMES, videRegime } from '../utils/regime'

// Mes allergies et mes régimes : gardés dans mon compte, montrés au groupe seulement si je coche la case.
// `uid` vide : un voyageur sans compte, rempli par le groupe, donc visible par tous.
export default function Regime({ voyageur, uid, onSave, onClose }) {
  const enCompte = !!uid && !exemple.actif
  const [r, setR] = useState(voyageur.regime || { choix: [], autre: '' })
  const [montre, setMontre] = useState(!uid || !videRegime(voyageur.regime))
  const [pret, setPret] = useState(!enCompte), [occupe, setOccupe] = useState(false), [panne, setPanne] = useState(false)
  useEffect(() => {
    if (!enCompte) return
    let la = true
    // Sans réponse, on n'ouvre pas la fiche : enregistrer effacerait des allergies déjà notées
    loadUser(uid).then(u => { if (!la) return; if (u?.regime) setR(u.regime); setPret(true) }).catch(e => { console.warn('Régime :', e.code); if (la) setPanne(true) })
    return () => { la = false }
  }, [uid, enCompte])
  const bascule = id => setR(x => ({ ...x, choix: x.choix?.includes(id) ? x.choix.filter(c => c !== id) : [...(x.choix || []), id] }))
  const enregistre = async e => {
    e.preventDefault()
    const p = propreRegime(r)
    setOccupe(true)
    try { if (enCompte) await saveUser(uid, { regime: videRegime(p) ? null : p }) } catch (err) { console.warn('Régime :', err.code); setOccupe(false); return avertir("Ça n'a pas pu être enregistré. Réessaie.") }
    onSave(montre && !videRegime(p) ? p : null)
    onClose()
  }
  return (
    <Fenetre titre={uid ? 'Ce que tu ne manges pas' : `Ce que ${voyageur.name} ne mange pas`} onClose={onClose} fermer="Annuler">
      {panne && <p className="q9-erreur" role="alert">Impossible de lire ton compte. Vérifie ta connexion, puis rouvre cette fenêtre.</p>}
      <form onSubmit={enregistre}>
        <div className="q9-onglets petit" role="group" aria-label="Allergies et régimes">{REGIMES.map(([id, nom]) => <button type="button" key={id} disabled={!pret} aria-pressed={!!r.choix?.includes(id)} onClick={() => bascule(id)}>{nom}</button>)}</div>
        <div className="form-group"><label htmlFor="regime-autre">Autre chose ?</label><input id="regime-autre" maxLength={120} disabled={!pret} value={r.autre || ''} onChange={e => setR(x => ({ ...x, autre: e.target.value }))} placeholder="Pas de champignons" /></div>
        {uid ? <div className="form-group"><Coche on={montre} onChange={setMontre}>Le montrer aux voyageurs de ce séjour</Coche>
          <small>{montre ? 'Ce sera rappelé à ceux qui cuisinent.' : 'Toi seul le vois. Coche la case pour que ceux qui cuisinent le sachent.'}</small></div>
          : <p><small>Tout le groupe le verra. Demande d'abord l'accord de {voyageur.name}.</small></p>}
        <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={!pret || occupe}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}
