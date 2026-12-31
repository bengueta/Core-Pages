// Where the pictures and the numbers are read from: each source's own official place, once, and then kept on this device.
import * as E from './engine.js'

const KEEP = 'photo-select-2'
const API = 'https://api.arasaac.org/v1/pictograms/all/'
const RAW = 'https://raw.githubusercontent.com/mulberrysymbols/mulberry-symbols/master/'
const FIG = 'https://ndownloader.figshare.com/files/'

const box = () => (globalThis.caches ? caches.open(KEEP).catch(() => null) : null)
export const forget = async () => globalThis.caches && caches.delete(KEEP)
globalThis.caches?.delete('photo-select-1').catch(() => {}) // (what an earlier version of the page kept)

const silent = new Map() // the places that did not answer, and when
/** fetched once; a place that is busy is asked again twice, a little later; one that was silent in the last half minute, only once */
async function get(url, name = url, options) {
  const c = await box()
  const at = 'https://keep.invalid/' + encodeURIComponent(name)
  const old = await c?.match(at)
  if (old) return old
  const host = new URL(url, location.href).host
  for (let turn = Date.now() - silent.get(host) < 30000 ? 2 : 0; ; turn++) {
    try {
      const r = await fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit', ...options })
      if (!r.ok) throw new Error(String(r.status))
      const body = await r.blob()
      silent.delete(host)
      await c?.put(at, new Response(body)).catch(() => {}) // (no room on the device: it is only fetched again)
      return new Response(body)
    } catch (e) {
      if (/^4(?!29)/.test(e.message)) throw e
      if (turn === 2) {
        silent.set(host, Date.now())
        throw e
      }
      await new Promise((done) => setTimeout(done, 700 * (turn + 1)))
    }
  }
}
const json = async (...a) => (await get(...a)).json()
const text = async (...a) => (await get(...a)).text()

/** the table of what people read, small and always first */
export const table = async () => {
  const r = await fetch('data/read.json')
  if (!r.ok) throw new Error(String(r.status))
  return r.json()
}

/** a few interface words in English, for the free search */
export const dictionary = async () => (await fetch('data/words-he.json')).json()

/** the lists of the collections, for the free search. tell(name, 'on' | 'done' | 'lost') */
export async function load(lang, tell) {
  const lost = []
  const part = async (name, f) => {
    tell(name, 'on')
    try {
      const x = await f()
      tell(name, 'done')
      return x
    } catch {
      lost.push(name)
      tell(name, 'lost')
      return null
    }
  }
  const [signs, a, m, s] = await Promise.all([
    part('אייקונים', async () => (await fetch('data/signs.json')).json()),
    part('ARASAAC', async () => {
      const [en, own] = await Promise.all([json(API + 'en'), lang === 'en' ? [] : json(API + lang)])
      return E.arasaac(en, lang === 'en' ? en : own)
    }),
    part('MultiPic', async () => E.multipic(await text(FIG + '61770304'), lang)),
    part('Mulberry', async () => E.mulberry(await text(RAW + 'scripts/data/symbol-info.csv'))),
  ])
  return { all: [...(m || []), ...(a || []), ...(s || [])], signs, lost }
}

/** what the four sets of Global Symbols call by these words */
export async function ask(senses, off) {
  const got = [],
    lost = new Set()
  const list = Object.entries(E.GLOBAL).flatMap(([src, set]) => (off.includes(src) ? [] : senses.filter((w) => /^[a-z -]+$/.test(w)).map((w) => [src, set, w]))).map((x, i) => [...x, i])
  const next = async () => {
    for (let x; (x = list.shift()); ) {
      const [src, set, w, i] = x
      try {
        const l = await json(`https://globalsymbols.com/api/v1/labels/search?language=eng&language_iso_format=639-3&limit=100&symbolset=${set}&query=${encodeURIComponent(w)}`, `global ${set} ${w}`)
        got[i] = E.symbols(src, l) // (in the order they were asked, not in the order they answered)
      } catch {
        lost.add(src)
      }
    }
  }
  await Promise.all([next(), next(), next(), next()])
  const out = new Map()
  for (const e of got.flat()) if (e && !out.has(e.url)) out.set(e.url, e)
  return { all: [...out.values()], lost: [...lost] }
}

// ── MultiPic's drawings: they are in one archive at their authors' place, and only the one that is shown is read out of it ──
const ZIP = { url: FIG + '34462376', size: 15534754, list: 130000 }
let list = null
async function drawings() {
  const from = ZIP.size - ZIP.list
  const b = await (await get(ZIP.url, 'multipic list', { headers: { Range: `bytes=${from}-${ZIP.size - 1}` } })).arrayBuffer()
  if (b.byteLength !== ZIP.list) throw new Error('not a part')
  const v = new DataView(b),
    out = new Map()
  let p = b.byteLength - 22
  while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--
  p = v.getUint32(p + 16, true) - from
  while (p + 46 < b.byteLength && v.getUint32(p, true) === 0x02014b50) {
    const [a, x, c] = [28, 30, 32].map((i) => v.getUint16(p + i, true))
    const name = new TextDecoder().decode(new Uint8Array(b, p + 46, a))
    const id = /^MultiPic[^/]*\/(PICTURE_\d+)\.png$/.exec(name)
    if (id) out.set(id[1], { way: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) })
    p += 46 + a + x + c
  }
  return out
}
/** the picture itself, to make files of: the largest its source has */
export async function original(c, side = 1024) {
  if (c.src === 'MultiPic') {
    await multipicPicture(c.id)
    return blobs.get(c.id)
  }
  const url = c.src === 'ARASAAC' ? `https://static.arasaac.org/pictograms/${c.id}/${c.id}_${side > 500 ? 2500 : 500}.png` : picture(c)
  const r = await fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit' })
  if (!r.ok) throw new Error(String(r.status))
  return r.blob()
}

const pictures = new Map(),
  blobs = new Map()
export function multipicPicture(id) {
  if (!pictures.has(id))
    pictures.set(
      id,
      (async () => {
        list ??= drawings()
        const e = (await list).get(id)
        const b = await (await get(ZIP.url, 'multipic ' + id, { headers: { Range: `bytes=${e.at}-${e.at + e.size + 600}` } })).arrayBuffer()
        const v = new DataView(b)
        const from = 30 + v.getUint16(26, true) + v.getUint16(28, true)
        let blob = new Blob([new Uint8Array(b, from, e.size)])
        if (e.way === 8) blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()
        blob = new Blob([blob], { type: 'image/png' })
        blobs.set(id, blob)
        return URL.createObjectURL(blob)
      })().catch((e) => {
        list = null
        pictures.delete(id)
        throw e
      }),
    )
  return pictures.get(id)
}

/** the address of a card's picture (a promise for MultiPic) */
export function picture(c) {
  if (c.src === 'MultiPic') return multipicPicture(c.id)
  if (c.src === 'ARASAAC') return `https://static.arasaac.org/pictograms/${c.id}/${c.id}_300.png`
  if (c.src === 'Mulberry') return `${RAW}EN/${encodeURIComponent(c.id)}.svg`
  if (c.src === 'Emoji') return `https://raw.githubusercontent.com/twitter/twemoji/master/assets/svg/${E.code(c.id)}.svg`
  if (c.src === 'Photo') return `photos/${c.id}.webp`
  return c.url
}
