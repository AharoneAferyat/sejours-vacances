import { generateVAPIDKeys, sendNotification } from 'web-push'
import { aEmporter, sansValise } from '../../src/utils/bagages.js'
import { jour, langueDe } from './base.mjs'
import { datesOf, rdvDu, avantHeure, horaires, ecarts } from '../../src/utils/sejour.js'

const SITE = 'https://wagon9.netlify.app'
// Les seuls serveurs qui portent les notifications (Google, Apple, Mozilla, Microsoft) : une fausse adresse ne fait rien partir ailleurs
const FACTEURS = /^https:\/\/(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)\//
const MAX_APPAREILS = 5
const plus = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10)
const dite = h => `${+h.slice(0, 2)} h${h.slice(3) === '00' ? '' : ` ${h.slice(3)}`}`

// Les clés du site sont créées toutes seules la première fois, et gardées chez Netlify : rien à régler à la main
export async function cles(store) {
  const la = await store.get('cles', { type: 'json' })
  if (la) return la
  const neuves = generateVAPIDKeys()
  return (await store.setJSON('cles', neuves, { onlyIfNew: true })).modified ? neuves : store.get('cles', { type: 'json' })
}

export const appareils = u => Object.entries(u?.alertes || {}).filter(([id, a]) => /^a[0-9a-f]{16}$/.test(id) && FACTEURS.test(a?.endpoint || '') && a.keys?.p256dh && a.keys?.auth).slice(-MAX_APPAREILS).map(([id, a]) => ({ id, ...a }))

// Envoie sur tous les appareils de la personne. Un appareil qui n'existe plus est oublié.
export async function pousse({ base, uid, user, message, paire, envoi = sendNotification }) {
  let ok = 0
  for (const { id, endpoint, keys } of appareils(user)) {
    try {
      await envoi({ endpoint, keys }, JSON.stringify(message), { vapidDetails: { subject: SITE, publicKey: paire.publicKey, privateKey: paire.privateKey }, TTL: 3 * 3600, urgency: 'high', timeout: 8000 })
      ok++
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await base.efface(`users/${uid}`, `alertes.${id}`).catch(() => {})
      else console.warn('Alerte non partie :', e.statusCode || e.message)
    }
  }
  return ok
}

// L'heure d'un lieu, ramenée à l'heure universelle
export function instant(date, heure, zone) {
  const vise = Date.parse(`${date}T${heure}:00Z`)
  const la = t => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(t).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) }
  const t = vise - (la(vise) - vise)
  return t - (la(t) - vise) // deux passes : juste aussi la nuit du changement d'heure
}

const HEURE = /^\d{2}:\d{2}$/
// Les départs d'une personne ce jour-là : rendez-vous, billets et trajets. Un départ juste après un autre est annoncé avec lui.
export function departs(sejour, moi, prives, date) {
  const miennes = datesOf(moi, sejour), la = miennes.includes(date), l = []
  const activites = (sejour.destinations?.length ? sejour.destinations.flatMap(d => d.days || []) : sejour.days || []).filter(d => d.date === date).flatMap(d => d.activities || [])
  const rdv = date === miennes[0] && rdvDu(sejour, date)
  if (rdv && HEURE.test(rdv.heure || '')) l.push({ heure: rdv.heure, rdv: true, lieu: rdv.lieu || '' })
  for (const r of sejour.resas || []) if (r.type === 'transport' && r.date === date && HEURE.test(r.heure || '') && (r.vid ? r.vid === moi.id : la)) l.push({ heure: r.heure, titre: r.titre, lieu: r.lieu || '', tot: avantHeure(r) })
  for (const r of prives?.resas || []) if (r.type === 'transport' && r.date === date && HEURE.test(r.heure || '')) l.push({ heure: r.heure, titre: r.titre, lieu: r.lieu || '', tot: avantHeure(r) })
  for (const a of activites) if (a.type === 'voyage' && HEURE.test(a.startTime || '') && !a.done && !a.skipped && (a.pour ? a.pour === moi.id : la)) l.push({ heure: a.startTime, titre: a.title, lieu: a.lieu || '' })
  const min = h => +h.slice(0, 2) * 60 + +h.slice(3), groupes = []
  // À la même heure, le billet passe avant l'activité : il en dit plus
  for (const d of l.sort((a, b) => a.heure.localeCompare(b.heure))) {
    const g = groupes.at(-1)
    if (!g || min(d.heure) - min(g.heure) > 90) groupes.push({ ...d, suite: null })
    else if (d.heure !== g.heure && !g.suite) g.suite = d
  }
  return groupes
}

