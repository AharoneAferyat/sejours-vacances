import { traite } from '../lib/ia.mjs'

// Le nom en « -background » donne jusqu'à 15 minutes à cette fonction. Elle n'agit que sur une demande déjà vérifiée et rangée.
export default async function handler(req) {
  const { id, cle } = await req.json().catch(() => ({}))
  await traite(id, { cle: String(cle || ''), attente: 90000, limite: 200000 })
}
