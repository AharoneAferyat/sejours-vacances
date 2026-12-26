// Le site existe en français et en anglais. Ce que le serveur écrit suit la langue choisie par la personne (users/{uid}.langue).
export const langueDe = v => (v === 'en' ? 'en' : 'fr')
export const jour = (d, l) => new Date(d + 'T12:00:00Z').toLocaleDateString(l === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

// Les demandes à l'IA restent écrites en français : seule sa réponse change de langue
const ANGLAIS = `

IMPORTANT, this replaces any instruction above about the language: the person reads English. Write every text value meant to be read (titles, names of the trip, descriptions, tips, tasks, items, summaries, answers) in simple, natural British English. Keep the JSON keys exactly as given. Keep in French, exactly as listed above, every value that must be chosen from a list (type, categorie, difficulte, pour, genre, contient, joursArrivee, and so on). Keep place names, station names and references as written.`
export const enLangue = (prompt, l) => (l === 'en' ? prompt + ANGLAIS : prompt)
