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
/** research: people were asked. pro: made by professionals to be understood. habit: what screens are used to */
export const SOURCES = {
  MultiPic: { kind: 'research', name: 'MultiPic', by: 'BCBL, ספרד', link: 'https://www.bcbl.eu/databases/multipic/', most: 2 },
  ARASAAC: { kind: 'pro', name: 'ARASAAC', by: 'ממשלת אראגון; 1,525 ציורים נבדקו במחקר', link: 'https://arasaac.org', most: 4 },
  Iconary: { kind: 'research', name: 'Iconary', by: 'מכון Allen; משחקי ניחוש', link: 'https://github.com/allenai/iconary', most: 4 },
  Mulberry: { kind: 'pro', name: 'Mulberry', by: 'Steve Lee', link: 'https://mulberrysymbols.org', most: 3 },
  Sclera: { kind: 'pro', name: 'Sclera', by: 'Sclera NPO, בלגיה', link: 'https://www.sclera.be', most: 3 },
  Tawasol: { kind: 'pro', name: 'Tawasol', by: 'Mada, קטאר', link: 'https://globalsymbols.com/symbolsets/tawasol', most: 3 },
  Jellow: { kind: 'pro', name: 'Jellow', by: 'IDC, הודו', link: 'https://jellow.org', most: 3 },
  PiCom: { kind: 'pro', name: 'PiCom', by: 'Sensory App House', link: 'https://globalsymbols.com/symbolsets/picom-symbols', most: 3 },
  Lucide: { kind: 'habit', name: 'Lucide', by: 'אייקונים למסכים', link: 'https://lucide.dev', most: 2 },
  Phosphor: { kind: 'habit', name: 'Phosphor', by: 'אייקונים למסכים', link: 'https://phosphoricons.com', most: 2 },
  Tabler: { kind: 'habit', name: 'Tabler', by: 'אייקונים למסכים', link: 'https://tabler.io/icons', most: 2 },
  Material: { kind: 'habit', name: 'Material', by: 'אייקונים למסכים', link: 'https://pictogrammers.com/library/mdi/', most: 2 },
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
    out.push(row)
  }
  return out
}

export const mulberry = (csv) =>
  table(csv, ',').map((r) => ({ src: 'Mulberry', id: r['symbol-en'], en: [r['symbol-en'].replace(/_,_to$/, '').replace(/_\d+[a-z]?$/, '').replaceAll('_', ' ').replaceAll(' ,', '')], own: [] }))

/** an answer of Global Symbols */
export const symbols = (src, answer) =>
  answer
    .filter((x) => /^https:\/\/globalsymbols\.com\//.test(x.picto?.image_url || ''))
    .map((x) => ({ src, id: String(x.picto.id), en: [x.text.replace(/\s*\d+$/, '').trim()], own: [], url: x.picto.image_url }))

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
  return Object.entries(icons)
    .filter(([i, [u]]) => u >= 0.2 * games && i !== 'correct' && i !== 'incorrect')
    .sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1])
    .slice(0, most)
    .map(([i, [u, h]]) => ({ src: 'Iconary', near: false, id: i, en: [i.replace('_straight', '').replaceAll('_', ' ')], own: [], url: data.icons[i], wide: phrases >= 10 && games >= 40, share: u / games, sure: h / u, games }))
}

/** what screens use for the word: a habit of designers, not a test of people */
function signs(data, senses, off, most) {
  const wanted = formsOf(senses)
  const out = []
  for (const [src, l] of Object.entries(data)) {
    if (off.includes(src)) continue
    const fits = []
    for (const [name, tags] of l) {
      const other = !wanted.has(key(name.replaceAll('-', ' ')))
      const filed = tags ? tags.split('|') : []
      const at = filed.findIndex((x) => wanted.has(x))
      if (!other || at >= 0) fits.push([other, Math.max(at, 0), name.split('-').length, name])
    }
    fits.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (a[3] < b[3] ? -1 : 1))
    for (const f of fits.slice(0, most)) out.push({ src, near: false, sign: true, id: f[3], en: [f[3].replaceAll('-', ' ')], own: [], url: SIGNS[src].replace('%s', f[3]) })
  }
  // (a habit is what most of them do)
  return new Set(out.map((c) => c.src)).size >= 3 ? out : []
}

const without = ({ synsets, tags, line, ...e }) => e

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
  hits.sort((a, b) => b[0] - a[0] || (b[1].sure || 0.5) - (a[1].sure || 0.5) || !!a[1].line - !!b[1].line || a[2] - b[2])
  const taken = {},
    out = []
  for (const [fit, e] of hits) {
    taken[e.src] = (taken[e.src] || 0) + 1
    if (taken[e.src] <= (rules.most || SOURCES[e.src].most)) out.push({ ...without(e), near: fit < 0.5 })
  }
  const words = senses.length ? senses : hits.slice(0, 3).map((h) => h[1].en[0])
  if (!rules.off.includes('Iconary')) out.push(...drawn(data.drawn, words, rules.most || 4))
  return { cards: out, others: [...new Set(others)].sort().slice(0, 5), words }
}

/** whether people used the asked word: the same beginning is enough (a brow, brows) */
const sameWord = (a, b) => key(a).split(' ').some((x) => key(b).split(' ').some((y) => x.slice(0, 2) === y.slice(0, 2)))

/** 1 a vote; one that people were tested on counts double, or three times when many sources are compared */
function weigh(cards, r, label) {
  const strong = r.strong || (new Set(cards.filter((c) => !c.near && !c.sign).map((c) => c.src)).size >= 3 ? 3 : 2)
  for (const c of cards) {
    c.weight = 1
    if (c.src === 'Iconary') {
      if (c.wide && c.share >= 0.5 && c.sure >= r.pass) c.weight = strong
    } else if (c.sure !== undefined) c.weight = c.sure >= r.pass ? strong : c.sure < r.fail ? r.low : 1
    if (c.src === 'MultiPic' && c.own[0] && !sameWord(c.own[0], label)) {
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
    cards.push(...signs(data.signs, words, rules.off, rules.most || 2))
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
  for (const e of all) {
    const own = e.own.map(key)
    const at = own.indexOf(mine)
    const name = e.en[0]?.toLowerCase()
    if (!name) continue
    if (at >= 0) {
      const x = count.get(name) || { en: name, n: 0, card: without(e) }
      x.n += (at === 0 ? 2 : 1) + (e.src === 'MultiPic' ? 2 : 0)
      count.set(name, x)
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
