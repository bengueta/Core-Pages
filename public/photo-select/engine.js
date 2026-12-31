// Which picture does the mind read as this word? The same rules as the skill BG-photo-select (its scripts/pictures.py):
// the sources, what counts as a match, the weights and the vote. Nothing of the page is known here.

// ── words ──
const END = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }
const keys = new Map()

/** a name as it is compared: no "to" or "the" before it, a Hebrew one without its letters of end */
export function key(t) {
  t = t || ''
  let k = keys.get(t)
  if (k === undefined) {
    const w = t
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\u0591-\u05c7]/g, '')
      .replace(/['׳"״`’]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .replace(/[ךםןףץ]/g, (c) => END[c])
      .trim()
      .split(' ')
      .filter(Boolean)
    k = (w.length > 1 && ['to', 'a', 'an', 'the'].includes(w[0]) ? w.slice(1) : w).join(' ')
    keys.set(t, k)
  }
  return k
}

/** the same word as it may be met: break, breaks, breaking. (Never by cutting an ending off: an earring is no ear.) */
export function forms(t) {
  const all = key(t).split(' ')
  const w = all.pop() || ''
  const l = [w]
  if (/^[a-z]{3,}$/.test(w)) {
    const short = w.endsWith('e') ? w.slice(0, -1) : w
    const twice = w + w.at(-1)
    l.push(w + 's', w + 'es', short + 'ed', short + 'ing', twice + 'ed', twice + 'ing')
    if (w.endsWith('y')) l.push(w.slice(0, -1) + 'ies', w.slice(0, -1) + 'ied')
    if (w.endsWith('s') && !w.endsWith('ss')) l.push(w.slice(0, -1))
  }
  return l.map((x) => [...all, x].join(' '))
}
const formsOf = (senses) => new Set(senses.flatMap(forms))

export function table(raw, by) {
  const rows = []
  let row = [],
    cell = '',
    quoted = false
  raw = raw.replace(/^\ufeff/, '')
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (raw[i + 1] === '"') cell += raw[++i]
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === by) row.push(cell), (cell = '')
    else if (c === '\n') row.push(cell.replace(/\r$/, '')), rows.push(row), (row = []), (cell = '')
    else cell += c
  }
  if (cell || row.length) row.push(cell), rows.push(row)
  const head = rows.shift()
  return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])))
}

