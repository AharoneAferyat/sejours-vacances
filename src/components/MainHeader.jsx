import { useState, useEffect } from 'react'
import { useVisitPhotos, visitPhoto } from '../utils/photos'


// Photos spécifiques par destination (vraie photo de l'endroit)
const DEST_PHOTOS = {
  // France
  'paris':'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1600&q=80&fit=crop',
  'lyon':'https://images.unsplash.com/photo-1524484485831-a92ffc0de03f?w=1600&q=80&fit=crop',
  'marseille':'https://images.unsplash.com/photo-1589254065878-42c9da997008?w=1600&q=80&fit=crop',
  'toulouse':'https://images.unsplash.com/photo-1582764885765-f32ce06c7585?w=1600&q=80&fit=crop',
  'bordeaux':'https://images.unsplash.com/photo-1593352216840-1aee13f45818?w=1600&q=80&fit=crop',
  'nice':'https://images.unsplash.com/photo-1491166617655-0723a0999cfc?w=1600&q=80&fit=crop',
  'strasbourg':'https://images.unsplash.com/photo-1608026043972-0a1c08e6e787?w=1600&q=80&fit=crop',
  'montpellier':'https://images.unsplash.com/photo-1592318474000-1b22ff26e1f3?w=1600&q=80&fit=crop',
  'nantes':'https://images.unsplash.com/photo-1605627079912-97c3810a11a4?w=1600&q=80&fit=crop',
  'lille':'https://images.unsplash.com/photo-1577168519532-3d05e7c78d8e?w=1600&q=80&fit=crop',
  'grenoble':'https://images.unsplash.com/photo-1583425423320-1a6b1a2a5d30?w=1600&q=80&fit=crop',
  'annecy':'https://images.unsplash.com/photo-1609250353656-0b3e8201da88?w=1600&q=80&fit=crop',
  'chamonix':'https://images.unsplash.com/photo-1522926193341-e9ffd686c60f?w=1600&q=80&fit=crop',
  'corse':'https://images.unsplash.com/photo-1560703650-ef3e0f254ae0?w=1600&q=80&fit=crop',
  'biarritz':'https://images.unsplash.com/photo-1598978483038-02df04aba437?w=1600&q=80&fit=crop',
  'avignon':'https://images.unsplash.com/photo-1588172028879-25a13e1e9ef8?w=1600&q=80&fit=crop',
  'bretagne':'https://images.unsplash.com/photo-1559128010-7c1ad6e1b6a5?w=1600&q=80&fit=crop',
  // Europe
  'barcelone':'https://images.unsplash.com/photo-1583422409516-2895a77efed6?w=1600&q=80&fit=crop',
  'barcelona':'https://images.unsplash.com/photo-1583422409516-2895a77efed6?w=1600&q=80&fit=crop',
  'londres':'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1600&q=80&fit=crop',
  'london':'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1600&q=80&fit=crop',
  'amsterdam':'https://images.unsplash.com/photo-1534351590666-13e3e96b5017?w=1600&q=80&fit=crop',
  'rome':'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=1600&q=80&fit=crop',
  'roma':'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=1600&q=80&fit=crop',
  'berlin':'https://images.unsplash.com/photo-1560969184-10fe8719e047?w=1600&q=80&fit=crop',
  'madrid':'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=1600&q=80&fit=crop',
  'lisbonne':'https://images.unsplash.com/photo-1588168333986-5078d3ae3976?w=1600&q=80&fit=crop',
  'venise':'https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?w=1600&q=80&fit=crop',
  'prague':'https://images.unsplash.com/photo-1541849546-216549ae216d?w=1600&q=80&fit=crop',
  'vienne':'https://images.unsplash.com/photo-1516550893923-42d28e5677af?w=1600&q=80&fit=crop',
  'athènes':'https://images.unsplash.com/photo-1555993539-1732b0258235?w=1600&q=80&fit=crop',
  'dublin':'https://images.unsplash.com/photo-1549918864-48ac978761a4?w=1600&q=80&fit=crop',
  'zurich':'https://images.unsplash.com/photo-1515488764276-beab0607c7ca?w=1600&q=80&fit=crop',
  'istanbul':'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=1600&q=80&fit=crop',
  'santorini':'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1600&q=80&fit=crop',
  'santorin':'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1600&q=80&fit=crop',
  'dubrovnik':'https://images.unsplash.com/photo-1555990793-da11153b2473?w=1600&q=80&fit=crop',
  'bruxelles':'https://images.unsplash.com/photo-1559113202-c916b8e44373?w=1600&q=80&fit=crop',
  // Monde
  'new york':'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=1600&q=80&fit=crop',
  'tokyo':'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1600&q=80&fit=crop',
  'dubai':'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1600&q=80&fit=crop',
  'bali':'https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1600&q=80&fit=crop',
  'marrakech':'https://images.unsplash.com/photo-1597211833712-5e41faa202ea?w=1600&q=80&fit=crop',
  'maroc':'https://images.unsplash.com/photo-1597211833712-5e41faa202ea?w=1600&q=80&fit=crop',
  'islande':'https://images.unsplash.com/photo-1504829857797-ddff29c27927?w=1600&q=80&fit=crop',
  'norvège':'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?w=1600&q=80&fit=crop',
  'canada':'https://images.unsplash.com/photo-1503614472-8c93d56e92ce?w=1600&q=80&fit=crop',
  'japon':'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1600&q=80&fit=crop',
  'grèce':'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1600&q=80&fit=crop',
  'thailande':'https://images.unsplash.com/photo-1552465011-b4e21bf6e79a?w=1600&q=80&fit=crop',
  'mexique':'https://images.unsplash.com/photo-1518638150340-f706e86654de?w=1600&q=80&fit=crop',
  'egypte':'https://images.unsplash.com/photo-1539768942893-daf53e448371?w=1600&q=80&fit=crop',
}

