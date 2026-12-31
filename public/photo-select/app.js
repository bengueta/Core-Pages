import * as E from './engine.js'
import * as S from './sources.js'
import * as K from './pack.js'
import * as R from './read.js'

// ── small things ──
const $ = (id) => document.getElementById(id)
function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k === 'hue') e.style.setProperty('--hue', v)
    else if (v === true) e.setAttribute(k, '')
    else if (v !== false && v != null) e.setAttribute(k, v)
  }
  e.append(...kids.flat().filter((k) => k != null && k !== false))
  return e
}
const pct = (x) => Math.round(100 * x) + '%'
const read = (k, d) => {
  try {
    return { ...d, ...JSON.parse(localStorage.getItem('photo-select:' + k) || '{}') }
  } catch {
    return d
  }
}
const write = (k, v) => {
  try {
    localStorage.setItem('photo-select:' + k, JSON.stringify(v))
  } catch {}
}

const PACK = { formats: ['png'], sizes: [512], behind: 'around' }
const VIEW = { lang: 'he', theme: 'dark', tile: '#ffffff' }
let rules = read('rules-2', E.RULES)
let view = read('view-2', VIEW)
let pack = read('pack-2', PACK)
let words = []
let table = null // what people read (data/read.json)
let filed = new Map() // a picture → what people called it
let rest = null // the lists of the collections, only when they are asked for
let run = 0

const nameOf = (row) => row.he[0] + '|' + row.en[0]
const save = () => write('words-2', { list: words.map((w) => ({ label: w.label, at: w.at, parts: w.parts.map((p) => ({ label: p.label, row: p.row && nameOf(p.row), take: p.take, senses: p.typed })) })) })

// ── what a picture is worth ──
const LEVEL = {
  high: { name: 'עבר מחקר', icon: 'people' },
  mid: { name: 'רוב האנשים הבינו', icon: 'people' },
  low: { name: 'רק חלק הבינו', icon: 'people' },
  pro: { name: 'לא נבדק', icon: 'pen' },
  habit: { name: 'הרגל של מסכים', icon: 'screen' },
}
const level = (c) => (c.sign ? 'habit' : c.share === undefined || c.like ? 'pro' : c.share >= E.PASS ? 'high' : c.share >= 0.5 ? 'mid' : 'low')
const WHO = { H: 'דוברי עברית', D: 'כ-60 אנשים בספרד', P: '39 אנשים בספרד', E: '25 עד 30 אנשים בארה״ב', I: 'אנשים בספרד ובאיטליה' }
const WHERE = { H: 'בעברית', D: 'בספרד', P: 'בספרד', E: 'בארה״ב', I: 'בספרד ובאיטליה' }
const FROM = { A: 'ARASAAC', M: 'MultiPic', E: 'Emoji', U: 'Mulberry', P: 'Photo' }
/** a picture of the table as a card */
function card(row, [s, id, share, study, again], more = {}) {
  const src = FROM[s]
  const c = { src, id: s === 'M' ? 'PICTURE_' + id : id, en: row.en, own: [row.he[0]], share, study, again, ...more }
  c.key = c.src + ':' + c.id
  return c
}
/** what the table has for a meaning, the best first */
function known(row) {
  const l = (row.read || []).map((r) => card(row, r))
  if (row.pick) {
    const [s, id, share, how] = row.pick
    l.push(card(row, [s, id, share, how === '=' ? (s === 'E' ? 'E' : 'D') : undefined], { like: how === '~', hard: !!row.hard }))
  }
  if (row.sign) l.push({ src: 'Lucide', id: row.sign, en: [row.sign.replaceAll('-', ' ')], own: [row.he[0]], sign: true, key: 'Lucide:' + row.sign, url: E.SIGNS.Lucide.replace('%s', row.sign) })
  return l
}
const fits = (c) => !rules.off.includes(c.src) && (!rules.product || E.SOURCES[c.src].free[2] === true) && !(c.study && c.share < rules.least && c.share >= 0.5)
/** the pictures offered for a part of the words, the best first */
function offered(p) {
  const good = (l) => l.filter((c) => fits(c) && !p.bad.has(c.key))
  const mine = p.row ? good(known(p.row)) : []
  // (nothing in the table that may be shown: what the collections call by the word)
  return mine.length ? mine : good((p.cards || []).filter((c) => !c.near))
}
/** the one that is shown large: the person's choice, or else the best */
function answer(p) {
  const l = offered(p)
  return (p.take && [...l, ...(p.cards || []).filter(fits)].find((c) => c.key === p.take)) || l[0] || null
}
function why(c) {
  if (c.sign) return 'ככה רגילים לצייר את זה באפליקציות. לא נבדק אם מבינים את זה בלי מילה.'
  if (c.like) return `ציור דומה של אותו דבר נבדק, ו-${pct(c.share)} זיהו אותו. על הציור הזה עצמו אין מספר.`
  if (c.src === 'Photo') return `זה צילום: הוא מראה איך הדבר נראה, לא איך לצייר אותו. הראו אותו בלי שום מילה לידו. בספרד ${pct(c.again[0])} כתבו לבד את המילה הזאת בשפה שלהם, ובאיטליה ${pct(c.again[1])}. המספר הגדול הוא הנמוך מהשניים.`
  if (c.share !== undefined) return `הראו את הציור בלי שום מילה לידו, ל${c.study === 'H' ? '' : '-'}${WHO[c.study]}. ${pct(c.share)} כתבו לבד את המילה הזאת${c.study === 'H' ? '' : ', בשפה שלהם'}.${c.again ? ' גם מחקר שני קיבל את אותה מילה.' : ''}${c.study === 'E' ? ' הם ראו ציור דומה מאוד של אותו אמוג׳י, לא בדיוק את זה.' : ''}`
  if (c.called) return `${pct(c.called[1])} מהאנשים שראו את הציור הזה קראו לו "${c.called[0]}".`
  if (c.hard) return 'במבחן עיוור של Claude, בלי לדעת את המילה, הציור הזה לא זוהה. זה לא מבחן על אנשים, אבל סימן שכדאי לשים מילה ליד.'
  return 'אנשי מקצוע ציירו את זה כדי שיבינו בלי מילים, אבל לא נבדק על אנשים אם זה עובד.'
}