const messageDepart = (s, d, l) => (l === 'en' ? {
  titre: `${d.rdv ? 'Meeting' : 'Departure'} at ${d.heure}`,
  texte: [[d.titre, d.lieu].filter(Boolean).join(', '), d.tot && `Be there by ${d.tot}`, d.suite && `Then ${d.suite.titre || 'departure'} at ${d.suite.heure}`].filter(Boolean).join('. ') || s.name,
  sejour: s.id, cle: `depart-${s.id}-${d.heure}`, langue: l,
} : {
  titre: `${d.rdv ? 'Rendez-vous' : 'Départ'} à ${dite(d.heure)}`,
  texte: [[d.titre, d.lieu].filter(Boolean).join(', '), d.tot && `Présente-toi à ${dite(d.tot)}`, d.suite && `Ensuite, ${d.suite.titre || 'le départ'} à ${dite(d.suite.heure)}`].filter(Boolean).join('. ') || s.name,
  sejour: s.id, cle: `depart-${s.id}-${d.heure}`,
})
const messageVeille = (s, moi, date, reste, l) => {
  const lieu = s.destination || s.name, rdv = rdvDu(s, date), mien = s.voyageurData?.[moi.id], manque = aEmporter(mien).filter(i => !i.done).length
  if (l === 'en') return {
    titre: reste === 1 ? `${lieu}, it's tomorrow` : `${lieu}, in one week`,
    texte: [reste === 1 && rdv?.heure ? `Meeting at ${rdv.heure}${rdv.lieu ? `, ${rdv.lieu}` : ''}` : `You leave on ${jour(date, l)}`, manque > 0 && `${manque > 1 ? `${manque} things are` : 'One thing is'} missing from your ${sansValise(mien) ? 'backpack' : 'suitcase'}`].filter(Boolean).join('. ') + '.',
    sejour: s.id, cle: `veille-${s.id}`, langue: l,
  }
  return {
    titre: reste === 1 ? `${lieu}, c'est demain` : `${lieu}, dans une semaine`,
    texte: [reste === 1 && rdv?.heure ? `Rendez-vous à ${dite(rdv.heure)}${rdv.lieu ? `, ${rdv.lieu}` : ''}` : `Départ ${jour(date)}`, manque > 0 && `Il manque ${manque > 1 ? manque : 'une'} chose${manque > 1 ? 's' : ''} dans ${sansValise(mien) ? 'ton sac à dos' : 'ta valise'}`].filter(Boolean).join('. ') + '.',
    sejour: s.id, cle: `veille-${s.id}`,
  }
}

// ─── programme ─────────────────────────────────────────────────────────