// ── the sources ──
/** free: the licence, where it is written, and whether a product that is sold may use it (null: nobody says). research: people were asked. pro: made by professionals to be understood. habit: what screens are used to */
export const SOURCES = {
  MultiPic: { kind: 'research', name: 'MultiPic', by: 'BCBL, ספרד', link: 'https://www.bcbl.eu/databases/multipic/', most: 2, free: ['לא צוין רישיון', '', null] },
  ARASAAC: { kind: 'pro', name: 'ARASAAC', by: 'ממשלת אראגון; 1,525 ציורים נבדקו במחקר', link: 'https://arasaac.org', most: 3, free: ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/', false] },
  Iconary: { kind: 'research', name: 'Iconary', by: 'מכון Allen; משחקי ניחוש', link: 'https://github.com/allenai/iconary', most: 4, free: ['לא צוין רישיון לאייקונים', '', null] },
  Mulberry: { kind: 'pro', name: 'Mulberry', by: 'Steve Lee', link: 'https://mulberrysymbols.org', most: 2, free: ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', true] },
  Sclera: { kind: 'pro', name: 'Sclera', by: 'Sclera NPO, בלגיה', link: 'https://www.sclera.be', most: 2, free: ['CC BY-NC 4.0', 'https://creativecommons.org/licenses/by-nc/4.0/', false] },
  Tawasol: { kind: 'pro', name: 'Tawasol', by: 'Mada, קטאר', link: 'https://globalsymbols.com/symbolsets/tawasol', most: 2, free: ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', true] },
  Jellow: { kind: 'pro', name: 'Jellow', by: 'IDC, הודו', link: 'https://jellow.org', most: 2, free: ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/', false] },
  PiCom: { kind: 'pro', name: 'PiCom', by: 'Sensory App House', link: 'https://globalsymbols.com/symbolsets/picom-symbols', most: 2, free: ['CC BY-NC 4.0', 'https://creativecommons.org/licenses/by-nc/4.0/', false] },
  Lucide: { kind: 'habit', name: 'Lucide', by: 'אייקונים למסכים', link: 'https://lucide.dev', most: 2, free: ['ISC', 'https://lucide.dev/license', true] },
  Phosphor: { kind: 'habit', name: 'Phosphor', by: 'אייקונים למסכים', link: 'https://phosphoricons.com', most: 2, free: ['MIT', 'https://github.com/phosphor-icons/core/blob/main/LICENSE', true] },
  Tabler: { kind: 'habit', name: 'Tabler', by: 'אייקונים למסכים', link: 'https://tabler.io/icons', most: 2, free: ['MIT', 'https://github.com/tabler/tabler-icons/blob/main/LICENSE', true] },
  Material: { kind: 'habit', name: 'Material', by: 'אייקונים למסכים', link: 'https://pictogrammers.com/library/mdi/', most: 2, free: ['Apache 2.0', 'https://github.com/Templarian/MaterialDesign-SVG/blob/master/LICENSE', true] },
}
export const GLOBAL = { Sclera: 'sclera', Tawasol: 'tawasol', Jellow: 'jellow', PiCom: 'picom-symbols' }
export const SIGNS = {
  Lucide: 'https://raw.githubusercontent.com/lucide-icons/lucide/1.91.0/icons/%s.svg',
  Phosphor: 'https://raw.githubusercontent.com/phosphor-icons/core/main/assets/regular/%s.svg',
  Tabler: 'https://raw.githubusercontent.com/tabler/tabler-icons/v3.59.0/icons/outline/%s.svg',
  Material: 'https://raw.githubusercontent.com/Templarian/MaterialDesign-SVG/v7.4.47/svg/%s.svg',
}
export const LANGUAGES = {
  he: ['עברית', 'Hebrew'], en: ['אנגלית', 'American English'], ar: ['ערבית', 'Lebanese Arabic'], ru: ['רוסית', 'Russian'],
  fr: ['צרפתית', 'French'], es: ['ספרדית', 'Spanish'], de: ['גרמנית', 'German'], it: ['איטלקית', 'Italian'],
  pt: ['פורטוגזית', 'Portuguese'], uk: ['אוקראינית', 'Ukranian'], pl: ['פולנית', 'Polish'], tr: ['טורקית', 'Turkish'],
}

export const RULES = { pass: 0.67, fail: 0.34, strong: 0, low: 0.5, near: 0.5, habit: 0.5, signs: 'lack', most: 0, off: [] }

/** the drawings of MultiPic and what people called them */
export function multipic(csv, lang) {
  const said = new Map()
  for (const r of table(csv, ';')) {
    if (!said.has(r.Code)) said.set(r.Code, {})
    said.get(r.Code)[r.Language] = [r['Modal Response'], parseFloat((r['Modal Response Percentage'] || '0').replace(',', '.')) / 100 || 0]
  }
  return [...said].map(([code, l]) => {
    const own = l[LANGUAGES[lang]?.[1]]
    const all = Object.values(l).map((x) => x[1])
    const mean = all.reduce((a, b) => a + b, 0) / all.length
    const en = ['American English', 'British English'].filter((k) => l[k]).map((k) => l[k][0])
    return { src: 'MultiPic', id: 'PICTURE_' + code, en, own: own ? [own[0]] : [], sure: own ? own[1] : mean, all: [mean, all.length] }
  })
}

export function arasaac(en, own, tested, pass = RULES.pass) {
  const names = (e) => [...new Set(e.keywords.filter((q) => q.keyword).map((q) => q.keyword.trim()))]
  const mine = new Map(own.map((e) => [e._id, e]))
  const out = []
  for (const e of en) {
    if (e.sex || e.violence || !e.keywords.length) continue
    const m = mine.get(e._id)
    const row = { src: 'ARASAAC', id: String(e._id), en: names(e), own: m ? [...names(m), ...m.keywords.filter((q) => q.plural).map((q) => q.plural)] : [], synsets: e.synsets, tags: e.tags, line: e.schematic }
    const t = tested.one[row.id],
      near = tested.some[row.id]
    if (t) {
      // (another word for the same thing is not a failure: the study counted only the very word)
      row.sure = t[3] >= 0.6 ? Math.max(t[0], t[2]) : t[0]
      if (t[0] < pass) row.said = [t[1], t[2]]
    } else if (near) row.word = near
    // (what kind of word each English name is: water is a drink, to water is work in the garden)
    row.kinds = {}
    for (const q of e.keywords) if (q.keyword) row.kinds[key(q.keyword)] ??= { 2: 'noun', 3: 'verb', 4: 'adjective' }[q.type]
    out.push(row)
  }
  return out
}

export const mulberry = (csv) =>
  table(csv, ',').map((r) => ({ src: 'Mulberry', id: r['symbol-en'], en: [r['symbol-en'].replace(/_,_to$/, '').replace(/_\d+[a-z]?$/, '').replaceAll('_', ' ').replaceAll(' ,', '')], own: [], kind: r['symbol-en'].endsWith('_,_to') ? 'verb' : { Verb: 'verb', VerbComplex: 'verb' }[r.grammar] })) // (its nouns are also heavy and fast)

/** an answer of Global Symbols */
export const symbols = (src, answer) =>
  answer
    .filter((x) => /^https:\/\/globalsymbols\.com\//.test(x.picto?.image_url || ''))
    .map((x) => ({ src, id: String(x.picto.id), en: [x.text.replace(/\s*\d+$/, '').trim()], own: [], url: x.picto.image_url, kind: src === 'Sclera' || src === 'Jellow' ? undefined : x.picto.part_of_speech }))

/** drawn beside anything to point at it, to hold it or to say no: no picture of a word */
const HELP = ['arrow_straight', 'curved arrow', 'correct', 'incorrect', 'stick', 'rope', 'finger', 'question_mark']
let usual = null
/** how often a thing is drawn whatever the word is (a man is in 18 of 100 games) */
function usually(data) {
  if (usual?.of === data) return usual
  usual = { of: data, share: {} }
  let games = 0
  for (const [g, , l] of Object.values(data.words)) {
    games += g
    for (const [i, u] of l) usual.share[i] = (usual.share[i] || 0) + u
  }
  for (const i in usual.share) usual.share[i] /= games
  return usual
}

/** what people picked to draw for the word so that another would guess it */
function drawn(data, senses, most) {
  const wanted = formsOf(senses)
  let games = 0,
    phrases = 0
  const icons = {}
  for (const w of wanted) {
    const x = Object.hasOwn(data.words, w) && data.words[w]
    if (!x) continue
    games += x[0]
    phrases += x[1]
    for (const [i, u, h] of x[2]) icons[i] = [(icons[i]?.[0] || 0) + u, (icons[i]?.[1] || 0) + h]
  }
  if (games < 30) return [] // (too few: what is seen belongs to the phrases it was met in)
  const base = usually(data).share
  const l = Object.entries(icons)
    // what is drawn for this word far more than for any other
    .filter(([i, [u]]) => !HELP.includes(i) && u >= 0.4 * games && u / games >= 5 * base[i])
    .sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1])
  // (two things drawn as often are one drawing together, a box and a bow: neither of them alone was tested)
  const self = l.find(([i]) => wanted.has(key(i.replaceAll('_', ' ')))) // (the thing itself needs no company)
  const kept = self ? [self] : l.filter(([, [u, h]]) => u >= 0.6 * l[0][1][0] && h >= 0.6 * u).slice(0, most)
  return kept.map(([i, [u, h]]) => ({ src: 'Iconary', near: false, id: i, en: [i.replaceAll('_', ' ')], own: [], url: data.icons[i], wide: phrases >= 10 && games >= 40 && kept.length === 1, piece: kept.length > 1, share: u / games, sure: h / u, games }))
}

const LOOSE = new Set('circle square outline line text list file content device off on plus minus clock box rounded regular simple alt variant and the of a to in 2 3'.split(' '))
/** what screens use for the word: a habit of designers, not a test of people. Only what at least three of the sets agree on. */
function signs(data, senses, off, most) {
  const wanted = formsOf(senses)
  const all = []
  for (const [src, l] of Object.entries(data)) {
    if (off.includes(src)) continue
    for (const [name, tags] of l) {
      const words = key(name.replaceAll('-', ' '))
      const other = !wanted.has(words)
      const filed = tags ? tags.split('|') : []
      const at = filed.findIndex((x) => wanted.has(x))
      if (other && at < 0) continue
      const root = (w) => w.slice(0, 6) // (magnify, magnifier)
      const mine = words.split(' ').filter((w) => !LOOSE.has(w) && !wanted.has(w)).map(root)
      const known = new Set([...mine, ...filed.flatMap((x) => key(x).split(' ')).filter((w) => !LOOSE.has(w) && !wanted.has(w)).map(root)])
      all.push({ src, name, other, at: Math.max(at, 0), long: name.split('-').length, mine, known })
    }
  }
  const common = (a, b) => (!a.other && !b.other ? 1 : 0) + (a.mine.filter((w) => b.known.has(w)).length + b.mine.filter((w) => a.known.has(w)).length) / (a.mine.length + b.mine.length || 1) + [...a.known].filter((w) => b.known.has(w)).length / Math.sqrt(a.known.size * b.known.size || 1)
  const alike = (a, b) => (!a.other && !b.other) || a.mine.some((w) => b.known.has(w)) || b.mine.some((w) => a.known.has(w))
  // the one the others are most like, and in every set the nearest to it
  for (const c of all) {
    const by = {}
    for (const d of all) if (d.src !== c.src && alike(c, d)) by[d.src] = Math.max(by[d.src] || 0, common(c, d))
    c.by = Object.keys(by).length
    c.much = Object.values(by).reduce((a, b) => a + b, 0)
  }
  const hub = all.filter((c) => c.by >= 2).sort((a, b) => a.other - b.other || b.by - a.by || b.much - a.much || a.long - b.long)[0]
  if (!hub) return []
  const out = []
  const exact = hub.by >= 3 || all.some((c) => !c.other)
  for (const src of Object.keys(data)) {
    const l = all.filter((c) => c.src === src && (c === hub || alike(c, hub))).sort((a, b) => (b === hub) - (a === hub) || common(b, hub) - common(a, hub) + 0.2 * (a.long - b.long) || a.long - b.long || a.at - b.at)
    for (const f of l.slice(0, most)) out.push({ src, near: !exact, why: exact ? undefined : 'around', sign: true, id: f.name, en: [f.name.replaceAll('-', ' ')], own: [], url: SIGNS[src].replace('%s', f.name) })
  }
  return new Set(out.map((c) => c.src)).size >= 3 ? out : []
}

const without = ({ synsets, tags, line, kinds, ...e }) => e

/** a Hebrew word without what changes between its forms: לחפש and חיפוש, דג and דגים */
const bone = (w) => (/^[א-ת]/.test(w) ? w.replace(/^ל(?=...)/, '').replace(/(?<=.)[וי]/g, '') : w)
const END_OF = /^(ה|ת|מ|ות|ימ|s|es)?$/
const near2 = (a, b) => a === b || (a.length > 1 && b.startsWith(a) && END_OF.test(b.slice(a.length))) || (b.length > 1 && a.startsWith(b) && END_OF.test(a.slice(b.length)))
/** how well a name in the asked language is the asked word: 3 in itself or as many, 2 in another form of its root, 1 only as a part of a longer name (or, when a phrase was asked, one of its words), 0 not */
export function named(own, label) {
  const l = key(label).split(' ')
  let best = 0
  for (const o of own) {
    const n = key(o).split(' ')
    const has = (f) => l.every((w) => n.some((x) => near2(f(x), f(w))))
    if (has((x) => x)) best = Math.max(best, n.length === l.length ? 3 : 1)
    else if (has(bone)) best = Math.max(best, n.length === l.length ? 2 : 1)
    else if (l.length > 1 && l.some((w) => n.some((x) => near2(bone(x), bone(w))))) best = Math.max(best, 1)
  }
  return best
}

/** the pictures of a row, best first, and the other things the word itself is the name of */
function found(all, label, senses, rules, data) {
  const bySense = [...formsOf(senses)]
  const mine = label ? key(label) : null
  let hits = []
  const others = []
  for (const e of all) {
    const names = e.en.map(key),
      own = e.own.map(key)
    let fit = 0
    if (senses.length) for (const s of bySense) fit = Math.max(fit, names[0] === s ? 1 : names.includes(s) ? 0.8 : 0)
    else fit = mine === own[0] || mine === names[0] ? 1 : own.includes(mine) || names.includes(mine) ? 0.8 : 0
    if (fit) hits.push([fit, e])
    else if (senses.length && mine && own.includes(mine)) others.push(e.en[0])
  }
  // the same thing by another name (one and the same meaning in WordNet)
  const meant = new Set(hits.filter((h) => h[0] === 1).flatMap((h) => h[1].synsets || []))
  let have = new Set(hits.map((h) => h[1]))
  for (const e of all) if (!have.has(e) && (e.synsets || []).some((s) => meant.has(s))) hits.push([0.7, e])
  if (!hits.length) {
    // nothing has that name: what has it in its name, or is filed under it. Only a lead.
    const sets = (senses.length ? senses : [label]).map((s) => key(s).split(' '))
    for (const e of all) {
      const names = [...e.en, ...(senses.length ? [] : e.own)].map((x) => key(x).split(' '))
      const tags = (e.tags || []).map(key)
      if (sets.some((s) => names.some((n) => s.every((w) => n.includes(w))))) hits.push([0.4, e])
      else if (sets.some((s) => tags.includes([...s].sort().join(' ')))) hits.push([0.2, e])
    }
  }
  hits = hits.map((h, i) => [...h, i])
  // Is it this meaning of the word? The names in the asked language tell, and what kind of word it is.
  const fits = (e) => (senses.length && mine ? named(e.own, label) : 0)
  const top = Math.max(0, ...hits.map((h) => (h[0] >= 0.8 ? fits(h[1]) : 0)))
  const kindOf = (e) => e.kind || (e.kinds && bySense.map((s) => e.kinds[s]).find(Boolean)) || (e.src === 'MultiPic' ? 'noun' : undefined)
  const count = {}
  for (const [f, e] of hits) if (f >= 0.5 && top && fits(e) >= top && kindOf(e)) count[kindOf(e)] = (count[kindOf(e)] || 0) + (key(e.own[0]) === mine ? 3 : 1)
  const kind = Object.keys(count).sort((a, b) => count[b] - count[a])[0]
  const names = new Set(hits.filter((h) => h[0] >= 0.5 && h[1].own.length).map((h) => bone(key(h[1].own[0]))))
  const doubt = (fit, e) => {
    if (fit < 0.5) return 'around' // it only has the word in its name
    if (e.en[0]?.endsWith('?') || e.own[0]?.endsWith('?')) return 'question'
    if (!senses.length || !mine) return
    if (e.own.length) return top ? (fits(e) >= top ? undefined : 'other') : names.size > 1 && !mine.includes(' ') ? 'other' : undefined // the same word in English, another one here
    if (fit < 0.8 && key(e.en[0]).includes(' ')) return 'around'
    if (kind && kindOf(e) && kindOf(e) !== kind) return 'kind'
    if (kind === 'noun' && /(ing|ed)$/.test(key(e.en[0])) && !senses.map(key).includes(key(e.en[0]))) return 'kind'
  }
  hits = hits.map(([fit, e, i]) => [fit, e, i, doubt(fit, e)])
  hits.sort((a, b) => !!a[3] - !!b[3] || b[0] - a[0] || (key(b[1].own[0]) === mine) - (key(a[1].own[0]) === mine) || (b[1].sure || 0.5) - (a[1].sure || 0.5) || !!a[1].line - !!b[1].line || a[2] - b[2])
  const taken = {},
    seen = new Set(),
    out = []
  for (const [fit, e, , why] of hits) {
    const at = e.src + (why ? '?' : '')
    // (one and many of the same thing, of the same hand)
    const same = e.src + ' ' + key(e.en[0]).replace(/s$/, '')
    if (!e.own.length && seen.has(same) && taken[at] >= 2) continue
    seen.add(same)
    taken[at] = (taken[at] || 0) + 1
    if (taken[at] <= (why ? 3 : rules.most || SOURCES[e.src].most)) out.push({ ...without(e), near: !!why, why })
  }
  const words = senses.length ? senses : hits.slice(0, 3).map((h) => h[1].en[0])
  if (!rules.off.includes('Iconary')) out.push(...drawn(data.drawn, words, rules.most || 4))
  return { cards: out, others: [...new Set(others)].sort().slice(0, 5), words }
}

/** 1 a vote; one that people were tested on counts double, or three times when many sources are compared */
function weigh(cards, r, label) {
  const strong = r.strong || (new Set(cards.filter((c) => !c.near && !c.sign).map((c) => c.src)).size >= 3 ? 3 : 2)
  for (const c of cards) {
    c.weight = 1
    if (c.src === 'Iconary') {
      if (c.wide && c.share >= 0.5 && c.sure >= r.pass) c.weight = strong
    } else if (c.sure !== undefined) c.weight = c.sure >= r.pass ? strong : c.sure < r.fail ? r.low : 1
    if (c.src === 'MultiPic' && c.own[0] && !named(c.own, label)) {
      // they agreed, but on another word
      c.called = c.own[0]
      c.weight = Math.min(1, c.weight)
    }
    if (c.sign) c.weight = r.habit
    if (c.near) c.weight = r.near
    c.strong = c.weight === strong && c.sure >= r.pass && !c.sign && !c.near
  }
}

/** a row of cards for one word, or one part of a phrase */
export function look(data, label, senses, rules = RULES) {
  const all = data.all.filter((e) => !rules.off.includes(e.src))
  const { cards, others, words } = found(all, label, senses, rules, data)
  weigh(cards, rules, label)
  const wanted = rules.signs === 'always' || (rules.signs === 'lack' && !cards.some((c) => c.strong))
  if (wanted && data.signs) {
    cards.push(...signs(data.signs, words, rules.off, rules.most || 1))
    weigh(cards, rules, label)
  }
  for (const c of cards) c.key = c.src + ':' + c.id
  return { cards, others }
}

/** what a word of the asked language may mean, in English, the commonest first; and names near it when it is no name */
export function meanings(all, label) {
  const mine = key(label)
  const count = new Map(),
    near = new Map()
  // (a name that other collections use too is the plain one: happy, not content)
  const plain = new Set(all.filter((e) => e.src === 'Mulberry' || e.src === 'MultiPic').flatMap((e) => e.en.map((n) => n.toLowerCase())))
  for (const e of all) {
    const own = e.own.map(key)
    const at = own.indexOf(mine)
    const name = e.en[0]?.toLowerCase()
    if (!name) continue
    if (at >= 0) {
      const best = plain.has(name) || at ? name : e.en.map((n) => n.toLowerCase()).find((n) => plain.has(n)) || name
      const x = count.get(best) || { en: best, n: 0, card: without(e) }
      x.n += (at === 0 ? 2 : 1) + (e.src === 'MultiPic' ? 2 : 0)
      count.set(best, x)
    } else if (mine.length > 2) {
      const i = own.findIndex((o) => o.split(' ').includes(mine))
      if (i >= 0 && !near.has(name)) near.set(name, { en: name, own: e.own[i], card: without(e) })
    }
  }
  return { sure: [...count.values()].sort((a, b) => b.n - a.n).slice(0, 8), near: [...near.values()].sort((a, b) => a.own.length - b.own.length).slice(0, 6) }
}

/** the vote: groups = {id: {name, cards: [key], part?: [key]}}. One collection is one voter in a group. */
export function vote(cards, groups, take) {
  const by = new Map(cards.map((c) => [c.key, c]))
  const tally = groups
    .map((g) => {
      const l = g.cards.map((k) => by.get(k)).filter(Boolean)
      const best = {}
      for (const c of l) best[c.src] = Math.max(best[c.src] || 0, c.weight)
      const strong = l.filter((c) => c.strong)
      const top = (x) => Math.max(0, ...x.map((c) => c.sure))
      return {
        ...g,
        l,
        votes: Object.values(best).reduce((a, b) => a + b, 0),
        sources: Object.keys(best).length,
        hands: new Set(l.filter((c) => !c.sign && !c.near).map((c) => c.src)).size,
        named: top(strong.filter((c) => c.src !== 'Iconary')),
        guessed: top(strong),
      }
    })
    .filter((g) => g.l.length)
    .sort((a, b) => b.votes - a.votes || b.guessed - a.guessed)
  const all = tally.reduce((a, g) => a + g.votes, 0)
  const won = tally.find((g) => g.id === take) || tally[0]
  if (!won) return { tally, all, ground: 'none' }
  const others = Math.max(0, ...tally.filter((g) => g !== won).map((g) => g.votes))
  const tie = !take && tally.length > 1 && tally[1].votes === won.votes && !!tally[1].guessed === !!won.guessed
  let ground = 'weak'
  if (won.named) ground = 'tested'
  else if (won.guessed) ground = 'guessed'
  else if (won.votes > others && won.hands >= 2 && won.votes >= 0.5 * all) ground = 'agreed'
  else if (won.votes >= others && won.sources >= 2 && won.hands < 2) ground = 'habit'
  return { tally, all, won, ground, tie, behind: won.votes < tally[0].votes }
}