const ICONS = {
  people: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.500 19c0-3.300 2.400-5.500 5.500-5.500s5.500 2.200 5.500 5.500zM16 11.500a2.500 2.500 0 1 0 0-5M16 14c3 0 5.300 1.700 5.500 5h-4',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  screen: 'M4 5h16v11H4zM9 20h6M12 16v4',
  down: 'M12 4v11M7 11l5 5 5-5M5 20h14',
}
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 24 24')
  s.setAttribute('aria-hidden', 'true')
  s.setAttribute('class', 'ic')
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  p.setAttribute('d', ICONS[name])
  s.append(p)
  return s
}
/** lost: what to do when the source does not give the picture */
function image(c, lost) {
  const box = h('span', { class: 'lost' }, 'טוען…')
  const fail = (e) => (lost ? lost() : e.replaceWith(h('span', { class: 'lost' }, 'לא נטען')))
  Promise.resolve(S.picture(c)).then(
    (src) => {
      const i = h('img', { alt: '', decoding: 'async', referrerpolicy: 'no-referrer' })
      i.addEventListener('error', () => fail(box))
      i.addEventListener('load', () => box.replaceWith(i))
      i.src = src
    },
    () => fail(box),
  )
  return box
}

// ── the words ──
const part = (label, found, more = {}) => ({ label, rows: found.rows, sure: found.sure, row: found.sure ? found.rows[0] || null : null, take: null, typed: [], cards: null, open: false, bad: new Set(), ...more })
function word(label) {
  const whole = R.meant(table, label)
  const l = R.parts(label)
  if (whole.rows.length || l.length < 2) return { label, at: 0, parts: [part(label, whole)] }
  return {
    label,
    at: 0,
    parts: l.map((x, i) => {
      const f = R.meant(table, x)
      // (after the thing comes mostly what it is like)
      if (i) f.rows.sort((a, b) => R.quality(b) - R.quality(a))
      return part(x, f)
    }),
  }
}
/** the English of a part, by which the collections are asked */
function senses(p) {
  if (p.typed.length) return p.typed
  if (p.row) return p.row.en.slice(0, 2)
  if (view.lang === 'en') return [p.label.toLowerCase()]
  return (view.lang === 'he' && rest.words[p.label]) || E.meanings(rest.all, p.label).sure.slice(0, 1).map((m) => m.en)
}

function state(t, again) {
  $('state').hidden = !t
  $('state').replaceChildren(t || '', again ? h('button', { class: 'quiet', onclick: again }, 'לנסות שוב') : '')
}

