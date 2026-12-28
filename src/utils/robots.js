import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'

// Firebase App Check : Google vérifie que la demande vient bien du site, et pas d'un robot.
// La clé est publique, comme celle de Firebase. Elle ne marche que sur les adresses du site notées chez Google.
const CLE = '6Ldup1EuAAAAAPgwSQXZIP0RrRbUZwjV8dER6e2s'
const ATTENTE = 4000, PAUSE = 60000

// Le module de Google attend sans fin si son script est bloqué (bloqueur de publicités) ou absent (sans réseau) :
// tout le site attendrait avec lui. Ici, il abandonne vite, puis réessaie plus tard.
class SansBloquer extends ReCaptchaEnterpriseProvider {
  pause = 0
  casse = false
  initialize(app) {
    this.app = app
    super.initialize(app)
    const script = [...document.querySelectorAll('script[src*="/recaptcha/enterprise.js"]')].pop()
    script?.addEventListener('error', () => { script.remove(); document.getElementById(`fire_app_check_${app.name}`)?.remove(); this.casse = true; this.lache?.() })
  }
  async getToken(...x) {
    if (!navigator.onLine) throw new Error('Sans réseau')
    if (Date.now() < this.pause) throw new Error('Contrôle anti-robots en pause')
    if (this.casse) { this.casse = false; this.initialize(this.app) }
    let minuteur
    try {
      const jeton = await Promise.race([super.getToken(...x), new Promise((_, non) => {
        this.lache = () => non(new Error('Script bloqué'))
        minuteur = setTimeout(() => non(new Error('Trop long')), ATTENTE)
      })])
      this.pause = 0
      return jeton
    } catch (e) { if (navigator.onLine) this.pause = Date.now() + PAUSE; throw e } finally { clearTimeout(minuteur) }
  }
}

let garde = null
// Seulement quand on lit des données : la page d'accueil publique n'appelle pas Google pour rien
export function protege(app) {
  if (garde) return
  garde = new SansBloquer(CLE)
  try { initializeAppCheck(app, { provider: garde, isTokenAutoRefreshEnabled: true }) } catch (e) { console.warn('Anti-robots :', e.code || e) }
}
// Firebase refuse et le contrôle n'a pas pu se faire : à expliquer à la personne avec BLOQUE
export const BLOQUE = "Un contrôle de sécurité de Google n'a pas pu se faire. Si tu as un bloqueur de publicités, coupe-le pour ce site, puis recharge la page."
export const refusRobots = e => e?.code === 'permission-denied' && garde?.pause > Date.now()
