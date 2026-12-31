import * as E from './engine.js'
import * as S from './sources.js'
import * as K from './pack.js'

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
const num = (x) => String(+x.toFixed(2))
/** ×3, kept in this order inside Hebrew */
const times = (x) => `\u2066×${num(x)}\u2069`
const HUES = ['#2f7fe0', '#c2417c', '#1d8f6a', '#b0641a', '#7a55d1', '#a08a12', '#c0392b', '#3a8aa0']
const LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת'
const hue = (i) => HUES[i % HUES.length]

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

const PACK = { formats: ['png', 'svg', 'ico'], sizes: [512], behind: 'around', which: 'best' }
const VIEW = { lang: 'he', size: 96, sort: 'weight', show: 'all', theme: 'dark', tile: '#ffffff' }
let rules = read('rules', E.RULES)
let view = read('view', VIEW)
let pack = read('pack', PACK)
let words = read('words', { list: [] }).list
let data = null
let picked = new Map() // the chosen pictures: 'part number/key' → [part, card]
let run = 0

const save = () => write('words', { list: words.map((w) => ({ label: w.label, parts: w.parts.map(({ label, senses, groups, left, take }) => ({ label, senses, groups, left, take })) })) })

// ── what a choice stands on ──
const GROUND = {
  tested: (v) => `נבדק על אנשים: ${pct(v.won.named)} הבינו`,
  guessed: (v) => `במשחק ניחושים ${pct(v.won.guessed)} ניחשו כשזה היה בציור`,
  agreed: (v) => `${v.won.hands} מקורות מקצועיים מסכימים, לא נבדק על אנשים`,
  habit: () => 'הרגל של מסכים, לא מחקר',
  weak: () => 'חלש: להשאיר את המילה ליד התמונה',
  none: () => 'עוד לא נבחרה תמונה',
}
/** what a picture is worth for the word, by what stands behind it */
const LEVEL = {
  high: { name: 'מחקר: רוב האנשים הבינו', short: 'ערך גבוה', icon: 'people', bars: 3 },
  mid: { name: 'מחקר: רק חלק הבינו', short: 'ערך בינוני', icon: 'people', bars: 2 },
  low: { name: 'מחקר: רוב האנשים לא הבינו', short: 'נכשל במבחן', icon: 'people', bars: 0 },
  pro: { name: 'ציור מקצועי, לא נבדק', short: 'לא נבדק', icon: 'pen', bars: 1 },
  habit: { name: 'הרגל של מסכים, לא מחקר', short: 'הרגל', icon: 'screen', bars: 1 },
  aside: { name: 'הושם בצד', short: 'בצד', icon: 'aside', bars: 0 },
}
function level(c) {
  if (c.near) return 'aside'
  if (c.sign) return 'habit'
  if (c.sure === undefined) return 'pro'
  if (c.strong) return 'high'
  return c.sure < rules.fail ? 'low' : 'mid'
}
const ICONS = {
  people: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 19c0-3.3 2.4-5.5 5.5-5.5s5.5 2.2 5.5 5.5zM16 11.5a2.5 2.5 0 1 0 0-5M16 14c3 0 5.3 1.700 5.500 5h-4',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  screen: 'M4 5h16v11H4zM9 20h6M12 16v4',
  aside: 'M12 7v6M12 16.500v.5M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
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
const ASIDE = { other: 'משמעות אחרת', kind: 'סוג מילה אחר', question: 'שאלה, לא המילה', around: 'רק קרוב למילה' }
/** in a word or two, on the picture itself */
function short(c) {
  if (c.near) return c.why === 'other' && c.own[0] ? `בעברית: ${c.own[0]}`.replace('בעברית', view.lang === 'he' ? 'בעברית' : 'השם') : ASIDE[c.why] || ASIDE.around
  if (c.sign) return 'הרגל'
  if (c.sure === undefined) return 'לא נבדק'
  if (c.called) return `קראו לזה ${c.called}`
  return `${pct(c.sure)} ${c.src === 'Iconary' ? 'ניחשו' : 'הבינו'}`
}
function why(c) {
  if (c.near) return c.why === 'other' && c.own[0] ? `השם באנגלית מתאים, אבל בשפה שלך זה "${c.own[0]}". כנראה משמעות אחרת` : { kind: 'אותה מילה באנגלית, אבל פעולה במקום דבר או להפך', question: 'הציור הוא של שאלה, לא של המילה' }[c.why] || 'רק קרוב למילה, לא המילה עצמה'
  if (c.sign) return 'ככה נוהגים לצייר את זה במסכים. לא נבדק על אנשים'
  if (c.src === 'Iconary') return `במשחק ציור וניחוש ציירו את זה ב-${pct(c.share)} מתוך ${c.games} משחקים. ב-${pct(c.sure)} מהם השותף ניחש נכון${c.piece ? '. זה חלק מציור, יחד עם עוד דברים' : ''}`
  if (c.called) return `האנשים שנבדקו קראו לזה "${c.called}" (${pct(c.sure)}), לא המילה שחיפשת`
  if (c.src === 'MultiPic') return `${pct(c.sure)} מהאנשים כתבו את אותה מילה. ממוצע ב-${c.all[1]} שפות: ${pct(c.all[0])}`
  if (c.sure !== undefined) return `${pct(c.sure)} מהאנשים הבינו את הציור בלי מילה לידו` + (c.said ? `. רובם כתבו (בספרדית) "${c.said[0]}", ${pct(c.said[1])}` : '')
  if (c.word) return `לא ידוע אם הציור הזה נבדק. ציור אחר של אותה מילה נבדק: ${pct(c.word[0])} הבינו`
  return 'צויר בידי אנשי מקצוע כדי שיבינו אותו בלי מילים. לא נבדק על אנשים'
}
const RANK = ['high', 'pro', 'mid', 'habit', 'low', 'aside']
/** the pictures of a part, the strongest first */
const ranked = (l) => [...l].sort((a, b) => RANK.indexOf(level(a)) - RANK.indexOf(level(b)) || (a.src === 'Iconary') - (b.src === 'Iconary') || !!a.called - !!b.called || (level(a) === 'pro' ? 0 : (b.sure || 0) - (a.sure || 0)))
/** what is offered for a part: the winner of the person's own vote, or else the strongest picture */
function answer(p) {
  if (!p.ready) return null
  const v = voted(p)
  if (v.won && !v.tie) return { card: ranked(v.won.l)[0], vote: v }
  const c = ranked(p.cards)[0]
  return c && !c.near ? { card: c } : null
}
const meter = (n) => h('span', { class: 'meter', 'aria-hidden': 'true' }, [1, 2, 3].map((i) => h('i', { class: i <= n ? 'full' : '' })))

function image(c) {
  const box = h('span', { class: 'lost' }, 'טוען…')
  Promise.resolve(S.picture(c)).then(
    (src) => {
      const i = h('img', { alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', src })
      i.addEventListener('error', () => i.replaceWith(h('span', { class: 'lost' }, 'התמונה לא נטענה')))
      box.replaceWith(i)
    },
    () => (box.textContent = 'התמונה באתר המקור'),
  )
  return box
}

// ── the words ──
const newPart = (label, senses) => ({ label, senses, groups: [], left: [], take: null })
/** "כבד", "כבד=heavy/weighty", "תיק צד=bag+side" */
function word(t) {
  const [label, sense] = t.split('=').map((x) => x.trim())
  if (sense) return { label, parts: sense.split('+').map((p) => newPart(label, p.split('/').map((s) => s.trim().toLowerCase()).filter(Boolean))) }
  const whole = guess(label)
  const l = label.split(/\s+/)
  if (whole.length || l.length < 2) return { label, parts: [newPart(label, whole)] }
  return { label, parts: l.map((x) => newPart(x, guess(x))) }
}
/** the English of a word, the language all the sources share */
function guess(label) {
  if (view.lang === 'en') return [label.toLowerCase()]
  const known = Object.hasOwn(data.words, label) && data.words[label]
  return known ? [...known] : E.meanings(data.all, label).sure.slice(0, 1).map((m) => m.en)
}

async function fill(p) {
  p.typing = false
  const g = p.senses.length ? await S.ask(p.senses, rules.off) : { all: [], lost: [] }
  p.lost = g.lost
  const all = g.all.length ? [...data.all, ...g.all] : data.all
  Object.assign(p, E.look({ ...data, all }, p.label, p.senses, rules))
  const have = new Set(p.cards.map((c) => c.key))
  for (const x of p.groups) x.cards = x.cards.filter((k) => have.has(k))
  p.groups = p.groups.filter((x) => x.cards.length)
  p.left = p.left.filter((k) => have.has(k))
  p.ready = true
}

function state(t, again) {
  $('state').hidden = !t
  $('state').replaceChildren(t || '', again ? h('button', { class: 'quiet', onclick: again }, 'לנסות שוב') : '')
}

async function ready() {
  if (data) return true
  const parts = {}
  data = await S.load(view.lang, (n, s) => {
    parts[n] = s
    const on = Object.keys(parts).filter((k) => parts[k] === 'on')
    if (on.length) state(`טוען מהמאגרים (פעם ראשונה כ-3MB, ואז נשמר במכשיר): ${on.join(', ')}…`)
  })
  if (!data.all.length) {
    data = null
    state('אי אפשר להגיע למאגרים כרגע. ', start)
    return false
  }
  return true
}

async function start() {
  const me = ++run
  if (!words.length) return draw()
  if (!(await ready()) || me !== run) return
  const parts = words.flatMap((w) => w.parts)
  state(`מחפש ${words.length === 1 ? 'תמונות' : words.length + ' מילים'}…`)
  draw()
  for (const p of parts) {
    if (!p.ready) await fill(p)
    if (me !== run) return
    draw()
  }
  const lost = [...new Set([...data.lost, ...parts.flatMap((p) => p.lost || [])])]
  state(lost.length ? `חיפשתי בלי: ${lost.join(', ')} (לא ענו). ` : '', () => {
    data = null
    for (const p of parts) p.ready = false
    start()
  })
  if (!lost.length) state('')
  save()
}

$('ask').addEventListener('submit', async (e) => {
  e.preventDefault()
  const t = $('words').value.split(/[,،;\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 30)
  if (!t.length) return $('words').focus()
  $('words').blur()
  run++
  if (!(await ready())) return
  words = t.map(word)
  drop()
  tab('look')
  start()
})

// ── the pictures of a word ──
function draw() {
  $('look').replaceChildren(
    ...words.map((w, i) =>
      h('article', { class: 'word' },
        h('header', {}, h('h2', { dir: 'auto' }, w.label), h('button', { class: 'x', 'aria-label': `להסיר את ${w.label}`, onclick: () => (words.splice(i, 1), drop(), save(), draw()) }, '×')),
        w.parts.map((p) => partView(w, p)),
      ),
    ),
  )
  if (!words.length)
    $('look').append(h('div', { class: 'word' }, h('h3', {}, 'איך זה עובד'), h('p', { class: 'hint' }, 'כותבים מילה ומקבלים למעלה את התמונה החזקה ביותר, ומתחתיה את כל השאר לפי מה שעומד מאחוריהן: מחקר על אנשים, ציור מקצועי או הרגל של מסכים. לחיצה על תמונה מראה פרטים והורדה בכל הפורמטים.')))
  summary()
  bar()
  filters()
}

function shown(p) {
  if (view.show === 'tested') return p.cards.filter((c) => c.sure !== undefined && !c.near)
  if (view.show === 'nohabit') return p.cards.filter((c) => !c.sign)
  return p.cards
}

function partView(w, p) {
  const box = h('section', { class: 'part' })
  if (w.parts.length > 1) box.append(h('h3', { dir: 'auto' }, p.label !== w.label ? p.label : p.senses.join(' / ')))
  const m = data ? E.meanings(data.all, p.label) : { sure: [], near: [] }
  const names = [...new Set([...p.senses, ...m.sure.map((x) => x.en)])]
  const other = names.length ? [] : m.near
  if (view.lang !== 'en') {
    if (names.length) box.append(h('p', { class: 'hint' }, names.length > 1 ? 'למה התכוונת? אפשר לסמן כמה:' : 'המשמעות שנבחרה:'))
    else box.append(h('p', { class: 'hint' }, other.length ? 'המאגרים לא מכירים את המילה הזאת. אולי:' : 'המאגרים לא מכירים את המילה הזאת. כתוב אותה באנגלית פשוטה:'))
    const set = (en) => {
      p.senses = p.senses.includes(en) ? p.senses.filter((s) => s !== en) : [...p.senses, en]
      renew(p)
    }
    box.append(
      h('div', { class: 'chips' },
        names.map((en) => h('button', { class: 'chip', type: 'button', dir: 'ltr', 'aria-pressed': String(p.senses.includes(en)), onclick: () => set(en) }, en)),
        other.map((x) => h('button', { class: 'chip', type: 'button', onclick: () => set(x.en) }, x.own)),
      ),
    )
  }
  const more = h('button', { class: 'chip', type: 'button', onclick: () => ((p.typing = true), draw(), document.querySelector('.sense input')?.focus()) }, '+ מילה באנגלית')
  const typing = p.typing || (!names.length && !other.length)
  if (!typing) (box.querySelector('.chips') || box.appendChild(h('div', { class: 'chips' }))).append(more)
  const field = h('input', { type: 'text', dir: 'ltr', placeholder: 'heavy, big…', 'aria-label': 'להוסיף מילה באנגלית', maxlength: 40, autocapitalize: 'off' })
  if (typing) box.append(
    h('form', { class: 'sense', onsubmit: (e) => {
      e.preventDefault()
      const l = field.value.toLowerCase().split(/[\/,]/).map((s) => s.trim()).filter(Boolean)
      if (l.length) (p.senses = [...new Set([...p.senses, ...l])]), (p.typing = false), renew(p)
    } }, field, h('button', { class: 'quiet', type: 'submit' }, 'הוספה')),
  )
  if (!p.ready) return box.append(h('p', { class: 'hint' }, 'מחפש…')), box
  const l = shown(p)
  if (!l.length) box.append(h('p', { class: 'hint' }, p.cards.length ? 'הסינון למעלה מסתיר את כל התמונות כאן.' : 'לא נמצאה תמונה. נסה מילה פשוטה יותר או מילה נרדפת.'))
  const a = answer(p)
  if (a) box.append(heroView(p, a))
  const order = Object.keys(E.SOURCES)
  const sorted = view.sort === 'source' ? [...l].sort((x, y) => order.indexOf(x.src) - order.indexOf(y.src)) : ranked(l)
  const bands = [
    ['research', 'people', 'מחקר: אנשים נבדקו', (c) => ['high', 'mid', 'low'].includes(level(c))],
    ['pro', 'pen', 'ציור מקצועי, לא נבדק על אנשים', (c) => level(c) === 'pro'],
    ['habit', 'screen', 'הרגל של מסכים, לא מחקר', (c) => level(c) === 'habit'],
  ]
  for (const [id, ic, title, fits] of bands) {
    const m = sorted.filter(fits)
    if (m.length) box.append(h('section', { class: 'band ' + id }, h('h4', {}, icon(ic), title, h('span', { class: 'count' }, m.length)), h('div', { class: 'grid' }, m.map((c) => cardView(p, c)))))
    else if (id === 'research' && l.length) box.append(h('p', { class: 'hint' }, 'אין מחקר על תמונה של המילה הזאת.'))
  }
  const off = sorted.filter((c) => c.near)
  if (off.length) {
    const d = h('details', { class: 'band aside', open: p.open || !a }, h('summary', {}, icon('aside'), 'הושמו בצד, כנראה לא קשור', h('span', { class: 'count' }, off.length)), h('div', { class: 'grid' }, off.map((c) => cardView(p, c))))
    d.addEventListener('toggle', () => (p.open = d.open))
    box.append(d)
  }
  if (p.groups.length) box.append(tallyView(p))
  return box
}

function renew(p) {
  p.ready = false
  p.groups = []
  p.left = []
  p.take = null
  drop()
  start()
}
const drop = () => picked.clear()

const idOf = (p, c) => words.flatMap((w) => w.parts).indexOf(p) + '/' + c.key

/** the answer for the word, large */
function heroView(p, { card: c, vote: v }) {
  const l = level(c)
  return h('div', { class: 'hero ' + l },
    h('button', { class: 'face', type: 'button', 'aria-label': 'פרטים על התמונה המומלצת', onclick: () => details(p, c) }, image(c)),
    h('div', { class: 'say' },
      h('small', {}, v ? 'הבחירה לפי הקולות שלך' : l === 'high' ? 'התמונה המומלצת' : 'הכי חזק שיש, בלי מחקר תומך'),
      h('b', { class: 'big-n' }, { pro: 'ציור מקצועי', habit: 'סימן של מסכים' }[l] || short(c)),
      h('span', { class: 'badge ' + l }, icon(LEVEL[l].icon), LEVEL[l].short, meter(LEVEL[l].bars)),
      h('span', { class: 'from' }, `${c.own[0] || c.en[0]} · ${c.src}`),
      h('div', { class: 'two' }, closed(c) ? fileOf(c) : h('button', { class: 'main', type: 'button', onclick: () => download([[p, c]]) }, icon('down'), 'הורדה'), h('button', { class: 'quiet', type: 'button', onclick: () => details(p, c) }, 'פרטים')),
    ))
}

function cardView(p, c) {
  const at = p.groups.findIndex((g) => g.cards.includes(c.key))
  const on = picked.has(idOf(p, c))
  const l = level(c)
  const name = c.own[0] || c.en[0]
  return h('div', { class: `pic ${l}${at >= 0 ? ' grouped' : ''}${p.left.includes(c.key) ? ' left' : ''}${on ? ' on' : ''}`, hue: at >= 0 ? hue(at) : 'transparent' },
    h('button', { class: 'face', type: 'button', 'aria-label': `${name}, ${c.src}. ${LEVEL[l].name}. ${short(c)}`, onclick: () => details(p, c) }, image(c), at >= 0 && h('span', { class: 'in' }, LETTERS[at] || at + 1)),
    h('button', { class: 'pick', type: 'button', role: 'checkbox', 'aria-checked': String(on), 'aria-label': `לסמן את ${name}, ${c.src}`, onclick: () => pick(p, c) }, h('i')),
    h('div', { class: 'worth ' + l }, icon(LEVEL[l].icon), h('b', {}, short(c))),
    h('div', { class: 'more' }, h('b', { dir: 'auto' }, name), h('span', {}, c.src)),
  )
}

function pick(p, c) {
  const id = idOf(p, c)
  picked.has(id) ? picked.delete(id) : picked.set(id, [p, c])
  draw()
}

function place(group) {
  const p = [...picked.values()][0][0]
  const keys = [...picked.values()].map(([, c]) => c.key)
  for (const g of p.groups) g.cards = g.cards.filter((k) => !keys.includes(k))
  p.left = p.left.filter((k) => !keys.includes(k))
  if (group === 'left') p.left.push(...keys)
  else if (group === 'new') p.groups.push({ id: Date.now() + Math.random(), name: '', cards: keys })
  else if (group) group.cards.push(...keys)
  p.groups = p.groups.filter((g) => g.cards.length)
  if (!p.groups.some((g) => g.id === p.take)) p.take = null
  drop()
  save()
  draw()
}

function bar() {
  const b = $('bar')
  const l = [...picked.values()]
  b.hidden = !l.length
  if (b.hidden) return
  const p = l[0][0]
  const one = l.every((x) => x[0] === p) // (an idea belongs to one word)
  const placed = l.some(([q, c]) => q.left.includes(c.key) || q.groups.some((g) => g.cards.includes(c.key)))
  b.replaceChildren(
    h('span', {}, l.length === 1 ? 'תמונה אחת' : l.length + ' תמונות'),
    h('button', { class: 'main', onclick: () => download(l) }, icon('down'), 'הורדה'),
    ...(one
      ? [
          h('button', { class: 'quiet', onclick: () => place('new') }, 'אותו רעיון'),
          ...p.groups.map((g, i) => h('button', { class: 'quiet dot', hue: hue(i), onclick: () => place(g) }, 'לצרף ל' + (g.name || LETTERS[i]))),
          h('button', { class: 'quiet', onclick: () => place('left') }, 'לא קשור'),
        ]
      : []),
    ...(one && placed ? [h('button', { class: 'quiet', onclick: () => place(null) }, 'להוציא')] : []),
    h('button', { class: 'quiet', onclick: () => (drop(), draw()) }, 'ביטול'),
  )
}

const voted = (p) => E.vote(p.cards || [], p.groups, p.take)

function tallyView(p) {
  const v = voted(p)
  const box = h('div', {})
  box.append(h('h4', { class: 'votes' }, 'ההצבעה שלך'))
  if (!v.won) return box
  const free = p.cards.filter((c) => !c.near && !p.left.includes(c.key) && !p.groups.some((g) => g.cards.includes(c.key))).length
  box.append(
    h('p', { class: 'ground ' + (v.tie ? 'weak' : v.ground) }, v.tie ? 'תיקו: בחר אחד מהרעיונות' : GROUND[v.ground](v)),
    free ? h('p', { class: 'hint' }, free === 1 ? 'עוד תמונה אחת לא מוינה, והיא לא נספרת.' : `עוד ${free} תמונות לא מוינו, והן לא נספרות.`) : '',
    h('ul', { class: 'tally' }, v.tally.map((g) => {
      const i = p.groups.findIndex((x) => x.id === g.id)
      const mine = g.id === v.won.id && !v.tie
      return h('li', { hue: hue(i) },
        h('div', { class: 'row' },
          h('b', {}, LETTERS[i] || i + 1),
          h('input', { type: 'text', value: g.name, placeholder: 'מה רואים בתמונה?', 'aria-label': 'שם הרעיון', maxlength: 60, onchange: (e) => ((p.groups[i].name = e.target.value.trim()), save(), draw()) }),
          h('button', { class: 'small', type: 'button', 'aria-pressed': String(mine), onclick: () => ((p.take = p.take === g.id ? null : g.id), save(), draw()) }, mine ? '✓ נבחר' : 'לבחור'),
        ),
        h('div', { class: 'n' }, `${num(g.votes)} קולות, ${g.sources === 1 ? 'מקור אחד' : g.sources + ' מקורות'}`),
        h('div', { class: 'bar' }, Object.assign(h('i'), { style: `width:${(100 * g.votes) / v.all}%` })),
      )
    })),
    v.behind ? h('p', { class: 'hint' }, 'הבחירה שלך אינה זו שקיבלה הכי הרבה קולות.') : '',
  )
  return box
}

// ── the summary ──
function summary() {
  const l = words.flatMap((w) => w.parts.map((p) => ({ w, p, a: answer(p), v: p.ready ? voted(p) : { ground: 'none' } })))
  const title = (w, p) => w.label + (w.parts.length > 1 ? ' · ' + (p.label !== w.label ? p.label : p.senses.join(' / ')) : '')
  const nameOf = (p, v) => v.won.name || 'רעיון ' + (LETTERS[p.groups.findIndex((g) => g.id === v.won.id)] || '')
  const say = ({ a, v }) => (v.tie ? 'תיקו: עוד לא נבחר' : a?.vote ? GROUND[v.ground](v) : a ? LEVEL[level(a.card)].name + (a.card.sure !== undefined ? ` (${short(a.card)})` : '') : GROUND.none())
  $('sum').replaceChildren(
    ...l.map((x) => {
      const g = x.a?.vote ? x.v.ground : x.a ? { high: 'tested', mid: 'agreed', pro: 'agreed', habit: 'habit', low: 'weak' }[level(x.a.card)] : 'none'
      return h('article', { class: 'done' },
        h('h2', { dir: 'auto' }, title(x.w, x.p)),
        x.a && h('div', { class: 'strip' }, (x.a.vote ? ranked(x.v.won.l) : [x.a.card]).map((c) => h('button', { type: 'button', 'aria-label': `פרטים על ${c.en[0]}`, onclick: () => details(x.p, c) }, image(c)))),
        x.a && h('div', {}, x.a.vote ? nameOf(x.p, x.v) : x.a.card.own[0] || x.a.card.en[0], h('span', { class: 'hint' }, x.a.vote ? ` · ${num(x.v.won.votes)} מתוך ${num(x.v.all)} קולות` : ` · ${x.a.card.src}, נבחר לפי הערך`)),
        h('div', { class: 'ground ' + (x.v.tie ? 'weak' : g) }, say(x)),
      )
    }),
    l.length ? h('div', { class: 'acts' },
      h('button', { class: 'main', onclick: () => download(l.filter((x) => x.a).map((x) => [x.p, x.a.card])) }, icon('down'), 'הורדת הבחירות'),
      h('button', { class: 'quiet', onclick: async (e) => {
        const t = l.map((x) => `${title(x.w, x.p)}${x.p.senses.length ? ` (${x.p.senses.join(' / ')})` : ''}: ` + (x.a?.vote ? `${nameOf(x.p, x.v)} | ${say(x)} | ${num(x.v.won.votes)} מתוך ${num(x.v.all)} קולות | ${[...new Set(x.v.won.l.map((c) => c.src))].join(', ')}` : x.a ? `${x.a.card.own[0] || x.a.card.en[0]} | ${say(x)} | ${x.a.card.src}` : say(x))).join('\n')
        const b = e.target
        try {
          await navigator.clipboard.writeText(t)
          b.textContent = 'הועתק'
        } catch {
          b.textContent = 'ההעתקה נחסמה בדפדפן'
        }
        setTimeout(() => (b.textContent = 'העתקת הסיכום'), 1800)
      } }, 'העתקת הסיכום')) : h('p', { class: 'hint' }, 'עוד אין מילים.'),
  )
}

function tab(name) {
  for (const n of ['look', 'sum']) {
    $(n).hidden = n !== name
    $('tab-' + n).setAttribute('aria-selected', String(n === name))
  }
}
for (const n of ['look', 'sum']) $('tab-' + n).addEventListener('click', () => (drop(), draw(), tab(n)))

// ── one picture ──
const KIND = { research: 'מחקר', pro: 'מקצועי', habit: 'הרגל של מסכים' }
function sheet(d, title, ...kids) {
  d.replaceChildren(h('div', { class: 'sheet' }, h('header', {}, h('h2', { dir: 'auto' }, title), h('button', { class: 'x', 'aria-label': 'סגירה', onclick: () => d.close() }, '×')), ...kids.filter(Boolean)))
  d.scrollTop = 0
  if (!d.open) d.showModal()
}
for (const id of ['settings', 'card']) $(id).addEventListener('click', (e) => e.target === e.currentTarget && e.currentTarget.close())

function details(p, c) {
  const s = E.SOURCES[c.src]
  const l = level(c)
  const all = [...ranked(shown(p))]
  const at = all.indexOf(c)
  const go = (d) => details(p, all[(at + d + all.length) % all.length])
  const row = (k, ...v) => h('div', { class: 'fact' }, h('span', {}, k), h('div', {}, ...v))
  sheet($('card'), c.own[0] || c.en[0],
    h('div', { class: 'big' }, image(c)),
    all.length > 1 && at >= 0 && h('div', { class: 'turn' }, h('button', { class: 'quiet', type: 'button', onclick: () => go(-1) }, 'הקודמת'), h('span', {}, `${at + 1} מתוך ${all.length}`), h('button', { class: 'quiet', type: 'button', onclick: () => go(1) }, 'הבאה')),
    h('div', { class: 'verdict ' + l }, icon(LEVEL[l].icon), h('div', {}, h('b', {}, LEVEL[l].name), h('p', {}, why(c)))),
    c.sure !== undefined && !c.near && h('div', { class: 'scale ' + l }, h('i', { style: `width:${pct(c.sure)}` }), h('span', { style: `inset-inline-start:${pct(rules.pass)}` }), h('small', {}, `${pct(c.sure)}. הקו: הרף של ${pct(rules.pass)}`)),
    h('div', { class: 'facts' },
      row('מקור', h('a', { href: s.link, target: '_blank', rel: 'noopener noreferrer' }, s.name), ` · ${s.by}`),
      row('רישיון', s.free[1] ? h('a', { href: s.free[1], target: '_blank', rel: 'noopener noreferrer', dir: 'ltr' }, s.free[0]) : s.free[0], ' · ' + sell(s)),
      row('שמות', h('span', { dir: 'ltr' }, c.en.slice(0, 6).join(', '))),
      row('בהצבעה', `נספרת ${times(c.weight)}`),
    ),
    closed(c) ? h('div', { class: 'export' }, h('p', { class: 'hint' }, 'האתר של Iconary לא מרשה לדף אחר לקרוא את הקבצים שלו, אז אי אפשר להמיר כאן. אפשר לפתוח את הקובץ המקורי ולשמור אותו.'), fileOf(c)) : exporter([[p, c]]),
  )
}
/** a picture whose site lets no other page read it: it is shown, and its own file can be opened */
const closed = (c) => c.src === 'Iconary'
const fileOf = (c) => h('a', { class: 'main', href: c.url, target: '_blank', rel: 'noopener noreferrer' }, 'הקובץ (SVG)')
const sell = (s) => (s.free[2] === true ? 'מותר גם במוצר שנמכר' : s.free[2] === false ? 'לא במוצר שנמכר' : 'ללמוד ממנה, לא לשים במוצר')

// ── downloads ──
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'picture'
const strong = () => words.flatMap((w) => w.parts).filter((p) => answer(p)).map((p) => [p, answer(p).card])
const related = () => words.flatMap((w) => w.parts).flatMap((p) => (p.cards || []).filter((c) => !c.near && !p.left.includes(c.key)).map((c) => [p, c]))

function download(l) {
  sheet($('card'), l.length === 1 ? 'הורדת התמונה' : `הורדת ${l.length} תמונות`, exporter(l))
}
function downloadAll() {
  const box = h('div', {})
  const show = () => {
    const l = pack.which === 'all' ? related() : strong()
    box.replaceChildren(
      seg('מה להוריד', '', [['best', `המומלצת לכל מילה (${strong().length})`], ['all', `כל הקשורות (${related().length})`]], pack.which, (v) => ((pack.which = v), write('pack', pack), show())),
      exporter(l),
    )
  }
  show()
  sheet($('card'), 'הורדת הכול', box)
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
  const lines = l.filter(([, c]) => /\.svg$/i.test(c.url || '') || c.src === 'Mulberry').length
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
        () => look.replaceChildren(h('span', {}, closed(l[0][1]) ? 'האתר של Iconary לא מרשה להוריד מכאן.' : 'המקור לא ענה. נסה שוב עוד רגע.')),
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
    told = { none: 'יש כאן סצנה ולא רקע אחיד, אז הוא נשאר', was: 'כבר בלי רקע במקור', done: 'בלי רקע' }[K.clear(d.data, canvas.width, canvas.height, behind).how]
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
    const folder = `${String(parts.indexOf(p) + 1).padStart(2, '0')}-${slug(p.senses[0] || c.en[0])}`
    const name = `${slug(c.en[0])}-${slug(c.src)}-${slug(c.id.replace(/^PICTURE_/, ''))}`
    try {
      const x = await K.make(await S.original(c, Math.max(...o.sizes, o.formats.some((f) => f === 'icns' || f === 'pdf') ? 1024 : 0)), name, o)
      if (x.cleared === 'none') kept.push(c)
      x.failed.forEach((f) => odd.add(f))
      files.push(...x.files.map(([f, b]) => [(l.length > 1 ? folder + '/' : '') + f, b]))
      const s = E.SOURCES[c.src]
      credits.push(`${folder}/${name}\n  word: ${p.label}\n  worth: ${LEVEL[level(c)].name}${c.sure !== undefined ? ` (${short(c)})` : ''}\n  source: ${s.name}, ${s.link}\n  licence: ${s.free[0]} ${s.free[1]} · ${sell(s)}`)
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
  if (lost.length) said.push(`לא ירדו ${lost.length}: ${[...new Set(lost.map((c) => c.src))].join(', ')}${lost.some((c) => c.src === 'Iconary') ? ' (האתר של Iconary לא מרשה להוריד מכאן)' : ''}.`)
  if (kept.length) said.push(`ב-${kept.length} יש סצנה ולא רקע אחיד, אז הוא נשאר.`)
  if (odd.size) said.push(`הדפדפן הזה לא יודע להכין: ${[...odd].map((f) => K.FORMATS[f].name).join(', ')}.`)
  told.textContent = said.join(' ')
  button.disabled = false
  working = false
}

// ── settings ──
const refresh = () => {
  write('rules', rules)
  for (const w of words) for (const p of w.parts) p.ready = false
  drop()
  settings()
  start()
}
const look = () => {
  write('view', view)
  dress()
  settings()
  draw()
}
function dress() {
  const r = document.documentElement
  r.dataset.theme = view.theme
  r.style.setProperty('--size', view.size + 'px')
  r.style.setProperty('--tile', view.tile)
  document.querySelector('meta[name=theme-color]').content = view.theme === 'dark' ? '#0e0e11' : '#f4f4f6'
}
const seg = (title, note, list, now, set) =>
  h('div', { class: 'line tall' }, title, h('small', {}, note), h('div', { class: 'seg' }, list.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === now), onclick: () => set(v) }, t))))
const slide = (title, note, min, max, step, now, say, set) => {
  const out = h('b', {}, say(now))
  return h('div', { class: 'line tall' }, h('div', { style: 'display:flex;justify-content:space-between' }, title, out), h('small', {}, note), h('input', { type: 'range', min, max, step, value: now, 'aria-label': title, oninput: (e) => (out.textContent = say(+e.target.value)), onchange: (e) => set(+e.target.value) }))
}
function settings() {
  if (!$('settings').open) return
  const at = $('settings').scrollTop
  const rule = (k) => (v) => ((rules[k] = v), refresh())
  const see = (k) => (v) => ((view[k] = v), look())
  const group = (kind, title, note) => [
    h('h3', {}, title), h('p', { class: 'hint' }, note),
    h('div', { class: 'box' }, Object.entries(E.SOURCES).filter(([, s]) => s.kind === kind).map(([id, s]) =>
      h('div', { class: 'line' },
        h('div', {}, h('a', { href: s.link, target: '_blank', rel: 'noopener noreferrer' }, s.name), h('small', {}, s.by)),
        h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!rules.off.includes(id)), 'aria-label': s.name, onclick: () => rule('off')(rules.off.includes(id) ? rules.off.filter((x) => x !== id) : [...rules.off, id]) }),
      ))),
  ]
  sheet($('settings'), 'הגדרות סריקה',
    ...group('research', 'מאגרי מחקר', 'אנשים נבדקו על התמונות.'),
    ...group('pro', 'מאגרים מקצועיים', 'צוירו כדי להיות מובנים. ב-ARASAAC חלק מהציורים גם נבדקו.'),
    ...group('habit', 'הרגלי מסכים', 'מה שאנשים רגילים לראות באפליקציות. לא מחקר.'),
    h('h3', {}, 'חיפוש'),
    h('div', { class: 'box' },
      h('div', { class: 'line' }, h('label', { for: 'lang' }, 'שפת המילים'), h('select', { id: 'lang', onchange: (e) => {
        view.lang = e.target.value
        write('view', view)
        data = null
        words = words.map((w) => ({ label: w.label, parts: w.parts.map((p) => newPart(p.label, p.senses)) }))
        start()
      } }, Object.entries(E.LANGUAGES).map(([k, [t]]) => h('option', { value: k, selected: k === view.lang }, t)))),
      slide('תמונות מכל מקור', 'אוטומטי: 1 עד 3, לפי המקור', 0, 8, 1, rules.most, (v) => (v ? String(v) : 'אוטומטי'), rule('most')),
      seg('אייקונים של מסכים', 'מתי להראות אותם', [['lack', 'כשאין נבדק'], ['always', 'תמיד'], ['never', 'אף פעם']], rules.signs, rule('signs')),
    ),
    h('h3', {}, 'ספירת הקולות'),
    h('div', { class: 'box' },
      seg('תמונה שנבדקה ועברה', 'אוטומטי: פי 3 כשיש 3 מקורות או יותר, אחרת פי 2', [[0, 'אוטומטי'], [2, times(2)], [3, times(3)]], rules.strong, rule('strong')),
      slide('כמה אנשים צריכים להבין', 'הרף המקובל, שגם המחקר מצטט: 67%', 0.5, 0.95, 0.01, rules.pass, pct, rule('pass')),
      slide('נבדקה ורוב האנשים לא הבינו', 'מתחת ל-34% הבינו', 0, 1, 0.25, rules.low, times, rule('low')),
      slide('אייקון של מסכים', 'הרגל, לא מחקר', 0, 1, 0.25, rules.habit, times, rule('habit')),
      slide('תמונה שרק קרובה למילה', 'כשאין תמונה של המילה עצמה', 0, 1, 0.25, rules.near, times, rule('near')),
    ),
    h('h3', {}, 'תצוגה'),
    h('div', { class: 'box' },
      slide('גודל התמונות', '', 76, 180, 4, view.size, (v) => String(v), see('size')),
      seg('סדר', '', [['weight', 'לפי ערך'], ['source', 'לפי מקור']], view.sort, see('sort')),
      seg('רקע התמונות', '', [['#ffffff', 'לבן'], ['#d9d9de', 'אפור'], ['#8d8d96', 'כהה']], view.tile, see('tile')),
      seg('מראה', '', [['dark', 'כהה'], ['light', 'בהיר']], view.theme, see('theme')),
    ),
    h('div', { class: 'acts' },
      h('button', { class: 'quiet', onclick: () => ((rules = { ...E.RULES, off: [] }), (view = { ...VIEW, lang: view.lang }), write('view', view), dress(), refresh()) }, 'לחזור להגדרות הרגילות'),
      h('button', { class: 'quiet', onclick: async (e) => {
        const b = e.target
        await S.forget()
        b.textContent = 'נמחק. בחיפוש הבא יוריד מחדש'
      } }, 'למחוק את מה שנשמר מהמאגרים'),
    ),
    h('p', { class: 'hint' }, 'החיפוש רץ במכשיר שלך. ל-Global Symbols נשלחת רק המילה באנגלית, כדי לקבל ממנו תמונות. הציורים נקראים מהאתרים של המקורות ולא נשמרים כאן.'),
  )
  $('settings').scrollTop = at
}
$('gear').addEventListener('click', () => ($('settings').showModal(), settings()))

// ── the beginning ──
function filters() {
  $('show').replaceChildren(...[['all', 'הכול'], ['tested', 'רק מחקר'], ['nohabit', 'בלי אייקונים']].map(([v, t]) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(view.show === v), onclick: () => ((view.show = v), look()) }, t)), h('button', { class: 'chip get', type: 'button', onclick: downloadAll }, icon('down'), 'הורדת הכול'))
  $('show').hidden = !words.length
  $('key').hidden = !words.length
}
$('key').append(...[['high', 'people', 'מחקר, הבינו'], ['mid', 'people', 'מחקר, חלק הבינו'], ['low', 'people', 'מחקר, לא הבינו'], ['pro', 'pen', 'מקצועי, לא נבדק'], ['habit', 'screen', 'הרגל של מסכים']].map(([l, i, t]) => h('span', { class: 'worth ' + l }, icon(i), t)))
$('examples').append(...['כבד', 'הגדרות, שמירה, מחיקה', 'תיק צד', 'רוח'].map((t) => h('button', { class: 'chip', type: 'button', onclick: () => (($('words').value = t), $('ask').requestSubmit()) }, t)))
dress()
draw()
if (words.length) start()
