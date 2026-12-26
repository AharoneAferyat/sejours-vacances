import { demandeIA } from './demandeIA'
import { panneIA } from './erreursIA'

const ERREURS = {
  RESEAU: 'Il faut du réseau pour lire le ticket. Tu peux écrire la dépense toi-même.',
  PAS_UN_TICKET: "Je ne vois pas de total sur cette photo. Reprends-la bien à plat, avec le bas du ticket, ou écris le montant.",
  FICHIER: 'Ce fichier ne passe pas. Essaie avec une photo ou un PDF.', TROP_LOURD: 'Cette photo est trop lourde. Reprends-la en plus petit.',
}

// Lit une addition ou un ticket de caisse. Rien n'est enregistré : la personne vérifie d'abord.
export async function lisTicket(file, { debut, fin }) {
  const { prepareFichier } = await import('./importSejour')
  const { type, data } = await prepareFichier(file)
  const r = await demandeIA('import', { ticket: true, debut, fin, fichiers: [{ type, data }], exemple: 'ticket' })
  if (!r.ok) throw new Error(ERREURS[r.error] || panneIA(r.error))
  return r.ticket
}