const CALME = 3 * 60000 // on laisse finir la personne qui est en train de changer le programme
// Ce qui a bougé pour cette personne, dans l'ordre. Un trajet ou un rendez-vous compte dès qu'il change, une activité seulement
// la veille et le jour même : sinon, préparer le séjour ferait sonner tout le groupe.
export function pourLui(l, s, v, { depuis, demain }) {
  const jours = datesOf(v, s), refait = l.some(x => x.id === 'dates' && x.avant && x.apres)
  return l.filter(({ id, avant, apres }) => {
    const x = apres || avant, a = s.auteurs?.[id], tot = [avant?.date, apres?.date].filter(Boolean).sort()[0]
    if (a?.vid === v.id && a.le > depuis) return false
    if (x.genre === 'dates') return !!avant && !!apres
    if (x.vid && x.vid !== v.id && avant?.vid !== v.id) return false
    if (x.genre === 'rdv') return x.date === jours[0]
    if (!x.vid && !jours.includes(avant?.date) && !jours.includes(apres?.date)) return false
    return tot <= demain || (x.genre === 'voyage' && !!avant && !(refait && avant.heure === apres?.heure))
  }).sort((a, b) => (a.id !== 'dates') - (b.id !== 'dates') || (a.apres || a.avant).date.localeCompare((b.apres || b.avant).date) || (a.apres || a.avant).heure.localeCompare((b.apres || b.avant).heure))
}
const ditChange = ({ avant: a, apres: b }, l) => {
  const en = l === 'en', x = b || a, h = t => (en ? t : dite(t)), le = y => `${jour(y.date, l)}${y.heure ? (en ? ` at ${h(y.heure)}` : ` à ${h(y.heure)}`) : ''}`
  const nom = x.genre === 'rdv' ? (en ? 'Meeting point' : 'Rendez-vous') : x.titre || (en ? 'Activity' : 'Activité'), dit = en ? `${nom}: ` : `${nom} : `
  if (x.genre === 'dates') return en ? `New dates: ${jour(b.date, l)} to ${jour(b.fin, l)}` : `Nouvelles dates : du ${jour(b.date)} au ${jour(b.fin)}`
  if (!b) return en ? `Cancelled: ${nom}, ${le(a)}` : `Annulé : ${nom}, ${le(a)}`
  if (!a) return en ? `New: ${nom}, ${le(b)}` : `Nouveau : ${nom}, ${le(b)}`
  const lieu = b.lieu && b.lieu !== a.lieu ? b.lieu : ''
  if (a.date !== b.date) return `${dit}${le(b)}${en ? ' instead of ' : ' au lieu de '}${jour(a.date, l)}${lieu && `, ${lieu}`}`
  if (a.heure !== b.heure) return `${dit}${!b.heure ? (en ? 'no set time any more' : "plus d'heure fixe") : a.heure ? `${h(b.heure)}${en ? ' instead of ' : ' au lieu de '}${h(a.heure)}` : h(b.heure)}${lieu && `, ${lieu}`}`
  return lieu ? `${dit}${en ? 'new place, ' : 'nouveau lieu, '}${lieu}` : ''
}
export function messageChange(s, l, langue, now) {
  // Le même train peut être un billet et une activité : une seule ligne
  const t = [...new Set(l.map(x => ditChange(x, langue)).filter(Boolean))], reste = t.length - 3
  if (!t.length) return null
  return {
    titre: langue === 'en' ? `${s.name}: the plan has changed` : `${s.name} : le programme change`,
    texte: t.slice(0, 3).join('. ') + '.' + (reste > 0 ? (langue === 'en' ? ` And ${reste} more change${reste > 1 ? 's' : ''}.` : ` Et ${reste} autre${reste > 1 ? 's' : ''} changement${reste > 1 ? 's' : ''}.`) : ''),
    sejour: s.id, cle: `change-${s.id}-${now}`, ...(langue === 'en' && { langue }),
  }
}