// Fallback par type si la destination exacte n'est pas trouvée
const TYPE_PHOTOS = {
  mountain: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1600&q=80&fit=crop',
  beach:    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1600&q=80&fit=crop',
  city:     'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1600&q=80&fit=crop',
  forest:   'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1600&q=80&fit=crop',
  lake:     'https://images.unsplash.com/photo-1439066615861-d1af74d74000?w=1600&q=80&fit=crop',
  admin:    'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1600&q=80&fit=crop',
  default:  'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1600&q=80&fit=crop',
}

function getPhoto(name='', dest='') {
  const t = (name + ' ' + dest).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  
  // 1. Chercher une correspondance exacte dans le mapping
  for (const [key, url] of Object.entries(DEST_PHOTOS)) {
    const k = key.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    if (t.includes(k)) return url
  }
  
  // 2. Fallback par type de paysage
  if (/mont|alp|ski|neige|glacier|pyren|sommet|altitude|col |trek/.test(t)) return TYPE_PHOTOS.mountain
  if (/mer|ocean|plage|cote|beach|sea|surf|ile |island/.test(t)) return TYPE_PHOTOS.beach
  if (/foret|bois|nature|campagne|parc|arbre|jungle/.test(t)) return TYPE_PHOTOS.forest
  if (/lac|riviere|cascade|gorge|canyon/.test(t)) return TYPE_PHOTOS.lake
  if (/ville|city|urban|centre/.test(t)) return TYPE_PHOTOS.city
  
  // 3. Défaut
  return TYPE_PHOTOS.default
}

function getBg() {
  const h = new Date().getHours(), m = new Date().getMonth()
  const su=m>=5&&m<=8, wi=m===11||m<=1, sp=m>=2&&m<=4
  if(h<5)  return wi?'linear-gradient(160deg,#0a0a1a,#0d1b3e,#1a0a2e)':'linear-gradient(160deg,#070714,#0d1533,#0a0d1f)'
  if(h<7)  return su?'linear-gradient(160deg,#1a1535,#8b3a62,#e8852f)':sp?'linear-gradient(160deg,#1a1040,#6b2d6b,#d4722a)':wi?'linear-gradient(160deg,#1a1030,#3d1c5e,#7a3b1e)':'linear-gradient(160deg,#1a1030,#5c2d6b,#c4622a)'
  if(h<12) return su?'linear-gradient(160deg,#1a3a6e,#1e6bb5,#38a0d4)':sp?'linear-gradient(160deg,#1a4a2e,#2d7a4f,#4aab72)':wi?'linear-gradient(160deg,#1e3a5f,#2d5986,#4a7fa8)':'linear-gradient(160deg,#2a3a50,#3d5a78,#5a7fa0)'
  if(h<17) return su?'linear-gradient(160deg,#0a3a7a,#0f5eb5,#0a4a8a)':sp?'linear-gradient(160deg,#0f4a2a,#1a7a45,#0d5e38)':wi?'linear-gradient(160deg,#1c3550,#2a5478,#1e3a5f)':'linear-gradient(160deg,#1e2e45,#2d4a6a,#1a3050)'
  if(h<20) return su?'linear-gradient(160deg,#1a1a0a,#8b4a0a,#d4820a)':sp?'linear-gradient(160deg,#1a2a0a,#5a7a1a,#c4a020)':wi?'linear-gradient(160deg,#2a1a0a,#6b3a0f,#a05a1a)':'linear-gradient(160deg,#1a1208,#5a3010,#9a5818)'
  return su?'linear-gradient(160deg,#0a0a20,#1a1245,#2d0d30)':wi?'linear-gradient(160deg,#0d0d25,#1a1040,#2a0a3a)':'linear-gradient(160deg,#0d0d22,#18103c,#260c2e)'
}

