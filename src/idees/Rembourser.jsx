import { useEffect, useState } from 'react'
import Fenetre from '../components/Fenetre'
import { auth, loadUser, saveUser } from '../firebase'
import { avertir } from '../utils/dire'
import { bonIban, bonLien, colleIban, ecritIban, lienAvecSomme, siteDe, triPaiement } from '../utils/paiement'

const centimes = n => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
const copie = async (texte, dit) => { try { await navigator.clipboard.writeText(texte); avertir(dit) } catch { avertir(texte) } }

// Comment on me rembourse. Gardé dans mon compte, jamais dans le séjour : les autres voyageurs ne peuvent pas le lire.
export function MonPaiement({ uid, onClose }) {
  const [p, setP] = useState(null), [erreur, setErreur] = useState(''), [occupe, setOccupe] = useState(false)
  useEffect(() => { let la = true; loadUser(uid).then(u => la && setP({ lien: '', iban: '', nom: '', ...u?.paiement, ...(u?.paiement?.iban && { iban: ecritIban(u.paiement.iban) }) })).catch(() => la && setErreur('Impossible de lire ton compte. Vérifie ta connexion.')); return () => { la = false } }, [uid])
  const change = (k, v) => { setErreur(''); setP(x => ({ ...x, [k]: v })) }
  const enregistre = async e => {
    e.preventDefault()
    if (p.lien.trim() && !bonLien(p.lien)) return setErreur("Ce lien n'est pas complet. Copie-le depuis ton appli de paiement.")
    if (colleIban(p.iban) && !bonIban(p.iban)) return setErreur("Cet IBAN n'est pas bon : il manque un chiffre, ou deux sont inversés.")
    const propre = triPaiement(p), vide = !propre.lien && !propre.iban
    setOccupe(true)
    try { await saveUser(uid, { paiement: vide ? null : propre }); avertir(vide ? 'Tes coordonnées sont effacées.' : 'C\'est enregistré. Seul un ami qui te doit de l\'argent pourra les voir.'); onClose() }
    catch (err) { console.warn('Paiement :', err.code); setOccupe(false); setErreur("Ça n'a pas pu être enregistré. Réessaie.") }
  }
  return (
    <Fenetre titre="Comment te rembourser ?" onClose={onClose} fermer="Annuler">
      <p style={{ marginBottom: '1rem' }}>Remplis ce que tu veux. Seul un ami qui te doit de l'argent dans un séjour le voit, au moment de payer.</p>
      {p && <form onSubmit={enregistre}>
        <div className="form-group"><label htmlFor="paie-lien">Ton lien de paiement</label><input id="paie-lien" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={300} value={p.lien} onChange={e => change('lien', e.target.value)} placeholder="paypal.me/ton-nom" /><small>PayPal, Lydia, Revolut… Le lien se trouve dans l'appli.</small></div>
        <div className="form-group"><label htmlFor="paie-iban">Ou ton IBAN</label><input id="paie-iban" autoCapitalize="characters" autoComplete="off" maxLength={42} value={p.iban} onChange={e => change('iban', e.target.value)} placeholder="FR76 …" /></div>
        {colleIban(p.iban) && <div className="form-group"><label htmlFor="paie-nom">Le nom sur le compte</label><input id="paie-nom" maxLength={70} value={p.nom} onChange={e => change('nom', e.target.value)} placeholder="Prénom Nom" /></div>}
        <p className="q9-erreur" role="alert">{erreur}</p>
        <button className="q9-btn q9-jaune" style={{ width: '100%' }} disabled={occupe}>Enregistrer</button>
      </form>}
      {!p && <p role="status">{erreur || 'Un instant…'}</p>}
    </Fenetre>
  )
}

// La personne qui doit : le site vérifie la dette, puis donne le lien ou l'IBAN
export function Payer({ trip, dette, onRegle, onClose }) {
  const [r, setR] = useState(null), qui = dette.to.name, somme = dette.amount
  useEffect(() => {
    let la = true
    ;(async () => {
      try {
        const rep = await fetch('/.netlify/functions/paiement', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser.getIdToken()}` }, body: JSON.stringify({ sejour: trip.id, vers: dette.to.id }) })
        const d = await rep.json()
        if (la) setR(rep.ok ? { ...triPaiement(d), ok: true } : { erreur: true })
      } catch { if (la) setR({ erreur: true }) }
    })()
    return () => { la = false }
  }, [trip.id, dette.to.id])
  const rien = r?.ok && !r.lien && !r.iban
  const demande = async () => {
    const text = `Salut ${qui} ! Je te dois ${centimes(somme)} pour « ${trip.name} ». Note ton lien de paiement ou ton IBAN sur Wagon 9, dans Budget, « Comment me rembourser », et je te rembourse.`
    try { if (navigator.share) return await navigator.share({ text }) } catch (e) { if (e.name === 'AbortError') return }
    copie(text, `Message copié. Colle-le à ${qui} où tu veux.`)
  }
  return (
    <Fenetre titre={`Rembourser ${qui}`} onClose={onClose}>
      <p className="q9-a-payer">{centimes(somme)}</p>
      {!r && <p role="status">Je cherche ses coordonnées…</p>}
      {r?.erreur && <p role="alert">Je n'arrive pas à lire ses coordonnées pour l'instant. Demande-lui directement, puis touche « C'est réglé ».</p>}
      {rien && <><p>{qui} n'a pas encore noté comment se faire rembourser.</p><button className="q9-btn" onClick={demande}>Lui demander</button></>}
      {r?.lien && <><a className="q9-btn q9-jaune q9-payer" href={lienAvecSomme(r.lien, somme)} target="_blank" rel="noreferrer">Payer sur {siteDe(r.lien)}</a><small className="q9-payer-lien">{lienAvecSomme(r.lien, somme)}</small></>}
      {r?.iban && <div className="q9-iban"><b>Par virement</b><p>{ecritIban(r.iban)}</p>{r.nom && <p>{r.nom}</p>}
        <div className="q9-actions"><button className="q9-btn" onClick={() => copie(r.iban, 'IBAN copié')}>Copier l'IBAN</button><button className="q9-btn" onClick={() => copie(somme.toFixed(2).replace('.', ','), 'Somme copiée')}>Copier la somme</button></div></div>}
      {(r?.lien || r?.iban) && <p className="q9-note">Vérifie le nom avant d'envoyer. Wagon 9 ne touche jamais à l'argent.</p>}
      {r && <div className="form-group" style={{ marginTop: '1rem' }}><button className="q9-btn" style={{ width: '100%' }} onClick={() => { onRegle(); onClose() }}>C'est payé</button></div>}
    </Fenetre>
  )
}
