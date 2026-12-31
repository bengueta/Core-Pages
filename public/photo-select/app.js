import * as E from './engine.js'
import * as S from './sources.js'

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

const VIEW = { lang: 'he', size: 96, sort: 'weight', show: 'all', theme: 'dark', tile: '#ffffff' }
let rules = read('rules', E.RULES)
let view = read('view', VIEW)
let words = read('words', { list: [] }).list
let data = null
let picked = { part: null, keys: new Set() }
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
function why(c) {
  if (c.near) return 'רק קרוב למילה, לא המילה עצמה'
  if (c.sign) return 'הרגל של מסכים, לא נבדק'
  if (c.src === 'Iconary') return `ציירו את זה ב-${pct(c.share)} מתוך ${c.games} משחקים, ו-${pct(c.sure)} מהמשחקים האלה נוחשו`
  if (c.called) return `האנשים שנבדקו קראו לזה "${c.called}" (${pct(c.sure)}), לא המילה שחיפשת`
  if (c.src === 'MultiPic') return `${pct(c.sure)} כתבו את אותה מילה. ממוצע ב-${c.all[1]} שפות: ${pct(c.all[0])}`
  if (c.sure !== undefined) return `${pct(c.sure)} הבינו` + (c.said ? `. רוב האנשים כתבו (בספרדית) "${c.said[0]}", ${pct(c.said[1])}` : '')
  if (c.word) return `לא ידוע אם הציור הזה נבדק. ציור של אותה מילה נבדק: ${pct(c.word[0])} הבינו`
  return 'ציור מקצועי, לא נבדק על אנשים'
}
const tagOf = (c) => (c.sign ? 'habit' : c.strong ? 'tested' : c.weight < 1 ? 'low' : '')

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
  picked = { part: null, keys: new Set() }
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
    $('look').append(h('div', { class: 'word' }, h('h3', {}, 'איך זה עובד'), h('p', { class: 'hint' }, 'כותבים מילה ורואים איך מאגרי מחקר ומאגרים מקצועיים מציירים אותה. מסמנים תמונות שמראות אותו רעיון, והכלי סופר קולות ואומר איזה רעיון חזר הכי הרבה, ואם אנשים באמת נבדקו עליו.')))
  summary()
  bar()
}