export default function MainHeader({ uid, trips, activeTrip, onSelectTrip, onNewTrip, onEditTrip, onDeleteTrip, onOpenVoyageurs, onOpenFAQ, onOpenGlobalBudget, isAdmin, onOpenAdmin, onSignOut, userEmail, syncing, tab }) {
  const [time, setTime] = useState({ local: '', dateFR: '', utc: '', dateEN: '' })
  const [bg, setBg] = useState(getBg())

  useEffect(() => {
    const tick = () => {
      const n = new Date()
      const dFR = ['dim','lun','mar','mer','jeu','ven','sam']
      const mFR = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre']
      const dEN = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
      const mEN = ['January','February','March','April','May','June','July','August','September','October','November','December']
      const nth = d => d>3&&d<21?'th':['th','st','nd','rd'][d%10]||'th'
      setTime({
        local: n.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit', second:'2-digit' }),
        dateFR: `${dFR[n.getDay()]} ${n.getDate()} ${mFR[n.getMonth()]} ${n.getFullYear()}`,
        utc: n.toUTCString().split(' ')[4],
        dateEN: `${dEN[n.getUTCDay()]} ${n.getUTCDate()}${nth(n.getUTCDate())} ${mEN[n.getUTCMonth()]} ${n.getUTCFullYear()}`
      })
    }
    tick(); const id = setInterval(tick, 1000); return () => clearInterval(id)
  }, [])

  useEffect(() => {
    setBg(getBg())
    const id = setInterval(() => setBg(getBg()), 60000)
    return () => clearInterval(id)
  }, [])

  // Photo de la destination : une différente à chaque visite (voir utils/photos.js)
  const dest = activeTrip?.destination || activeTrip?.name || ''
  useVisitPhotos(tab === 'admin' ? [] : [dest])
  const photo = tab === 'admin' ? TYPE_PHOTOS.admin
    : !activeTrip ? null
    : visitPhoto(dest)?.url || activeTrip.headerPhoto || getPhoto(activeTrip.name || '', dest)

  const court = d => new Date(d + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

  return (
    <div className="q9-tete" style={{ background: bg, transition: 'background 2s ease' }}>
      {photo && <div className="q9-tete-photo" style={{ backgroundImage: `url(${photo})` }} />}
      <div className="q9-tete-haut">
        <div>
          <div className="q9-tete-nom">{tab === 'admin' ? 'Administration' : activeTrip?.destination || activeTrip?.name || 'Quai 9'}</div>
          {tab !== 'admin' && (activeTrip?.subtitle || activeTrip?.accommodation) && <div className="q9-tete-sous">{[activeTrip.subtitle, activeTrip.accommodation].filter(Boolean).join(' · ')}</div>}
        </div>
        <div className="q9-horloge">
          {time.dateFR}{syncing && ' ☁️'}
          <b>{time.local}</b>
          <small>UTC {time.utc}</small>
        </div>
      </div>

      {/* Les séjours : un wagon chacun — masqués en admin */}
      {tab !== 'admin' && (
        <div className="q9-voie">
          <div className="q9-train-sejours">
            {trips.map(t => (
              <div key={t.id} className={`q9-wagon${t.id === activeTrip?.id ? ' on' : ''}`} style={t.id === activeTrip?.id && t.color ? { borderBottomColor: t.color } : undefined}>
                <button onClick={() => onSelectTrip(t.id)} aria-current={t.id === activeTrip?.id || undefined}>
                  <b>{t.name}</b>
                  {t.startDate && <span>{court(t.startDate)} au {court(t.endDate)}</span>}
                </button>
                <div className="outils">
                  <button onClick={() => onEditTrip(t)} title="Modifier" aria-label={`Modifier ${t.name}`}>✏️</button>
                  <button onClick={() => confirm(t.ownerUid === uid ? `Supprimer « ${t.name} » pour tout le monde ? On ne peut pas revenir en arrière.` : `Quitter « ${t.name} » ? Le séjour reste chez les autres voyageurs.`) && onDeleteTrip(t.id)} title={t.ownerUid === uid ? 'Supprimer' : 'Quitter'} aria-label={`${t.ownerUid === uid ? 'Supprimer' : 'Quitter'} ${t.name}`}>{t.ownerUid === uid ? '🗑' : '🚪'}</button>
                </div>
              </div>
            ))}
            <button className="q9-nouveau" onClick={onNewTrip}>＋ Nouveau</button>
          </div>
        </div>
      )}
    </div>
  )
}
