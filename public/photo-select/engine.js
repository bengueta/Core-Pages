// The collections, and the search in them by the names their makers gave. What people were tested on is in read.js and comes first;
// this is the free search beside it, for a word the table does not have or for more to choose from.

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
  MultiPic: { kind: 'research', name: 'MultiPic', by: 'BCBL, ספרד. ציורים שדוברי עברית נתנו להם שם', link: 'https://www.bcbl.eu/databases/multipic/', most: 2, free: ['לא צוין רישיון', '', null] },
  ARASAAC: { kind: 'research', name: 'ARASAAC', by: 'ממשלת אראגון. חלק מהציורים נבדקו על אנשים', link: 'https://arasaac.org', most: 3, free: ['CC BY-NC-SA 4.0', 'https://creativecommons.org/licenses/by-nc-sa/4.0/', false] },
  Photo: { kind: 'research', name: 'צילומים', by: 'Moreno-Martínez ו-Montoro. אנשים בספרד ובאיטליה נתנו להם שם', link: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3360784/', most: 0, free: ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', true] },
  Emoji: { kind: 'research', name: 'אמוג׳י (Twemoji)', by: 'נבדקו על אנשים בציור דומה', link: 'https://github.com/twitter/twemoji', most: 0, free: ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', true] },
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
/** an emoji by the numbers of its signs, the way its file is named */
export const code = (e) => [...(e.includes('\u200d') ? e : e.replaceAll('\ufe0f', ''))].map((c) => c.codePointAt(0).toString(16)).join('-')
export const LANGUAGES = {
  he: ['עברית', 'Hebrew'], en: ['אנגלית', 'American English'], ar: ['ערבית', 'Lebanese Arabic'], ru: ['רוסית', 'Russian'],
  fr: ['צרפתית', 'French'], es: ['ספרדית', 'Spanish'], de: ['גרמנית', 'German'], it: ['איטלקית', 'Italian'],
  pt: ['פורטוגזית', 'Portuguese'], uk: ['אוקראינית', 'Ukranian'], pl: ['פולנית', 'Polish'], tr: ['טורקית', 'Turkish'],
}

/** least: how many of the people have to have read a picture as the word. product: only what may go into a product that is sold */
export const RULES = { least: 0.5, most: 0, product: false, off: [] }
/** the bar of the ISO standard for signs */
export const PASS = 0.67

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

export function arasaac(en, own) {
  const names = (e) => [...new Set(e.keywords.filter((q) => q.keyword).map((q) => q.keyword.trim()))]
  const mine = new Map(own.map((e) => [e._id, e]))
  const out = []
  for (const e of en) {
    if (e.sex || e.violence || !e.keywords.length) continue
    const m = mine.get(e._id)
    const row = { src: 'ARASAAC', id: String(e._id), en: names(e), own: m ? [...names(m), ...m.keywords.filter((q) => q.plural).map((q) => q.plural)] : [], synsets: e.synsets, tags: e.tags, line: e.schematic, kinds: {} }
    // (what kind of word each English name is: water is a drink, to water is work in the garden)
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

/** what screens use for the word: a habit of designers, not a test of people. Only a sign that has the very name, and only when three of the sets have one. */
function signs(data, senses, off) {
  const wanted = formsOf(senses)
  const out = []
  for (const [src, l] of Object.entries(data)) {
    const name = !off.includes(src) && l.map((x) => (Array.isArray(x) ? x[0] : x)).find((n) => wanted.has(key(n.replaceAll('-', ' '))))
    if (name) out.push({ src, near: false, sign: true, id: name, en: [name.replaceAll('-', ' ')], own: [], url: SIGNS[src].replace('%s', name) })
  }
  return out.length >= 3 ? out : []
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
function found(all, label, senses, rules) {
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
  return { cards: out, others: [...new Set(others)].sort().slice(0, 5), words }
}

/** the pictures the collections call by the word. told(src, id): what people wrote when they saw this very picture, when that is known */
export function look(data, label, senses, rules = RULES, told = () => null) {
  const all = data.all.filter((e) => !rules.off.includes(e.src))
  const { cards, words } = found(all, label, senses, rules)
  if (data.signs) cards.push(...signs(data.signs, words, rules.off))
  for (const c of cards) {
    c.key = c.src + ':' + c.id
    if (c.src === 'MultiPic') c.called = [c.own[0] || c.en[0], c.sure]
    else c.called = told(c.src, c.id)
  }
  return cards.sort((a, b) => a.near - b.near || !!a.sign - !!b.sign)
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