/** the pictures of the collections, for one part: asked for only when the table has nothing, or when more is wanted */
async function fill(p) {
  if (p.cards || p.busy) return
  p.busy = true
  if (!rest) {
    const on = new Set()
    const got = await S.load(view.lang, (n, s) => {
      s === 'on' ? on.add(n) : on.delete(n)
      state(on.size ? 'מביא את רשימות המאגרים. בפעם הראשונה זה לוקח רגע, ואז הן נשמרות במכשיר.' : '')
    })
    if (got.all.length) rest = { ...got, words: view.lang === 'he' ? await S.dictionary().catch(() => ({})) : {} }
  }
  p.busy = false
  if (!rest) {
    p.failed = true
    return
  }
  p.failed = false
  const en = senses(p)
  // (a word of another language is looked for in the table by its English)
  if (!p.row && !p.rows.length && view.lang !== 'he') {
    const rows = [...new Set(en.flatMap((s) => R.meant(table, s).rows))]
    if (rows.length) Object.assign(p, { rows, row: rows[0] })
  }
  const g = en.length ? await S.ask(en, rules.off) : { all: [], lost: [] }
  p.lost = [...new Set([...rest.lost, ...g.lost])]
  const have = new Set(p.row ? known(p.row).map((c) => c.key) : [])
  p.cards = E.look({ all: [...rest.all, ...g.all], signs: rest.signs }, p.label, en, rules, (s, id) => filed.get(s + ':' + id)).filter((c) => !have.has(c.key))
}
const more = async (p) => {
  const me = run
  draw()
  await fill(p)
  if (me === run) draw()
}

async function start(list) {
  const me = ++run
  if (!table) {
    try {
      table = R.open(await S.table())
    } catch {
      return state('הנתונים לא נטענו. ', () => start(list))
    }
    for (const row of table.rows) for (const c of known(row)) if (c.study) filed.set(c.key, [row.he[0], c.share])
    state('')
  }
  if (me !== run) return
  words = list.map((x) => {
    if (typeof x === 'string') return word(x)
    // (as it was left)
    const w = word(x.label)
    w.at = Math.min(x.at || 0, w.parts.length - 1)
    w.parts.forEach((p, i) => {
      const o = x.parts?.[i] || {}
      p.row = p.rows.find((r) => nameOf(r) === o.row) || p.row
      p.take = o.take || null
      p.typed = o.senses || []
    })
    return w
  })
  save()
  draw()
  for (const p of words.flatMap((w) => w.parts)) {
    if (offered(p).length) continue
    await fill(p)
    if (me !== run) return
    draw()
  }
}

