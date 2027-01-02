// The word a person writes, and the pictures that people read as that word. The table (data/read.json) is made the other way round
// from a search: every picture that was shown to people without a word is filed under what most of them WROTE, not under the name its maker gave it.
import { key } from './engine.js'

const uniq = (l) => [...new Set(l)]
const cut = (w, end, ...put) => (w.length - end.length >= 2 && w.endsWith(end) ? put.map((p) => w.slice(0, -end.length) + p) : [])
/** the word without the letter that joins it to the sentence: הכלב, בבית. (Not ל, ש, כ, מ: לעוף is to fly and no bird, כחול is blue and no sand.) */
const bare = (w) => [w.replace(/^[הוב](?=...)/, '')].filter((x) => x !== w)
/** one and many: ילדים and ילד, תמונות and תמונה */
const many = (w) => (w.length < 3 ? [w] : uniq([w, ...cut(w, 'ימ', ''), ...cut(w, 'יות', 'ית', 'יה'), ...cut(w, 'ות', 'ה', 'ת', ...(w.length > 4 && !w.endsWith('יות') ? [''] : [])), ...(w.endsWith('י') ? [] : [w + 'ימ'])]))
/** מטריה and מטרייה, לויתן and לווייתן: only a doubled letter */
const single = (w) => (w.length < 5 ? w : w.replace(/יי/g, 'י').replace(/וו/g, 'ו'))
/** he and she, "of", and a spelling without ו and י: near, but it may be another word (מגב is no מגבת), so it is offered and not taken */
const loose = (w) => uniq([w, ...many(w), w + 'ות', ...cut(w, 'ה', '', 'ות'), ...cut(w, 'ות', ''), ...cut(w, 'ת', '', 'ה'), ...cut(w, 'י', 'ימ', '')])
const thin = (w) => w[0] + w.slice(1).replace(/[וי]/g, '')
/** the root of an act, whatever its form: לחפש, מחפש, חיפוש, חיפש */
const root = (w) => w.replace(/^(לה|ל)(?=...)/, '').replace(/^[מתינא](?=...)/, '').replace(/[וי]/g, '')

const hebrew = (w) => /^[א-ת]/.test(w)
const each = (k, f) => k.split(' ').reduce((l, w) => l.flatMap((a) => f(w).map((x) => (a ? a + ' ' + x : x))), [''])

/** the table, ready to be asked */
export function open(rows) {
  const [is, one, slim, acts, en] = [1, 2, 3, 4, 5].map(() => new Map())
  const put = (m, k, x) => (m.get(k) || m.set(k, []).get(k)).push(x)
  rows.forEach((row, i) => {
    row.he.forEach((name, at) => {
      const k = key(name),
        x = { row, at, i }
      put(is, k, x)
      put(one, single(k), x)
      if (k.includes(' ')) return
      if (k.length > 3) put(slim, thin(k), x)
      if (row.act && !at) put(acts, root(k), x)
    })
    row.en.forEach((name, at) => put(en, key(name), { row, at, i }))
  })
  return { rows, is, one, slim, acts, en }
}

const best = (l) => {
  const by = new Map()
  for (const x of l) if (!by.has(x.i) || by.get(x.i).at > x.at) by.set(x.i, x)
  return [...by.values()].sort((a, b) => !!a.at - !!b.at || a.i - b.i).map((x) => x.row)
}
/** the meanings a word has in the table, the likeliest first. sure: false when it is only a word like it, to be offered and not taken. */
export function meant(t, label) {
  const k = key(label)
  const got = (l, sure = true) => (l.length ? { rows: best(l).slice(0, sure ? 6 : 3), sure } : null)
  const none = { rows: [], sure: true }
  if (!k) return none
  if (!hebrew(k)) return got(t.en.get(k) || t.en.get(k.replace(/s$/, '')) || []) || none
  const thing = (l) => l.filter((x) => !x.row.act) // (לבנות is to build, not many of לבן)
  const of = (l) => l.flatMap((x) => t.one.get(single(x)) || [])
  if (k.includes(' ')) return got(t.is.get(k) || of([k])) || got(of(each(k, (w) => uniq([w, ...many(w), ...bare(w)])))) || none
  return (
    got(t.is.get(k) || []) ||
    got(thing(of([k]))) ||
    got(thing(of(many(k)))) ||
    got(thing(of(bare(k)))) ||
    got(thing(of(bare(k).flatMap(many)))) ||
    got([...thing(of(loose(k))), ...(k.length > 3 ? t.slim.get(thin(k)) || [] : []), ...(root(k).length > 2 ? t.acts.get(root(k)) || [] : [])], false) || none
  )
}

/** words that join the words of a phrase and have no picture of their own */
const JOIN = new Set('של את עם על אל או גם לא זה זאת the a of to in on with and or'.split(' '))
export const parts = (label) => label.trim().split(/\s+/).filter((w) => w && !JOIN.has(key(w)))
/** in a phrase the word after the thing mostly says what it is like: in גבות דקות thin comes before minutes */
export const quality = (row) => row.he.some((x) => x === row.he[0] + 'ה')