// Un passage, toutes les quinze minutes. `marque` garde la trace des envois pour ne jamais prévenir deux fois.
export async function envoieAlertes({ base, paire, marque, memoire, zoneDe, envoi, now = Date.now(), fin = Infinity }) {
  const paris = new Date(now).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' }), h = +new Date(now).toLocaleTimeString('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit' }).slice(0, 2)
  const soir = h >= 17 && h < 20, bilan = { envoyes: 0, vus: 0 }, users = new Map()
  const user = async uid => { if (!users.has(uid)) users.set(uid, await base.lit(`users/${uid}`)); return users.get(uid) }
  const envoie = async (uid, cle, message) => {
    const u = await user(uid)
    if (!appareils(u).length) return
    const m = message(langueDe(u.langue))
    if (!m || !(await marque.pose(cle))) return
    bilan.vus++
    if (await pousse({ base, uid, user: u, message: m, paire, envoi })) bilan.envoyes++
  }
  // La dernière copie de chaque programme : { séjour: { le, maj, h } }
  const vus = (await memoire?.lit()) || {}, sejours = await base.sejours(plus(paris, -1), plus(paris, 62)), suivis = new Set(sejours.filter(s => !s.closed && !s.options?.length).map(s => s.id))
  let bouge = false
  for (const id of Object.keys(vus)) if (!suivis.has(id)) { delete vus[id]; bouge = true }
  const passe = async (s, x) => {
    if (x.date < plus(paris, -1) || x.date > plus(paris, 1)) return x.date < paris
    const zone = await zoneDe(s, x.date), heure = HEURE.test(x.heure || '') ? x.heure : '23:59'
    try { return instant(x.date, heure, zone) < now } catch { return x.date < paris }
  }
  const suitProgramme = async s => {
    const la = vus[s.id], maj = s.updatedAt || 0
    if (la && (la.maj === maj || now - maj < CALME)) return
    const h = horaires(s), l = []
    if (la) for (const x of ecarts(la.h, h)) if (!(await passe(s, x.id === 'dates' ? { date: (x.apres || x.avant).fin } : x.apres || x.avant))) l.push(x)
    if (l.length) for (const v of s.voyageurs || []) {
      const siens = v.uid && s.memberUids?.includes(v.uid) ? pourLui(l, s, v, { depuis: la.le, demain: plus(paris, 1) }) : []
      if (siens.length) await envoie(v.uid, `change/${s.id}/${v.uid}/${la.le}`, langue => messageChange(s, siens, langue, now))
    }
    vus[s.id] = { le: now, maj, h }; bouge = true
  }
  for (const s of sejours) {
    if (Date.now() > fin) break
    if (!suivis.has(s.id)) continue
    if (memoire) await suitProgramme(s)
    const debut = s.startDate || paris
    for (const v of s.voyageurs || []) {
      if (!v.uid || !s.memberUids?.includes(v.uid)) continue
      const premiere = datesOf(v, s)[0]
      const reste = soir && (premiere === plus(paris, 1) ? 1 : premiere === plus(paris, 7) ? 7 : 0)
      if (reste) await envoie(v.uid, `veille/${s.id}/${v.uid}/${reste}/${premiere}`, l => messageVeille(s, v, premiere, reste, l))
      // Les départs : seulement si le séjour est tout proche. On garde un jour de marge pour les fuseaux.
      if (debut > plus(paris, 3)) continue
      const u = await user(v.uid)
      if (!appareils(u).length) continue
      const prives = await base.lit(`trips/${s.id}/prives/${v.uid}`)
      for (const date of [plus(paris, -1), paris, plus(paris, 1)]) for (const d of departs(s, v, prives, date)) {
        // Avant et pendant le premier jour, l'heure est celle de chez soi. Ensuite, celle du lieu.
        const zone = !premiere || date <= premiere ? appareils(u).at(-1).zone || 'Europe/Paris' : await zoneDe(s, date)
        let t
        try { t = instant(date, d.heure, zone) } catch { t = instant(date, d.heure, 'Europe/Paris') }
        if (t - now > 10 * 60000 && t - now <= 120 * 60000) await envoie(v.uid, `depart/${s.id}/${v.uid}/${date}/${d.heure}`, l => messageDepart(s, d, l))
      }
    }
  }
  if (bouge) await memoire?.ecrit(vus)
  return bilan
}

// Le fuseau du lieu, demandé une fois à Open-Meteo puis gardé
export const fuseaux = (store, demande = fetch) => async (sejour, date) => {
  const e = sejour.destinations?.find(d => d.startDate <= date && date <= d.endDate) || sejour.destinations?.[0] || sejour
  if (typeof e.lat !== 'number' || typeof e.lon !== 'number') return 'Europe/Paris'
  const cle = `zone/${e.lat.toFixed(1)},${e.lon.toFixed(1)}`, vu = await store.get(cle)
  if (vu) return vu
  try {
    const r = await (await demande(`https://api.open-meteo.com/v1/forecast?latitude=${e.lat}&longitude=${e.lon}&current=is_day&timezone=auto`, { signal: AbortSignal.timeout(5000) })).json()
    if (r.timezone) { await store.set(cle, r.timezone); return r.timezone }
  } catch { /* Open-Meteo ne répond pas : l'heure de Paris, faute de mieux */ }
  return 'Europe/Paris'
}