const split = (t) => t.split(/[,،;\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 30)
$('ask').addEventListener('submit', (e) => {
  e.preventDefault()
  const l = split($('words').value)
  if (!l.length) return $('words').focus()
  $('words').blur()
  $('near').replaceChildren()
  start(l)
})
/** while a word is written: the words of the table that begin so */
$('words').addEventListener('input', () => {
  const at = $('words').value
  const cut = Math.max(at.lastIndexOf(','), at.lastIndexOf('\n')) + 1
  const k = E.key(at.slice(cut))
  const l = []
  if (table && k.length > 1) for (const row of table.rows) for (const n of view.lang === 'en' ? row.en : row.he) if (l.length < 6 && E.key(n).startsWith(k) && !l.includes(n)) l.push(n)
  $('near').replaceChildren(...l.map((n) => h('button', { class: 'chip', type: 'button', onclick: () => (($('words').value = at.slice(0, cut) + (cut ? ' ' : '') + n), $('ask').requestSubmit()) }, n)))
})

// ── the page ──
function draw() {
  $('look').replaceChildren(...words.map(wordView))
  $('hello').hidden = !!words.length
  const l = words.flatMap((w) => w.parts).map(answer).filter(Boolean)
  $('all').hidden = l.length < 2
  $('all').replaceChildren(
    h('button', { class: 'main', type: 'button', onclick: () => download(chosen()) }, icon('down'), `הורדת ${l.length} התמונות`),
    h('button', { class: 'quiet', type: 'button', onclick: copy }, 'העתקת הרשימה'),
  )
  $('only').setAttribute('aria-pressed', String(rules.product))
}
const chosen = () => words.flatMap((w) => w.parts).map((p) => [p, answer(p)]).filter((x) => x[1])
async function copy(e) {
  const t = words.map((w) => w.label + ': ' + w.parts.map((p) => ((c) => (c ? `${c.own[0] || c.en[0]} (${c.src}, ${LEVEL[level(c)].name}${c.study ? ' ' + pct(c.share) : ''})` : 'אין תמונה'))(answer(p))).join(' + ')).join('\n')
  const b = e.target
  try {
    await navigator.clipboard.writeText(t)
    b.textContent = 'הועתק'
  } catch {
    b.textContent = 'הדפדפן חסם את ההעתקה'
  }
  setTimeout(() => (b.textContent = 'העתקת הרשימה'), 1800)
}

function wordView(w, i) {
  const p = w.parts[w.at]
  return h('article', { class: 'word' },
    h('header', {}, h('h2', { dir: 'auto' }, w.label), h('button', { class: 'x', type: 'button', 'aria-label': `להסיר את ${w.label}`, onclick: () => (words.splice(i, 1), save(), draw()) }, '×')),
    w.parts.length > 1 && [
      h('div', { class: 'joined' }, w.parts.map((q, n) => {
        const c = answer(q)
        return h('button', { type: 'button', class: 'piece' + (n ? '' : ' first'), 'aria-pressed': String(n === w.at), onclick: () => ((w.at = n), save(), draw()) }, h('span', { class: 'face' }, c ? image(c, () => miss(q, c)) : h('span', { class: 'lost' }, q.busy || (!q.row && !q.cards && !q.failed) ? 'מחפש…' : 'אין')), h('b', { dir: 'auto' }, q.label))
      })),
      h('p', { class: 'hint' }, 'אין תמונה אחת לכל הביטוי. מציירים את הראשונה, ומוסיפים לה את השנייה.'),
    ],
    partView(p),
  )
}

/** the source did not give this one: the next takes its place */
function miss(p, c) {
  p.bad.add(c.key)
  draw()
}
function choose(p, row) {
  Object.assign(p, { row, take: null, cards: null, open: false, typed: [] })
  save()
  draw()
}

function partView(p) {
  const box = h('section', { class: 'part' })
  if (p.rows.length > 1 || (!p.sure && p.rows.length))
    box.append(
      h('div', { class: 'means' }, h('span', { class: 'hint' }, p.sure ? 'התכוונת ל:' : 'אולי התכוונת ל:'),
        p.rows.map((row) => {
          const c = known(row)[0]
          const other = row.he.find((n) => E.key(n) !== E.key(p.label)) || row.he[0]
          return h('button', { class: 'mean', type: 'button', 'aria-pressed': String(p.row === row), onclick: () => choose(p, row) }, h('span', { class: 'face' }, image(c)), view.lang === 'he' ? (p.sure ? other : row.he[0]) : row.en[0])
        })),
    )
  const l = offered(p)
  const c = answer(p)
  if (c) box.append(heroView(p, c))
  else if (p.failed) box.append(h('p', { class: 'hint' }, 'המאגרים לא עונים כרגע. ', h('button', { class: 'quiet', type: 'button', onclick: () => more(p) }, 'לנסות שוב')))
  else if (!p.cards) box.append(h('p', { class: 'hint' }, 'מחפש במאגרים…'))
  else if (p.row) box.append(h('p', { class: 'hint' }, rules.product ? 'אין כאן תמונה שמותר לשים במוצר שנמכר. אפשר לכבות את הסינון, ללמוד מהרעיון ולצייר לבד.' : 'התמונות מוסתרות לפי ההגדרות.'))
  else box.append(h('p', { class: 'hint' }, p.rows.length ? 'אפשר לבחור למעלה, או לכתוב את המילה באנגלית:' : 'לא מצאתי תמונה. אפשר לנסות מילה פשוטה יותר, או לכתוב אותה באנגלית:'))
  const tested = c && p.row && known(p.row).some((x) => x.key === l[0].key)
  const first = l.slice(0, tested ? 12 : 8)
  const others = first.filter((x) => x.key !== c?.key)
  if (others.length) box.append(h('div', { class: 'grid' }, others.map((x) => thumb(p, x))))
  if (!tested && c && p.row) box.append(h('p', { class: 'hint' }, 'התמונות שנבדקו אסורות במוצר שנמכר. אלה מותרות, אבל לא נבדקו.'))
  if (!p.row && c) box.append(h('p', { class: 'hint' }, 'המילה הזאת לא בטבלה הבדוקה. אלה ציורים שהמאגרים קוראים להם ככה.'))
  if (p.row || c) {
    const d = h('details', { class: 'band', open: p.open }, h('summary', {}, 'עוד מהמאגרים, לא נבדק'))
    d.addEventListener('toggle', () => {
      if (d.open === p.open) return
      p.open = d.open
      if (p.open && !p.cards) more(p)
    })
    if (p.open) d.append(restView(p, new Set(tested ? [] : first.map((x) => x.key))))
    box.append(d)
  } else if (p.cards) box.append(english(p), restView(p, new Set()))
  return box
}

function restView(p, shown) {
  if (!p.cards) return h('p', { class: 'hint' }, p.failed ? 'המאגרים לא עונים כרגע.' : 'מביא…')
  const l = p.cards.filter((c) => fits(c) && !p.bad.has(c.key) && !shown.has(c.key))
  const near = l.filter((c) => !c.near),
    far = l.filter((c) => c.near)
  return h('div', {},
    near.length ? h('div', { class: 'grid' }, near.map((c) => thumb(p, c, p.take === c.key))) : !far.length && h('p', { class: 'hint' }, 'אין עוד.'),
    far.length > 0 && [h('p', { class: 'hint' }, 'דומה בשם, כנראה משהו אחר:'), h('div', { class: 'grid far' }, far.slice(0, 12).map((c) => thumb(p, c, p.take === c.key)))],
    p.lost?.length > 0 && h('p', { class: 'hint' }, `לא ענו: ${p.lost.join(', ')}.`),
    p.open && english(p),
  )
}
const english = (p) => {
  const field = h('input', { type: 'text', dir: 'ltr', placeholder: 'heavy', 'aria-label': 'המילה באנגלית', maxlength: 40, autocapitalize: 'off' })
  return h('form', { class: 'sense', onsubmit: (e) => {
    e.preventDefault()
    const l = field.value.toLowerCase().split(/[\/,]/).map((s) => s.trim()).filter(Boolean)
    if (!l.length) return
    const row = p.row ? null : R.meant(table, l[0]).rows[0]
    if (row) return Object.assign(p, { rows: [row], sure: true }), choose(p, row)
    p.typed = l
    p.cards = null
    more(p)
  } }, field, h('button', { class: 'quiet', type: 'submit' }, 'חיפוש באנגלית'))
}

/** the answer, large */
function heroView(p, c) {
  const l = level(c)
  const told = h('span', { class: 'hint', role: 'status' })
  const go = h('button', { class: 'main', type: 'button', onclick: () => pull([[p, c]], go, told) }, icon('down'), 'הורדה')
  return h('div', { class: 'hero ' + l },
    h('button', { class: 'face', type: 'button', 'aria-label': 'פרטים על התמונה', onclick: () => details(p, c) }, image(c, () => miss(p, c))),
    h('div', { class: 'say' },
      h('span', { class: 'badge ' + l }, icon(LEVEL[l].icon), LEVEL[l].name),
      c.study ? [h('b', { class: 'big-n' }, pct(c.share)), h('span', {}, `ראו בלי מילה וזיהו: ${c.own[0]}`)] : h('span', {}, l === 'habit' ? 'סימן שרגילים אליו באפליקציות' : p.row && known(p.row).some((x) => x.key === c.key) ? 'ציור מקצועי, נבחר בעין' : 'מאגר קורא לזה ככה'),
      c.study && h('span', { class: 'from' }, (c.src === 'Photo' ? 'צילום. ' : '') + WHO[c.study]),
      (l === 'low' || l === 'habit' || c.hard) && h('b', { class: 'tip' }, c.hard ? 'קשה לזהות לבד. עדיף עם מילה ליד' : 'עדיף עם מילה ליד'),
    ),
    h('div', { class: 'two' }, go, h('button', { class: 'quiet', type: 'button', onclick: () => details(p, c) }, 'פרטים ופורמטים'), told))
}
/** a small one: a tap makes it the large one */
function thumb(p, c, on) {
  const l = level(c)
  const say = c.near || c.called ? (c.called ? `קראו לו ${c.called[0]}` : c.own[0] || c.en[0]) : c.src === 'Photo' ? `צילום, ${pct(c.share)}` : c.study ? `${pct(c.share)} ${WHERE[c.study]}` : l === 'habit' ? 'סימן מסך' : 'לא נבדק'
  return h('button', { class: 'pic ' + l, type: 'button', 'aria-pressed': String(on), 'aria-label': `${c.own[0] || c.en[0]}, ${c.src}. ${LEVEL[l].name}. ${say}`, onclick: () => ((p.take = c.key), save(), draw()) }, h('span', { class: 'face' }, image(c)), h('span', { class: 'worth' }, say))
}

// ── one picture ──
function sheet(d, title, ...kids) {
  d.replaceChildren(h('div', { class: 'sheet' }, h('header', {}, h('h2', { dir: 'auto' }, title), h('button', { class: 'x', type: 'button', 'aria-label': 'סגירה', onclick: () => d.close() }, '×')), ...kids.filter(Boolean)))
  d.scrollTop = 0
  if (!d.open) d.showModal()
}
for (const id of ['settings', 'card']) $(id).addEventListener('click', (e) => e.target === e.currentTarget && e.currentTarget.close())

const sell = (s) => (s.free[2] === true ? 'מותר גם במוצר שנמכר' : s.free[2] === false ? 'לא במוצר שנמכר' : 'ללמוד ממנה, לא לשים במוצר')
function details(p, c) {
  const s = E.SOURCES[c.src]
  const l = level(c)
  const row = (k, ...v) => h('div', { class: 'fact' }, h('span', {}, k), h('div', {}, ...v))
  sheet($('card'), c.own[0] || c.en[0],
    h('div', { class: 'big' }, image(c)),
    h('div', { class: 'verdict ' + l }, icon(LEVEL[l].icon), h('div', {}, h('b', {}, LEVEL[l].name), h('p', {}, why(c)))),
    h('div', { class: 'facts' },
      row('מותר?', h('b', {}, sell(s)), ' · ', s.free[1] ? h('a', { href: s.free[1], target: '_blank', rel: 'noopener noreferrer', dir: 'ltr' }, s.free[0]) : s.free[0]),
      row('מקור', h('a', { href: s.link, target: '_blank', rel: 'noopener noreferrer' }, s.name)),
      c.study && row('המחקר', h('a', { href: STUDY[c.study][1], target: '_blank', rel: 'noopener noreferrer' }, STUDY[c.study][0])),
    ),
    exporter([[p, c]]),
  )
}
const STUDY = {
  H: ['Duñabeitia ועמיתים, 2022', 'https://doi.org/10.6084/m9.figshare.19328939.v9'],
  D: ['Díez ועמיתים, 2024', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11533329/'],
  P: ['Paolieri ו-Marful, 2018', 'https://doi.org/10.3389/fpsyg.2018.02538'],
  I: ['Moreno-Martínez ו-Montoro, 2012, ובאיטליה Navarrete ועמיתים, 2019', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6386297/'],
  E: ['Częstochowska ועמיתים, 2022', 'https://github.com/epfl-dlab/emoji-ambiguity'],
}

// ── downloads ──
/** a photograph has white petals on white paper: its background is cleared more gently */
const step = (c) => (c.src === 'Photo' ? 13 : undefined)
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'picture'
function download(l) {
  sheet($('card'), `הורדת ${l.length} תמונות`, exporter(l))
}

/** the choice of formats, sizes and background, and the button that makes the files */
function exporter(l) {
  const box = h('div', { class: 'export' })
  const flip = (k, v) => {
    pack[k] = pack[k].includes(v) ? pack[k].filter((x) => x !== v) : [...pack[k], v]
    write('pack', pack)
    show()
  }
  const every = Object.keys(K.FORMATS)
  // (lines stay sharp only when the source gave lines)
  const lines = l.filter(([, c]) => /\.svg$/i.test(c.url || '') || c.src === 'Mulberry' || c.src === 'Emoji').length
  const note = (f) => (f !== 'svg' || lines === l.length ? K.FORMATS[f].note : lines ? `חד בכל גודל ב-${lines}, באחרות תמונה בתוך SVG` : 'המקור הוא תמונה, היא תהיה בתוך ה-SVG')
  const look = l.length === 1 ? h('div', { class: 'preview' }) : null
  let shownAs = ''
  const show = () => {
    const full = pack.formats.length === every.length
    const sized = pack.formats.some((f) => K.FORMATS[f].sized)
    const told = h('p', { class: 'hint', role: 'status' })
    const go = h('button', { class: 'main wide', type: 'button', onclick: () => pull(l, go, told) }, icon('down'), l.length === 1 && pack.formats.length === 1 && (!sized || pack.sizes.length === 1) ? 'הורדה' : 'הורדה מסודרת (ZIP)')
    if (look && shownAs !== pack.behind) {
      const now = (shownAs = pack.behind)
      preview(l[0][1], now).then(
        ([c, t]) => shownAs === now && look.replaceChildren(c, h('span', {}, 'ככה זה יורד: ' + t)),
        () => look.replaceChildren(h('span', {}, 'המקור לא ענה. אפשר לנסות שוב עוד רגע.')),
      )
    }
    go.disabled = !pack.formats.length || (sized && !pack.sizes.length) || !l.length
    box.replaceChildren(
      h('div', { class: 'top-line' }, h('h3', {}, 'פורמטים'), h('button', { class: 'link', type: 'button', onclick: () => ((pack.formats = full ? ['png'] : every), write('pack', pack), show()) }, full ? 'רק PNG' : 'לסמן הכול')),
      h('div', { class: 'formats' }, every.map((f) => h('button', { type: 'button', 'aria-pressed': String(pack.formats.includes(f)), onclick: () => flip('formats', f) }, h('b', { dir: 'auto' }, K.FORMATS[f].name), h('small', {}, note(f))))),
      ...(sized ? [h('h3', {}, 'גודל בפיקסלים'), h('div', { class: 'chips' }, K.SIZES.map((s) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(pack.sizes.includes(s)), onclick: () => flip('sizes', s) }, String(s))))] : []),
      seg('רקע', '"גם בפנים" מנקה גם שטחים סגורים, כמו החור של ידית', [['around', 'בלי רקע'], ['all', 'גם בפנים'], ['keep', 'עם הרקע']], pack.behind, (v) => ((pack.behind = v), write('pack', pack), show())),
      look || '', go, told,
      ...licences(l),
    )
  }
  show()
  return box
}
/** the picture as it will come down, on a board of squares that shows where it is clear */
async function preview(c, behind) {
  const { canvas } = await K.open(await S.original(c, 512), 512)
  let told = 'עם הרקע שלה'
  if (behind !== 'keep') {
    const x = canvas.getContext('2d', { willReadFrequently: true }),
      d = x.getImageData(0, 0, canvas.width, canvas.height)
    told = { none: 'יש כאן סצנה ולא רקע אחיד, אז הוא נשאר', was: 'כבר בלי רקע במקור', done: 'בלי רקע' }[K.clear(d.data, canvas.width, canvas.height, behind, step(c)).how]
    x.putImageData(d, 0, 0)
  }
  return [K.square(canvas), told]
}
function licences(l) {
  const by = (v) => [...new Set(l.map(([, c]) => c.src))].filter((s) => E.SOURCES[s].free[2] === v)
  const [no, none] = [by(false), by(null)]
  const out = []
  if (no.length) out.push(h('p', { class: 'hint' }, `לא למוצר שנמכר: ${no.join(', ')}.`))
  if (none.length) out.push(h('p', { class: 'hint' }, `בלי רישיון כתוב, רק ללמוד מהן: ${none.join(', ')}.`))
  return out
}

let working = false
async function pull(l, button, told) {
  if (working) return
  working = true
  button.disabled = true
  const o = { formats: [...pack.formats], sizes: [...pack.sizes].sort((a, b) => a - b), behind: pack.behind }
  const files = [],
    lost = [],
    kept = [],
    credits = [],
    parts = [...new Set(l.map(([p]) => p))],
    odd = new Set()
  let n = 0
  for (const [p, c] of l) {
    told.textContent = `מכין ${++n} מתוך ${l.length}…`
    const folder = `${String(parts.indexOf(p) + 1).padStart(2, '0')}-${slug(p.row?.en[0] || c.en[0])}`
    const name = `${slug(c.en[0])}-${slug(c.src)}-${slug(c.src === 'Emoji' ? E.code(c.id) : c.id.replace(/^PICTURE_/, ''))}`
    try {
      const x = await K.make(await S.original(c, Math.max(...o.sizes, o.formats.some((f) => f === 'icns' || f === 'pdf') ? 1024 : 0)), name, { ...o, step: step(c) })
      if (x.cleared === 'none') kept.push(c)
      x.failed.forEach((f) => odd.add(f))
      files.push(...x.files.map(([f, b]) => [(l.length > 1 ? folder + '/' : '') + f, b]))
      const s = E.SOURCES[c.src]
      credits.push(`${folder}/${name}\n  word: ${p.label}\n  worth: ${LEVEL[level(c)].name}${c.study ? ` (${pct(c.share)}, ${WHO[c.study]}, ${STUDY[c.study][0]} ${STUDY[c.study][1]})` : ''}\n  source: ${s.name}, ${s.link}\n  licence: ${s.free[0]} ${s.free[1]} · ${sell(s)}`)
    } catch {
      lost.push(c)
    }
    await new Promise((done) => setTimeout(done)) // (let the page breathe)
  }
  const said = []
  if (files.length === 1) K.save(files[0][1], files[0][0])
  else if (files.length) {
    files.push(['CREDITS.txt', new Blob(['\ufeff' + credits.join('\n\n') + '\n'])])
    K.save(await K.zip(files), l.length === 1 ? `${slug(l[0][1].en[0])}.zip` : 'photo-select.zip')
  }
  if (files.length) said.push('ירד למכשיר.')
  if (lost.length) said.push(`לא ירדו ${lost.length}: ${[...new Set(lost.map((c) => c.src))].join(', ')}.`)
  if (kept.length) said.push(`ב-${kept.length} יש סצנה ולא רקע אחיד, אז הוא נשאר.`)
  if (odd.size) said.push(`הדפדפן הזה לא יודע להכין: ${[...odd].map((f) => K.FORMATS[f].name).join(', ')}.`)
  told.textContent = said.join(' ')
  button.disabled = false
  working = false
}

// ── settings: few, and nothing here has to be touched ──
function dress() {
  const r = document.documentElement
  r.dataset.theme = view.theme
  r.style.setProperty('--tile', view.tile)
  document.querySelector('meta[name=theme-color]').content = view.theme === 'dark' ? '#0e0e11' : '#f4f4f6'
}
const seg = (title, note, list, now, set) =>
  h('div', { class: 'line tall' }, title, note && h('small', {}, note), h('div', { class: 'seg' }, list.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === now), onclick: () => set(v) }, t))))
