import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import { calme } from '../utils/appareil'
import { genId } from '../utils/base'
import { SOL, bagagesDe, nomDuBagage, contenu, range, avecBagage, sansBagage, remet } from '../utils/bagages'
import { avertir } from '../utils/dire'
import { Choix, Fenetre, Icon, Menu } from './Elements'
import { Objet, Valise, Sac, chiffre } from './Bagage'

const MAX = 4

// ─── Animations ────────────────────────────────────────────────────────

const relatif = (el, base) => { const a = el.getBoundingClientRect(), b = base.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, l: a.width, h: a.height } }
// La place au repos, sans compter une animation en cours
const pose = (el, base) => { let x = 0, y = 0; for (let e = el; e && e !== base; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop } return { x, y, l: el.offsetWidth, h: el.offsetHeight } }
const milieu = r => ({ x: r.x + r.l / 2, y: r.y + r.h / 2 })
const lire = (base, attr) => new Map([...base.querySelectorAll(`[data-${attr}]`)].map(e => [e.dataset[attr], pose(e, base)]))
const saute = (el, de, a, plus = {}) => el.animate([
  { transform: `translate(${de.x - a.x}px, ${de.y - a.y}px) rotate(0) scale(${plus.depart || 1})` },
  { transform: `translate(${(de.x - a.x) / 2}px, ${Math.min(de.y - a.y, 0) / 2 - (plus.haut || 90)}px) rotate(200deg) scale(1.15)`, offset: .5 },
  { transform: 'none' },
], { duration: plus.duree || 720, delay: plus.retard || 0, easing: 'cubic-bezier(.4, 0, .5, 1)', fill: 'backwards' })
const avale = el => el?.animate([{ transform: 'none' }, { transform: 'scale(1.1, .86)' }, { transform: 'scale(.95, 1.07)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' })

const Dessin = ({ type }) => (
  <svg viewBox="20 30 360 410" aria-hidden="true">
    {type === 'valise' ? <g className="b-ferme"><circle cx="86" cy="420" r="15" fill="#1d1838" /><circle cx="314" cy="420" r="15" fill="#1d1838" /><Valise /></g> : <Sac dehors={{}} />}
  </svg>
)
const Petit = ({ texte }) => <svg viewBox="-44 -88 88 92" aria-hidden="true"><Objet texte={texte} /></svg>
const penche = i => [-14, 9, 78, -6, -82, 13, 4][chiffre(i.text + i.id) % 7]

// ─── Le quai ───────────────────────────────────────────────────────────

// Tous les bagages posés sur le quai, et ce qui est tombé par terre
export function Quai({ mien, lecture, onChange, onOuvre }) {
  const bagages = bagagesDe(mien), sol = contenu(mien, SOL), scene = useRef(null), avant = useRef(null)
  const [pris, setPris] = useState([]), [partent, setPartent] = useState([]), [renomme, setRenomme] = useState(null), [passe, setPasse] = useState(null), [tout, setTout] = useState(false)
  const choisis = pris.filter(id => sol.some(i => i.id === id))
  const vus = tout ? sol : sol.slice(0, 12)

  // Après chaque changement : on compare avec l'image d'avant, et chaque chose rejoue son trajet
  useLayoutEffect(() => {
    const base = scene.current, a = avant.current, bags = lire(base, 'bagage'), objets = lire(base, 'objet')
    avant.current = { bags, objets, ids: bagages.map(b => b.id), textes: new Map(sol.map(i => [i.id, i.text])) }
    if (!a || calme()) return
    const el = (attr, id) => base.querySelector(`[data-${attr}="${CSS.escape(id)}"]`)
    bagages.forEach(b => {
      const ou = bags.get(b.id), la = a.bags.get(b.id), e = el('bagage', b.id)
      if (!la) e.animate(b.type === 'valise'
        ? [{ transform: `translateX(${window.innerWidth}px) rotate(-9deg)` }, { transform: 'translateX(-14px) rotate(-9deg)', offset: .72 }, { transform: 'rotate(5deg)', offset: .86 }, { transform: 'none' }]
        : [0, 1, 2, 3, 4].flatMap(n => { const x = window.innerWidth * .8 * (1 - n / 4); return n < 4 ? [{ transform: `translate(${x}px, 0) scale(1.08, .88)` }, { transform: `translate(${x * .82}px, -46px) rotate(${n % 2 ? 7 : -7}deg)` }] : [{ transform: 'scale(1.1, .86)' }, { transform: 'none' }] }),
      { duration: 1150, easing: 'ease-out', fill: 'backwards' })
      else if (Math.abs(la.x - ou.x) > 1 || Math.abs(la.y - ou.y) > 1) e.animate([{ transform: `translate(${la.x - ou.x}px, ${la.y - ou.y}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.3, 1.3, .5, 1)', delay: a.ids.length > bagages.length && Math.abs(la.y - ou.y) < 40 ? 1500 : 0, fill: 'backwards' })
    })
    const vide = a.ids.find(id => !bagages.some(b => b.id === id)), source = vide && a.bags.get(vide)
    let n = 0
    objets.forEach((ou, id) => {
      const e = el('objet', id), la = a.objets.get(id)
      if (!la && source) {
        const s = milieu(source), m = milieu(ou), dx = s.x - m.x, dy = s.y - m.y - 70, r = n % 2 ? 160 : -160
        const chute = { duration: 950, delay: 420 + n++ * 75, fill: 'backwards' }
        e.querySelector('small')?.animate([{ opacity: 0 }, { opacity: 0, offset: .85 }, { opacity: 1 }], chute);
        (e.querySelector('span') || e).animate([
          { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.4)` }, { opacity: 1, transform: `translate(${dx * .9}px, ${dy + 8}px) scale(.8) rotate(${r / 3}deg)`, offset: .12, easing: 'cubic-bezier(.5, 0, .9, .6)' },
          { transform: `translate(${dx * .12}px, 0) rotate(${r}deg)`, offset: .52, easing: 'ease-out' }, { transform: `translate(${dx * .05}px, -26px) rotate(${r * 1.3}deg)`, offset: .7, easing: 'ease-in' }, { transform: 'scale(1.12, .86)', offset: .88 }, { transform: 'none' },
        ], chute)
      } else if (la && (Math.abs(la.x - ou.x) > 1 || Math.abs(la.y - ou.y) > 1)) e.animate([{ transform: `translate(${la.x - ou.x}px, ${la.y - ou.y}px)` }, { transform: 'none' }], { duration: 360, easing: 'ease-out' })
    })
    // Ramassé : l'objet saute dans son bagage
    let k = 0
    a.objets.forEach((la, id) => {
      if (objets.has(id)) return
      const b = bagages.find(x => contenu(mien, x.id).some(i => i.id === id)), ou = b && bags.get(b.id), fantome = ou && base.querySelector(`[data-fantome="${CSS.escape(id)}"]`)
      if (!ou || !fantome) return
      const but = milieu(ou), retard = k++ * 80
      Object.assign(fantome.style, { left: `${la.x}px`, top: `${la.y}px`, width: `${la.l}px` })
      const dx = but.x - la.x - la.l / 2, dy = but.y - la.y - la.h / 2 - ou.h * .2
      fantome.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: `translate(${dx * .55}px, ${dy - 90}px) rotate(200deg) scale(1.1)`, offset: .55 }, { opacity: 1, transform: `translate(${dx}px, ${dy}px) rotate(340deg) scale(.45)`, offset: .97 }, { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.3)` }], { duration: 700, delay: retard, easing: 'cubic-bezier(.35, 0, .6, 1)' })
      setTimeout(() => avale(base.querySelector(`[data-bagage="${CSS.escape(b.id)}"] svg`)), retard + 640)
    })
  })
  // Les objets ramassés restent dessinés le temps du saut
  const [vols, setVols] = useState([])
  useEffect(() => { if (!vols.length) return; const t = setTimeout(() => setVols([]), 900 + vols.length * 80); return () => clearTimeout(t) }, [vols])

  const enleve = b => {
    const plein = contenu(mien, b.id), r = avant.current?.bags.get(b.id)
    if (!calme() && r) { const parti = { ...b, r, plein: plein.length > 0 }; setPartent(l => [...l, parti]); setTimeout(() => setPartent(l => l.filter(x => x !== parti)), 2100) }
    onChange(m => sansBagage(m, b.id))
    avertir(plein.length ? `${nomDuBagage(bagages, b)} : ses affaires sont par terre` : 'Bagage enlevé', () => { setVols(plein); onChange(m => remet(m, b, bagages.indexOf(b), plein.map(i => i.id))) })
  }
  const ramasse = (ids, vers) => { setVols(sol.filter(i => ids.includes(i.id))); setPris([]); onChange(m => range(m, ids, vers)) }
  const touche = b => (choisis.length ? ramasse(choisis, b.id) : onOuvre(b))

  // Glisser une affaire jusqu'à un bagage
  const [tire, setTire] = useState(null)
  const glisse = i => ({
    onPointerDown: e => { if (lecture || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setTire({ id: i.id, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }) },
    onPointerMove: e => tire?.id === i.id && setTire(t => ({ ...t, x: e.clientX - t.x0, y: e.clientY - t.y0 })),
    onPointerCancel: () => setTire(null),
    onPointerUp: e => {
      if (tire?.id !== i.id) return
      const loin = Math.hypot(tire.x, tire.y) > 8, sur = loin && [...scene.current.querySelectorAll('[data-bagage]')].find(x => { const r = x.getBoundingClientRect(); return e.clientX > r.left - 12 && e.clientX < r.right + 12 && e.clientY > r.top - 12 && e.clientY < r.bottom + 12 })
      setTire(null)
      if (sur) { avant.current.objets.set(i.id, relatif(e.currentTarget, scene.current)); return ramasse([i.id], sur.dataset.bagage) }
      if (!loin) setPris(l => (l.includes(i.id) ? l.filter(x => x !== i.id) : [...l, i.id]))
    },
  })

  const nb = type => bagages.filter(b => b.type === type)
  const moins = type => { const l = nb(type); enleve(l.findLast(b => !contenu(mien, b.id).length) || l.at(-1)) }
  return (
    <>
      <div className="q9-carte q9-combien">
        {[['valise', 'Valise', 'Valises'], ['sac', 'Sac à dos', 'Sacs à dos']].map(([type, un, des]) => (
          <div key={type}>
            <Icon name={type} size={30} /><b>{nb(type).length > 1 ? des : un}</b>
            <span role="group" aria-label={des}>
              <button aria-label={`Enlever : ${un}`} disabled={lecture || !nb(type).length || bagages.length < 2} onClick={() => moins(type)}><Icon name="moins" size={20} /></button>
              <output>{nb(type).length}</output>
              <button aria-label={`Ajouter : ${un}`} disabled={lecture || nb(type).length >= MAX} onClick={() => onChange(m => avecBagage(m, { id: genId('bg'), type }))}><Icon name="ajout" size={20} /></button>
            </span>
          </div>
        ))}
      </div>
      <div className={`q9-quai${choisis.length || tire ? ' vise' : ''}`} ref={scene}>
        <div className="q9-quai-bagages">
          {bagages.map(b => {
            const l = contenu(mien, b.id), nom = nomDuBagage(bagages, b)
            return (
              <div key={b.id} className="q9-quai-bagage">
                <button data-bagage={b.id} aria-label={choisis.length ? `Ranger dans : ${nom}` : `Ouvrir : ${nom}`} onClick={() => touche(b)}><Dessin type={b.type} /></button>
                <span><b>{nom}</b><small>{l.length ? `${l.filter(i => i.done).length} sur ${l.length}` : 'Vide'}</small></span>
                {!lecture && <Menu nom={`Options pour ${nom}`} actions={[['Renommer', () => setRenomme(b), 'crayon'], bagages.length > 1 && l.length > 0 && ['Transvaser', () => setPasse(b), 'echange'], bagages.length > 1 && ['Enlever ce bagage', () => enleve(b), 'moins']].filter(Boolean)} />}
              </div>
            )
          })}
        </div>
        {sol.length > 0 && <>
          <ul className="q9-sol" aria-label="Par terre">
            {vus.map(i => (
              <li key={i.id}><button data-objet={i.id} aria-pressed={choisis.includes(i.id)} className={tire?.id === i.id ? 'tire' : undefined} style={tire?.id === i.id ? { translate: `${tire.x}px ${tire.y}px` } : undefined} {...glisse(i)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPris(l => (l.includes(i.id) ? l.filter(x => x !== i.id) : [...l, i.id])) } }}>
                <span style={{ rotate: `${choisis.includes(i.id) ? 0 : penche(i)}deg` }}><Petit texte={i.text} /></span><small>{i.text}</small>
              </button></li>
            ))}
            {sol.length > vus.length && <li><button className="q9-sol-plus" onClick={() => setTout(true)}>+ {sol.length - vus.length}</button></li>}
          </ul>
          <div className="q9-ramasse">
            <p><b>{choisis.length ? `${choisis.length} choisie${choisis.length > 1 ? 's' : ''}. Dans quel bagage ?` : `${sol.length} affaire${sol.length > 1 ? 's' : ''} par terre`}</b>{!choisis.length && !lecture && <><span className="souris"> Glisse-les dans un bagage, ou choisis-les puis clique sur le bagage.</span><span className="doigt"> Touche-les, puis touche le bagage.</span></>}</p>
            {!lecture && <div className="q9-actions">{bagages.map(b => <button key={b.id} className="q9-btn q9-jaune" onClick={() => ramasse((choisis.length ? choisis : sol.map(i => i.id)), b.id)}>{choisis.length ? nomDuBagage(bagages, b) : `Tout dans : ${nomDuBagage(bagages, b)}`}</button>)}</div>}
          </div>
        </>}
        {vols.map(i => <span key={i.id} data-fantome={i.id} className="q9-fantome" aria-hidden="true"><Petit texte={i.text} /></span>)}
        {partent.map(b => <span key={b.id} className={`q9-part${b.plein ? ' plein' : ''}`} aria-hidden="true" style={{ left: b.r.x, top: b.r.y, width: b.r.l }}><Dessin type={b.type} /></span>)}
      </div>
      {renomme && <Renomme bagage={renomme} onClose={() => setRenomme(null)} onNom={nom => { onChange(m => ({ ...m, bagages: bagagesDe(m).map(b => (b.id === renomme.id ? { id: b.id, type: b.type, ...(nom && { nom }) } : b)) })); setRenomme(null) }} />}
      {passe && createPortal(<Transvase mien={mien} depart={passe} onChange={onChange} onClose={() => setPasse(null)} />, document.body)}
    </>
  )
}

function Renomme({ bagage, onNom, onClose }) {
  const [nom, setNom] = useState(bagage.nom || '')
  return (
    <Fenetre titre="Comment tu l'appelles ?" onClose={onClose} fermer="Annuler">
      <form onSubmit={e => { e.preventDefault(); onNom(nom.trim()) }}>
        <div className="form-group"><label htmlFor="bagage-nom">Nom du bagage</label><input id="bagage-nom" maxLength={24} value={nom} onChange={e => setNom(e.target.value)} placeholder={bagage.type === 'valise' ? 'Soute' : 'Sac de rando'} /></div>
        <div className="q9-idees">{(bagage.type === 'valise' ? ['Soute', 'Cabine', 'Coffre'] : ['Sac de rando', 'Petit sac', 'Sac de ville']).map(n => <button type="button" key={n} onClick={() => setNom(n)}>{n}</button>)}</div>
        <button className="q9-btn q9-jaune" style={{ width: '100%', marginTop: 18 }}>Enregistrer</button>
      </form>
    </Fenetre>
  )
}

// ─── Transvaser ────────────────────────────────────────────────────────

// Deux bagages ouverts côte à côte : on touche une affaire, elle saute dans l'autre
function Transvase({ mien, depart, onChange, onClose }) {
  const l = bagagesDe(mien), [ids, setIds] = useState([depart.id, l.find(b => b.id !== depart.id).id]), zone = useRef(null), avant = useRef(null)
  const cotes = ids.map(id => l.find(b => b.id === id) || l[0])
  const listes = cotes.map(b => contenu(mien, b.id)), cle = ids.join() + listes.map(x => x.map(i => i.id).join()).join('|')
  useLayoutEffect(() => {
    const la = lire(zone.current, 'passe'), a = avant.current
    avant.current = { la, ids: ids.join() }
    if (!a || a.ids !== ids.join() || calme()) return
    let n = 0
    la.forEach((ou, id) => {
      const de = a.la.get(id), e = zone.current.querySelector(`[data-passe="${CSS.escape(id)}"]`)
      if (!de || (Math.abs(de.x - ou.x) < 1 && Math.abs(de.y - ou.y) < 1)) return
      const change = e.dataset.cote !== a.cotes?.get(id)
      if (change) { e.style.zIndex = 5; e.querySelector('small').animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: 760, delay: n * 60, fill: 'backwards' }); saute(e.querySelector('svg'), de, ou, { retard: n++ * 60 }).onfinish = () => { e.style.zIndex = '' } } else e.animate([{ transform: `translate(${de.x - ou.x}px, ${de.y - ou.y}px)` }, { transform: 'none' }], { duration: 320, easing: 'ease-out' })
    })
    if (n) zone.current.querySelectorAll('.q9-bac').forEach(e => { if (a.compte && +e.dataset.n > a.compte[+e.dataset.cote]) setTimeout(() => avale(e), 640) })
  }, [cle])
  useLayoutEffect(() => { avant.current.cotes = new Map([...zone.current.querySelectorAll('[data-passe]')].map(e => [e.dataset.passe, e.dataset.cote])); avant.current.compte = listes.map(x => x.length) }, [cle])
  const change = (cote, id) => setIds(x => (x[1 - cote] === id ? [x[1], x[0]] : x.map((y, n) => (n === cote ? id : y))))
  return (
    <div className="q9-transvase"><Fenetre titre="Transvaser" onClose={onClose}>
      <p>Touche une affaire : elle saute dans l'autre bagage.</p>
      <div className="q9-bacs" ref={zone}>
        {cotes.map((b, cote) => {
          const nom = nomDuBagage(l, b), autre = cotes[1 - cote]
          return (
            <section key={cote} aria-label={nom}>
              {l.length > 2 ? <Choix etiquette={cote ? 'Deuxième bagage' : 'Premier bagage'} value={b.id} onChange={e => change(cote, e.target.value)}>{l.map(x => <option key={x.id} value={x.id}>{nomDuBagage(l, x)}</option>)}</Choix> : <h3><Icon name={b.type} size={24} /> {nom}</h3>}
              <div className={`q9-bac ${b.type}`} data-cote={cote} data-n={listes[cote].length}>
                <ul>{listes[cote].map(i => <li key={i.id}><button data-passe={i.id} data-cote={cote} className={i.done ? undefined : 'absent'} aria-label={`Passer ${i.text} dans : ${nomDuBagage(l, autre)}`} onClick={() => onChange(m => range(m, [i.id], autre.id))}><Petit texte={i.text} /><small>{i.text}</small></button></li>)}</ul>
                {!listes[cote].length && <p>Vide</p>}
              </div>
              {listes[cote].length > 1 && <button className="q9-lien" onClick={() => onChange(m => range(m, listes[cote].map(i => i.id), autre.id))}>Tout passer dans : {nomDuBagage(l, autre)}</button>}
            </section>
          )
        })}
      </div>
    </Fenetre></div>
  )
}
