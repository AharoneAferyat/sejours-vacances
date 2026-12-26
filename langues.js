// Le site en anglais. Le code reste écrit en français : à la construction, chaque fichier de src est lu une
// seconde fois, et ses phrases sont remplacées par celles de src/langues/en.json. On obtient deux sites dans un seul,
// et le navigateur ne charge que le sien (choix dans src/demarre.js).
//
// en.json : { "phrase française": "phrase anglaise" }. Une phrase qui contient `${...}` s'écrit avec {0}, {1}…
// `{1:people|person}` choisit entre deux mots selon que la valeur est vide ou non.
// "Fichier.jsx|mot" ne vaut que dans ce fichier. Un mot seul en minuscules n'est traduit que s'il est écrit
// directement dans la page, ou avec le nom du fichier : sinon ce serait peut-être un code (« jour », « compte »).
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { parse } from '@babel/parser'

const net = s => s.replace(/\s+/g, ' ').trim()
const MOT = /^[a-zà-ÿ]+$/
const IGNORE = new Set(['className', 'key', 'd', 'id', 'htmlFor', 'name', 'type'])

export function traduit(code, fichier, dico, manque) {
  const base = path.basename(fichier)
  const cherche = (s, ecrit) => {
    const k = net(s), v = dico[`${base}|${k}`] ?? (ecrit || !MOT.test(k) ? dico[k] : undefined)
    if (v === undefined && manque) manque(k, base)
    return v
  }
  const autour = (s, v) => (v ? s.match(/^\s*/)[0] + v + s.match(/\s*$/)[0] : v)
  const rendu = (n, enfants) => {
    // Le texte d'un morceau de code, une fois ses enfants remplacés
    let r = '', i = n.start
    for (const [a, b, t] of enfants) { r += code.slice(i, a) + t; i = b }
    return r + code.slice(i, n.end)
  }
  function visite(n) {
    // Donne la liste [début, fin, nouveau texte] des changements dans ce morceau
    if (!n || typeof n !== 'object') return []
    if (Array.isArray(n)) return n.flatMap(visite)
    if (typeof n.type !== 'string') return []
    if (n.type === 'ImportDeclaration' || n.type === 'ExportAllDeclaration' || n.type === 'Directive' || n.type === 'Import') return []
    if (n.type === 'ExportNamedDeclaration' && n.source) return []
    if (n.type === 'CallExpression' && n.callee.type === 'Import') return []
    if (n.type === 'JSXAttribute' && IGNORE.has(n.name.name) && n.value?.type === 'StringLiteral') return []
    if (n.type === 'JSXText') {
      const v = net(n.value) && cherche(n.value, true)
      if (!v && /^[ \u00a0][:?!]/.test(n.value)) return [[n.start, n.end, n.value.slice(1)]]
      return v ? [[n.start, n.end, n.value.match(/^\s*/)[0] + v.replace(/[{}<>]/g, c => `{'${c}'}`) + n.value.match(/\s*$/)[0]]] : []
    }
    if (n.type === 'StringLiteral') {
      const v = n.value === ' : ' ? ':' : cherche(n.value)
      return v === undefined ? [] : [[n.start, n.end, code[n.start - 1] === '=' ? `{${JSON.stringify(v === ':' ? ': ' : autour(n.value, v))}}` : JSON.stringify(v === ':' ? ': ' : autour(n.value, v))]]
    }
    if (n.type === 'TemplateLiteral') {
      const brut = n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? `{${i}}` : '')).join(''), v = cherche(brut)
      if (v !== undefined) {
        const bouts = n.expressions.map(e => rendu(e, visite(e)))
        const t = autour(brut, v).replace(/[`\\]|\$(?=\{)/g, '\\$&').replace(/\{(\d+)(?::([^|}]*)\|([^}]*))?\}/g, (_, i, oui, non) => (oui === undefined ? '${' + bouts[i] + '}' : '${(' + bouts[i] + `) ? ${JSON.stringify(oui)} : ${JSON.stringify(non)}}`))
        return [[n.start, n.end, '`' + t + '`']]
      }
    }
    // L'anglais colle les deux-points au mot qui précède
    if (n.type === 'TemplateElement' && /[ \u00a0]:( |$)/.test(n.value.raw)) return [[n.start, n.end, n.value.raw.replace(/[ \u00a0]:( |$)/g, ':$1')]]
    const l = []
    for (const k in n) {
      if (k === 'loc' || k === 'extra' || k === 'leadingComments' || k === 'trailingComments' || k === 'innerComments') continue
      if (k === 'key' && !n.computed && n.type !== 'JSXAttribute') continue
      const x = n[k]
      if (x && typeof x === 'object') l.push(...visite(x))
    }
    // { a } vaut { a: a } : la clé et la valeur sont au même endroit, on ne garde qu'un changement
    return l.sort((a, b) => a[0] - b[0]).filter((x, i, t) => !i || x[0] >= t[i - 1][1])
  }
  const arbre = parse(code, { sourceType: 'module', plugins: ['jsx'] })
  const l = visite(arbre.program)
  return l.length ? rendu({ start: 0, end: code.length }, l) : code
}

export function anglais({ dico, manque } = {}) {
  let racine, mots = dico
  const fichier = () => path.join(racine, 'langues/en.json')
  const concerne = id => id.startsWith(racine + '/') && /\.jsx?$/.test(id)
  return {
    name: 'wagon9-anglais',
    enforce: 'pre',
    configResolved(c) { racine = path.join(c.root, 'src').replaceAll('\\', '/') },
    buildStart() { mots = dico || JSON.parse(readFileSync(fichier(), 'utf8')); this.addWatchFile(fichier()) },
    async resolveId(source, importateur, options) {
      const force = source.endsWith('?en')
      if (!force && !importateur?.endsWith('?en')) return null
      const r = await this.resolve(source.replace(/\?en$/, ''), importateur?.replace(/\?en$/, ''), { ...options, skipSelf: true })
      return r && !r.external && concerne(r.id) ? { ...r, id: r.id + '?en' } : r
    },
    transform(code, id) {
      if (!id.endsWith('?en')) return null
      return { code: traduit(code, id.slice(0, -3), mots, manque), map: null }
    },
  }
}