const flick = (title, note, on, set) =>
  h('div', { class: 'line' }, h('div', {}, title, note && h('small', {}, note)), h('button', { class: 'switch', role: 'switch', type: 'button', 'aria-checked': String(on), 'aria-label': typeof title === 'string' ? title : note, onclick: () => set(!on) }))
/** a rule changed: what was searched is searched again by it */
function rule(k, v) {
  rules[k] = v
  write('rules-2', rules)
  for (const p of words.flatMap((w) => w.parts)) Object.assign(p, { cards: null, open: false })
  settings()
  start(kept())
}
const kept = () => words.map((w) => ({ label: w.label, at: w.at, parts: w.parts.map((p) => ({ row: p.row && nameOf(p.row), take: p.take, senses: p.typed })) }))
function settings() {
  if (!$('settings').open) return
  const at = $('settings').scrollTop
  const see = (k) => (v) => ((view[k] = v), write('view-2', view), dress(), settings())
  sheet($('settings'), 'הגדרות',
    h('div', { class: 'box' },
      flick('רק מה שמותר במוצר שנמכר', 'בלי ARASAAC ובלי MultiPic, שבהם רוב הציורים הבדוקים', rules.product, (v) => rule('product', v)),
      seg('כמה אנשים צריכים להבין', '67% הוא הרף של תקן השלטים הבינלאומי', [[0.5, 'רוב האנשים'], [0.67, '67% ומעלה']], rules.least, (v) => rule('least', v)),
      h('div', { class: 'line' }, h('label', { for: 'lang' }, 'שפת המילים'), h('select', { id: 'lang', onchange: (e) => {
        view.lang = e.target.value
        write('view-2', view)
        rest = null
        start(words.map((w) => w.label))
      } }, Object.entries(E.LANGUAGES).map(([k, [t]]) => h('option', { value: k, selected: k === view.lang }, t)))),
      seg('רקע מאחורי התמונות', '', [['#ffffff', 'לבן'], ['#d9d9de', 'אפור'], ['#8d8d96', 'כהה']], view.tile, see('tile')),
      seg('מראה', '', [['dark', 'כהה'], ['light', 'בהיר']], view.theme, see('theme')),
    ),
    h('details', { class: 'band', open: sources }, h('summary', { onclick: () => (sources = !sources) }, 'מאיפה התמונות'),
      h('div', { class: 'box' }, Object.entries(E.SOURCES).map(([id, s]) =>
        flick(h('a', { href: s.link, target: '_blank', rel: 'noopener noreferrer' }, s.name), s.by, !rules.off.includes(id), (on) => rule('off', on ? rules.off.filter((x) => x !== id) : [...rules.off, id])))),
      h('p', { class: 'hint' }, 'המחקרים: ', ...Object.values(STUDY).flatMap(([t, l], i) => [i ? ' · ' : '', h('a', { href: l, target: '_blank', rel: 'noopener noreferrer' }, t)])),
    ),
    h('div', { class: 'acts' },
      h('button', { class: 'quiet', type: 'button', onclick: () => ((view = { ...VIEW, lang: view.lang }), write('view-2', view), dress(), Object.assign(rules, E.RULES), rule('off', [])) }, 'איפוס'),
      h('button', { class: 'quiet', type: 'button', onclick: async (e) => {
        const b = e.target
        await S.forget()
        b.textContent = 'נמחק'
      } }, 'מחיקת מה שנשמר מהמאגרים'),
    ),
    h('p', { class: 'hint' }, 'הכול רץ במכשיר שלך. רק כשפותחים "עוד מהמאגרים" נשלחת ל-Global Symbols המילה באנגלית.'),
  )
  $('settings').scrollTop = at
}
let sources = false
$('gear').addEventListener('click', () => ($('settings').showModal(), settings()))
$('only').addEventListener('click', () => rule('product', !rules.product))

// ── the beginning ──
$('examples').append(...['אוכל', 'כבד', 'שמירה, מחיקה, חיפוש', 'גבות דקות'].map((t) => h('button', { class: 'chip', type: 'button', onclick: () => (($('words').value = t), $('ask').requestSubmit()) }, t)))
dress()
start(read('words-2', { list: [] }).list)
