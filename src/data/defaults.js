// Valeurs par défaut pour une NOUVELLE valise (vide)
export const VALISE0 = []

// Valeurs par défaut pour un NOUVEAU sac à dos (vide)
export const SAC0 = []

// Types d'activités disponibles dans le formulaire
export const ACTIVITY_TYPES = [
  { id: 'rando', label: 'Randonnée', emoji: '🥾' },
  { id: 'voyage', label: 'Voyage / Transport', emoji: '🚄' },
  { id: 'lac', label: 'Lac', emoji: '🏞' },
  { id: 'cascade', label: 'Cascade', emoji: '🌊' },
  { id: 'repas', label: 'Repas', emoji: '🍽' },
  { id: 'visite', label: 'Visite', emoji: '🗺' },
  { id: 'sport', label: 'Sport / Activité', emoji: '⛷' },
  { id: 'repos', label: 'Repos', emoji: '😴' },
  { id: 'autre', label: 'Autre', emoji: '📌' },
]

export const DIFFICULTY = [
  { id: 'facile', label: 'Facile', color: '#E1F5EE', textColor: '#0F6E56' },
  { id: 'moyen', label: 'Intermédiaire', color: '#FAEEDA', textColor: '#BA7517' },
  { id: 'sportif', label: 'Sportif', color: '#FCEBEB', textColor: '#A32D2D' },
  { id: 'repos', label: 'Repos', color: '#E6F1FB', textColor: '#185FA5' },
]

export const EMOJIS = [
  '🥾','💧','🏔','🌊','🏞','🦌','🌸','😴','🚄','🗺',
  '🍽','⛷','🏊','🚌','🎒','📸','🌅','🏕','🦅','🌿',
  '⛰','🏰','🛶','🚵','🧗','🌺','🦋','🐻','🦔','🌙',
]

// L'IA écrit « randonnée » ou « culture » : on ramène aux types du site, sinon la météo et le bilan ne reconnaissent pas l'activité
export const typeDe = t => {
  const v = (t || '').toLowerCase()
  if (ACTIVITY_TYPES.some(a => a.id === v)) return v
  return /rando|trek|marche|sentier|hik|walk|trail/.test(v) ? 'rando' : /sport|activit/.test(v) ? 'sport' : /cultur|visite|mus[ée]e|visit|museum|sightsee/.test(v) ? 'visite' : /repas|resto|restaurant|meal|lunch|dinner|breakfast/.test(v) ? 'repas' : /repos|d[ée]tente|spa|rest\b|relax/.test(v) ? 'repos' : 'autre'
}
