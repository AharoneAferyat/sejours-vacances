// Les questions et les messages du site, à la place des fenêtres grises du navigateur.
// `demander` attend la réponse : if (await demander('Supprimer ce jour ?')) …
let montre = null
export const branche = fn => { montre = fn; return () => { if (montre === fn) montre = null } }
export const avertir = message => { montre?.({ message, id: Date.now() + Math.random() }) }
export const demander = message => new Promise(reponse => { montre ? montre({ message, reponse }) : reponse(false) })