function shown(p) {
  let l = p.cards
  if (view.show === 'tested') l = l.filter((c) => c.sure !== undefined && !c.near)
  if (view.show === 'nohabit') l = l.filter((c) => !c.sign)
  const order = Object.keys(E.SOURCES)
  return view.sort === 'source' ? [...l].sort((a, b) => order.indexOf(a.src) - order.indexOf(b.src)) : [...l].sort((a, b) => b.weight - a.weight)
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
  if (p.others.length && p.senses.length) box.append(h('p', { class: 'hint' }, 'המילה היא גם: ', h('span', { dir: 'ltr' }, p.others.join(', ')), '. תמונה של אלה תטעה.'))
  const l = shown(p)
  if (!l.length) box.append(h('p', { class: 'hint' }, p.cards.length ? 'הסינון בהגדרות מסתיר את כל התמונות כאן.' : 'לא נמצאה תמונה. נסה מילה פשוטה יותר או מילה נרדפת.'))
  box.append(h('div', { class: 'grid' }, l.map((c) => cardView(p, c))))
  if (p.cards.length) box.append(tallyView(p))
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
const drop = () => (picked = { part: null, keys: new Set() })

function cardView(p, c) {
  const at = p.groups.findIndex((g) => g.cards.includes(c.key))
  const on = picked.part === p && picked.keys.has(c.key)
  return h('div', { class: `pic${at >= 0 ? ' grouped' : ''}${p.left.includes(c.key) ? ' left' : ''}${on ? ' on' : ''}`, hue: at >= 0 ? hue(at) : 'transparent' },
    h('button', { class: 'face', type: 'button', 'aria-pressed': String(on), 'aria-label': `${c.en[0]}, ${c.src}, משקל ${num(c.weight)}`, onclick: () => pick(p, c) },
      image(c), h('span', { class: 'tag ' + tagOf(c), dir: 'ltr' }, times(c.weight)), at >= 0 && h('span', { class: 'in' }, LETTERS[at] || at + 1)),
    h('button', { class: 'more', type: 'button', 'aria-label': `פרטים על ${c.en[0]}`, onclick: () => details(c) }, h('b', { dir: 'auto' }, c.own[0] || c.en[0]), h('span', {}, c.src)),
  )
}

function pick(p, c) {
  if (picked.part !== p) picked = { part: p, keys: new Set() }
  picked.keys.has(c.key) ? picked.keys.delete(c.key) : picked.keys.add(c.key)
  if (!picked.keys.size) drop()
  draw()
}

function place(group) {
  const p = picked.part
  const keys = [...picked.keys]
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
  b.hidden = !picked.keys.size
  if (b.hidden) return
  const p = picked.part
  const placed = [...picked.keys].some((k) => p.left.includes(k) || p.groups.some((g) => g.cards.includes(k)))
  b.replaceChildren(
    h('span', {}, picked.keys.size === 1 ? 'תמונה אחת' : picked.keys.size + ' תמונות'),
    h('button', { class: 'main', onclick: () => place('new') }, 'אותו רעיון'),
    ...p.groups.map((g, i) => h('button', { class: 'quiet dot', hue: hue(i), onclick: () => place(g) }, 'לצרף ל' + (g.name || LETTERS[i]))),
    h('button', { class: 'quiet', onclick: () => place('left') }, 'לא קשור'),
    ...(placed ? [h('button', { class: 'quiet', onclick: () => place(null) }, 'להוציא')] : []),
    h('button', { class: 'quiet', onclick: () => (drop(), draw()) }, 'ביטול'),
  )
}

const voted = (p) => E.vote(p.cards || [], p.groups, p.take)

function tallyView(p) {
  const v = voted(p)
  const box = h('div', {})
  if (!v.won) return box.append(h('p', { class: 'hint' }, 'סמן תמונות שמראות אותו רעיון ולחץ "אותו רעיון". מה שלא מתאים: "לא קשור".')), box
  const free = p.cards.filter((c) => !p.left.includes(c.key) && !p.groups.some((g) => g.cards.includes(c.key))).length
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
  const l = words.flatMap((w) => w.parts.map((p) => ({ w, p, v: p.ready ? voted(p) : { ground: 'none' } })))
  const title = (w, p) => w.label + (w.parts.length > 1 ? ' · ' + (p.label !== w.label ? p.label : p.senses.join(' / ')) : '')
  const say = ({ v }) => (v.tie ? 'תיקו: עוד לא נבחר' : GROUND[v.ground](v))
  const nameOf = (p, v) => v.won.name || 'רעיון ' + (LETTERS[p.groups.findIndex((g) => g.id === v.won.id)] || '')
  $('sum').replaceChildren(
    ...l.map((x) =>
      h('article', { class: 'done' },
        h('h2', { dir: 'auto' }, title(x.w, x.p)),
        x.v.won && h('div', { class: 'strip' }, x.v.won.l.map((c) => h('div', {}, image(c)))),
        x.v.won && h('div', {}, nameOf(x.p, x.v), h('span', { class: 'hint' }, ` · ${num(x.v.won.votes)} מתוך ${num(x.v.all)} קולות`)),
        h('div', { class: 'ground ' + (x.v.tie ? 'weak' : x.v.ground) }, say(x)),
      ),
    ),
    l.length ? h('div', { class: 'acts' },
      h('button', { class: 'main', onclick: async (e) => {
        const t = l.map((x) => `${title(x.w, x.p)}${x.p.senses.length ? ` (${x.p.senses.join(' / ')})` : ''}: ` + (x.v.won ? `${nameOf(x.p, x.v)} | ${say(x)} | ${num(x.v.won.votes)} מתוך ${num(x.v.all)} קולות | ${[...new Set(x.v.won.l.map((c) => c.src))].join(', ')}` : say(x))).join('\n')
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
  d.replaceChildren(h('div', { class: 'sheet' }, h('header', {}, h('h2', { dir: 'auto' }, title), h('button', { class: 'x', 'aria-label': 'סגירה', onclick: () => d.close() }, '×')), ...kids))
  if (!d.open) d.showModal()
}
for (const id of ['settings', 'card']) $(id).addEventListener('click', (e) => e.target === e.currentTarget && e.currentTarget.close())

function details(c) {
  const s = E.SOURCES[c.src]
  sheet($('card'), c.own[0] || c.en[0],
    h('div', { class: 'big' }, image(c)),
    h('div', { class: 'about' },
      h('p', {}, h('b', {}, why(c))),
      h('p', {}, `משקל בהצבעה: ${times(c.weight)}`),
      h('p', {}, 'שמות באנגלית: ', h('span', { dir: 'ltr' }, c.en.slice(0, 6).join(', '))),
      h('p', {}, `${KIND[s.kind]} · ${s.by} · `, h('a', { href: s.link, target: '_blank', rel: 'noopener noreferrer' }, 'אתר המקור')),
      h('p', { class: 'hint' }, 'התמונה היא דוגמה ללמוד ממנה מה לצייר. לפני שמשתמשים בה עצמה צריך לבדוק את הרישיון באתר המקור.'),
    ),
  )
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
      slide('תמונות מכל מקור', 'אוטומטי: 2 עד 4, לפי המקור', 0, 8, 1, rules.most, (v) => (v ? String(v) : 'אוטומטי'), rule('most')),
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
      seg('סדר', '', [['weight', 'לפי משקל'], ['source', 'לפי מקור']], view.sort, see('sort')),
      seg('מה להראות', '', [['all', 'הכל'], ['nohabit', 'בלי אייקונים'], ['tested', 'רק נבדק']], view.show, see('show')),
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
$('examples').append(...['כבד', 'הגדרות, שמירה, מחיקה', 'תיק צד', 'רוח'].map((t) => h('button', { class: 'chip', type: 'button', onclick: () => (($('words').value = t), $('ask').requestSubmit()) }, t)))
dress()
draw()
if (words.length) start()
