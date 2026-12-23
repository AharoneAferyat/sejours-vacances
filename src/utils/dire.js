// Les questions et les messages du site, à la place des fenêtres grises du navigateur.
// `demander` attend la réponse : if (await demander('Supprimer ce jour ?')) …
let montre = null
export const branche = fn => { montre = fn; return () => { if (montre === fn) montre = null } }
export const avertir = (message, retour) => { montre?.({ message, retour, id: Date.now() + Math.random() }) }
export const demander = message => new Promise(reponse => { montre ? montre({ message, reponse }) : reponse(false) })

// Une suppression qu'on peut reprendre : annulable('Dépense supprimée', () => supprime(id))
// `useStore` compare les séjours avant et après, et sait remettre ce qui a disparu.
let reprise = null
export const brancheRetour = fn => { reprise = fn; return () => { if (reprise === fn) reprise = null } }
export const annulable = (message, action) => {
  const retour = reprise ? reprise(action) : void action()
  if (retour) avertir(message, retour)
}
