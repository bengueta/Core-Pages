// The small engine of the downloads: takes a picture as its source gives it, clears what is behind it, and makes every
// format of it on this device. Nothing is sent anywhere. Nothing of the page is known here.

const enc = new TextEncoder()
export const SIZES = [32, 64, 128, 256, 512, 1024, 2048]
export const FORMATS = {
  png: { name: 'PNG', note: 'שקוף, לכל שימוש', sized: true },
  svg: { name: 'SVG', note: 'נשאר חד בכל גודל' },
  webp: { name: 'WebP', note: 'שקוף וקל, לאתרים', sized: true },
  jpg: { name: 'JPG', note: 'בלי שקיפות, עם רקע', sized: true },
  ico: { name: 'ICO', note: 'חלונות ואתרים, 16 עד 256' },
  icns: { name: 'ICNS', note: 'אייקון למק, 16 עד 1024' },
  pdf: { name: 'PDF', note: 'שקוף, להדפסה' },
  site: { name: 'ערכת אתר', note: 'favicon, אייקון לטלפון ו-manifest' },
}

// ── from bytes to pixels ──
const isSvg = (b) => /svg/.test(b.type) || false
const head = async (b) => new TextDecoder().decode(await b.slice(0, 400).arrayBuffer())

/** an svg that can stand alone: with a size, with a box, and with nothing in it that runs */
export function cleanSvg(text, side) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const s = doc.documentElement
  if (s.nodeName.toLowerCase() !== 'svg') throw new Error('no svg')
  for (const e of [...s.querySelectorAll('script,foreignObject,iframe')]) e.remove()
  for (const e of [s, ...s.querySelectorAll('*')]) for (const a of [...e.attributes]) if (/^on/i.test(a.name) || (/href$/i.test(a.name) && !/^(#|data:image)/.test(a.value))) e.removeAttribute(a.name)
  const w = parseFloat(s.getAttribute('width')) || 0,
    h = parseFloat(s.getAttribute('height')) || 0
  if (!s.getAttribute('viewBox') && w && h) s.setAttribute('viewBox', `0 0 ${w} ${h}`)
  const v = (s.getAttribute('viewBox') || '0 0 24 24').split(/[\s,]+/).map(Number)
  if (side) {
    const k = side / Math.max(v[2], v[3])
    s.setAttribute('width', Math.max(1, Math.round(v[2] * k)))
    s.setAttribute('height', Math.max(1, Math.round(v[3] * k)))
  }
  return new XMLSerializer().serializeToString(doc)
}

function image(blob) {
  const url = URL.createObjectURL(blob)
  return new Promise((ok, no) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => no(new Error('not a picture'))
    i.src = url
  }).finally(() => setTimeout(() => URL.revokeObjectURL(url), 1000))
}
const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h })
const pen = (c) => c.getContext('2d', { willReadFrequently: true })

/** {canvas, svg}: the picture drawn as large as it is needed, and its own svg when it has one */
export async function open(blob, side) {
  const vector = isSvg(blob) || /<svg[\s>]/i.test(await head(blob))
  const text = vector ? await blob.text() : null
  const i = await image(vector ? new Blob([cleanSvg(text, side)], { type: 'image/svg+xml' }) : blob)
  const k = vector ? 1 : Math.min(1, side / Math.max(i.naturalWidth, i.naturalHeight))
  const c = canvas(Math.max(1, Math.round(i.naturalWidth * k)), Math.max(1, Math.round(i.naturalHeight * k)))
  const p = pen(c)
  p.imageSmoothingQuality = 'high'
  p.drawImage(i, 0, 0, c.width, c.height)
  return { canvas: c, svg: vector ? cleanSvg(text) : null }
}

// ── what is behind the picture ──
/**
 * Clears a background of one colour, in place. around: only what is reached from the edge. all: closed places of the same colour too.
 * step: how far from that colour is still the background; a photograph has white things on white, so it takes a small one.
 * Returns {how, colour}. how: 'was' when it was clear already, 'done', or 'none' when there is no one colour behind (a scene, a photograph).
 */
export function clear(d, w, h, how = 'around', step = 26) {
  const n = w * h
  const edge = []
  for (let x = 0; x < w; x++) edge.push(x, n - 1 - x)
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1)
  if (edge.filter((i) => d[4 * i + 3] < 20).length > 0.3 * edge.length) return { how: 'was' }
  // the colour most of the edge has
  const count = new Map()
  for (const i of edge) {
    const k = ((d[4 * i] >> 4) << 8) | ((d[4 * i + 1] >> 4) << 4) | (d[4 * i + 2] >> 4)
    const x = count.get(k) || [0, 0, 0, 0]
    x[0]++, (x[1] += d[4 * i]), (x[2] += d[4 * i + 1]), (x[3] += d[4 * i + 2])
    count.set(k, x)
  }
  const top = [...count.values()].sort((a, b) => b[0] - a[0])[0]
  const B = [top[1] / top[0], top[2] / top[0], top[3] / top[0]]
  const far = (i) => Math.max(Math.abs(d[4 * i] - B[0]), Math.abs(d[4 * i + 1] - B[1]), Math.abs(d[4 * i + 2] - B[2]))
  if (edge.filter((i) => far(i) < step).length < 0.6 * edge.length) return { how: 'none' }
  const back = new Uint8Array(n)
  if (how === 'all') for (let i = 0; i < n; i++) back[i] = far(i) < step ? 1 : 0
  else {
    const go = new Int32Array(n)
    let end = 0
    const put = (i) => !back[i] && far(i) < step && ((back[i] = 1), (go[end++] = i))
    edge.forEach(put)
    for (let a = 0; a < end; a++) {
      const i = go[a],
        x = i % w
      if (x) put(i - 1)
      if (x < w - 1) put(i + 1)
      if (i >= w) put(i - w)
      if (i < n - w) put(i + w)
    }
  }
  // the rim is a mix of the drawing and of what was behind it: the drawing's own colour, and as much of it as there was
  const src = new Uint8ClampedArray(d)
  const get = (i) => [src[4 * i], src[4 * i + 1], src[4 * i + 2]]
  const near = (i, r, f) => {
    const x = i % w,
      y = (i / w) | 0
    for (let b = Math.max(0, y - r); b <= Math.min(h - 1, y + r); b++) for (let a = Math.max(0, x - r); a <= Math.min(w - 1, x + r); a++) f(b * w + a)
  }
  for (let i = 0; i < n; i++) {
    if (back[i]) {
      d[4 * i + 3] = 0
      continue
    }
    const x = i % w
    const rim = (x && back[i - 1]) || (x < w - 1 && back[i + 1]) || (i >= w && back[i - w]) || (i < n - w && back[i + w]) || (x > 1 && back[i - 2]) || (x < w - 2 && back[i + 2]) || (i >= 2 * w && back[i - 2 * w]) || (i < n - 2 * w && back[i + 2 * w])
    if (!rim) continue
    let F = get(i),
      best = -1
    near(i, 2, (j) => {
      if (back[j]) return
      const q = get(j),
        m = Math.abs(q[0] - B[0]) + Math.abs(q[1] - B[1]) + Math.abs(q[2] - B[2])
      if (m > best) (best = m), (F = q)
    })
    const p = get(i)
    let up = 0,
      down = 0
    for (let c = 0; c < 3; c++) (up += (p[c] - B[c]) * (F[c] - B[c])), (down += (F[c] - B[c]) ** 2)
    const a = down ? Math.min(1, Math.max(0, up / down)) : 1
    if (a > 0.97) continue
    for (let c = 0; c < 3; c++) d[4 * i + c] = F[c]
    d[4 * i + 3] = Math.round(src[4 * i + 3] * a)
  }
  return { how: 'done', colour: `rgb(${B.map(Math.round).join()})` }
}

/** the picture alone in the middle of a clear square, with a little air round it */
export function square(c, air = 0.04) {
  const { data } = pen(c).getImageData(0, 0, c.width, c.height)
  let [a, b, r, s] = [c.width, c.height, -1, -1]
  for (let y = 0, i = 3; y < c.height; y++)
    for (let x = 0; x < c.width; x++, i += 4)
      if (data[i] > 8) {
        if (x < a) a = x
        if (x > r) r = x
        if (y < b) b = y
        if (y > s) s = y
      }
  if (r < 0) return c
  const w = r - a + 1,
    h = s - b + 1,
    side = Math.ceil(Math.max(w, h) / (1 - 2 * air))
  const out = canvas(side)
  pen(out).drawImage(c, a, b, w, h, Math.round((side - w) / 2), Math.round((side - h) / 2), w, h)
  return out
}

/** smaller by halves, so that a thin line is not lost on the way */
export function resize(c, side, behind) {
  let from = c
  while (from.width > 2 * side) {
    const half = canvas(Math.ceil(from.width / 2))
    pen(half).imageSmoothingQuality = 'high'
    pen(half).drawImage(from, 0, 0, half.width, half.height)
    from = half
  }
  const out = canvas(side)
  const p = pen(out)
  if (behind) (p.fillStyle = behind), p.fillRect(0, 0, side, side)
  p.imageSmoothingQuality = 'high'
  p.drawImage(from, 0, 0, side, side)
  return out
}

// (toBlob waits for a quiet moment of the page, up to a second for each file; this does not)
async function encode(c, type, q) {
  const [top, body] = c.toDataURL(type, q).split(',')
  if (!top.includes(type)) throw new Error('this browser cannot make ' + type)
  return new Blob([Uint8Array.from(atob(body), (x) => x.charCodeAt(0))], { type })
}
const png = (c, side) => encode(resize(c, side), 'image/png')
const bytes = async (b) => new Uint8Array(await b.arrayBuffer())

// ── files that hold pictures ──
export async function ico(c, sizes = [16, 24, 32, 48, 64, 128, 256]) {
  const l = await Promise.all(sizes.map(async (s) => bytes(await png(c, s))))
  const h = new DataView(new ArrayBuffer(6 + 16 * l.length))
  h.setUint16(2, 1, true)
  h.setUint16(4, l.length, true)
  let at = h.byteLength
  l.forEach((b, i) => {
    const o = 6 + 16 * i
    h.setUint8(o, sizes[i] % 256)
    h.setUint8(o + 1, sizes[i] % 256)
    h.setUint16(o + 4, 1, true)
    h.setUint16(o + 6, 32, true)
    h.setUint32(o + 8, b.length, true)
    h.setUint32(o + 12, at, true)
    at += b.length
  })
  return new Blob([h, ...l], { type: 'image/x-icon' })
}

export async function icns(c) {
  const kinds = { icp4: 16, icp5: 32, ic11: 32, ic12: 64, ic07: 128, ic13: 256, ic08: 256, ic14: 512, ic09: 512, ic10: 1024 }
  const made = {}
  const parts = []
  let all = 8
  for (const [k, s] of Object.entries(kinds)) {
    const b = (made[s] ??= await bytes(await png(c, s)))
    const h = new DataView(new ArrayBuffer(8))
    enc.encode(k).forEach((x, i) => h.setUint8(i, x))
    h.setUint32(4, b.length + 8)
    parts.push(h, b)
    all += b.length + 8
  }
  const h = new DataView(new ArrayBuffer(8))
  enc.encode('icns').forEach((x, i) => h.setUint8(i, x))
  h.setUint32(4, all)
  return new Blob([h, ...parts], { type: 'image/icns' })
}

const deflate = async (u8) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())
export async function pdf(c, side = 1024) {
  const { data } = pen(resize(c, side)).getImageData(0, 0, side, side)
  const rgb = new Uint8Array(3 * side * side),
    a = new Uint8Array(side * side)
  for (let i = 0; i < a.length; i++) {
    a[i] = data[4 * i + 3]
    for (let k = 0; k < 3; k++) rgb[3 * i + k] = a[i] ? data[4 * i + k] : 255
  }
  const pic = await deflate(rgb),
    mask = await deflate(a)
  const draw = enc.encode('q 512 0 0 512 0 0 cm /P Do Q')
  const like = `/Type /XObject /Subtype /Image /Width ${side} /Height ${side} /BitsPerComponent 8 /Filter /FlateDecode`
  const things = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    ['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 512 512] /Contents 4 0 R /Resources << /XObject << /P 5 0 R >> >> >>'],
    [`<< /Length ${draw.length} >>`, draw],
    [`<< ${like} /ColorSpace /DeviceRGB /SMask 6 0 R /Length ${pic.length} >>`, pic],
    [`<< ${like} /ColorSpace /DeviceGray /Length ${mask.length} >>`, mask],
  ]
  const out = [enc.encode('%PDF-1.4\n%\u00e2\u00e3\n')]
  let at = out[0].length
  const where = []
  const put = (x) => (out.push(x), (at += x.length))
  things.forEach(([dict, stream], i) => {
    where.push(at)
    put(enc.encode(`${i + 1} 0 obj\n${dict}\n`))
    if (stream) put(enc.encode('stream\n')), put(stream), put(enc.encode('\nendstream\n'))
    put(enc.encode('endobj\n'))
  })
  const start = at
  put(enc.encode(`xref\n0 7\n0000000000 65535 f \n${where.map((x) => String(x).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`))
  return new Blob(out, { type: 'application/pdf' })
}

const base64 = async (b) => {
  const u = await bytes(b)
  let s = ''
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192))
  return btoa(s)
}

/**
 * All the files of one picture: [[name, Blob]].
 * o: {formats, sizes, behind: 'around' | 'all' | 'keep', step: clear's}. Told back: {files, cleared, vector, failed}
 */
export async function make(blob, name, o) {
  const big = Math.max(o.formats.some((f) => FORMATS[f].sized) ? Math.max(...o.sizes) : 0, o.formats.some((f) => f === 'icns' || f === 'pdf') ? 1024 : 512)
  const { canvas: raw, svg } = await open(blob, Math.min(2048, big))
  let cleared = 'keep',
    paper = '#fff' // (behind a format that cannot be clear; white lines on black stay on their black)
  if (o.behind !== 'keep') {
    const p = pen(raw),
      d = p.getImageData(0, 0, raw.width, raw.height)
    const x = clear(d.data, raw.width, raw.height, o.behind, o.step)
    cleared = x.how
    paper = x.colour || paper
    p.putImageData(d, 0, 0)
  }
  const c = square(raw)
  const files = [],
    failed = []
  const sized = async (ext, f) => {
    for (const s of o.sizes) files.push([`${name}-${s}.${ext}`, await f(s)])
  }
  const ways = {
    png: () => sized('png', (s) => png(c, s)),
    webp: () => sized('webp', (s) => encode(resize(c, s), 'image/webp', 0.92)),
    jpg: () => sized('jpg', (s) => encode(resize(c, s, paper), 'image/jpeg', 0.92)),
    ico: async () => files.push([`${name}.ico`, await ico(c)]),
    icns: async () => files.push([`${name}.icns`, await icns(c)]),
    pdf: async () => files.push([`${name}.pdf`, await pdf(c)]),
    svg: async () => {
      // (its own lines when the source has them; else the cleared picture inside an svg, and the name says so)
      if (svg && cleared !== 'done') return files.push([`${name}.svg`, new Blob([svg], { type: 'image/svg+xml' })])
      const side = Math.min(1024, c.width)
      files.push([`${name}-embedded.svg`, new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}"><image width="${side}" height="${side}" href="data:image/png;base64,${await base64(await png(c, side))}"/></svg>`], { type: 'image/svg+xml' })])
    },
    site: async () => {
      const at = `${name}-site/`
      files.push([at + 'favicon.ico', await ico(c, [16, 32, 48])])
      files.push([at + 'apple-touch-icon.png', await encode(resize(c, 180, paper), 'image/png')])
      for (const s of [192, 512]) files.push([`${at}icon-${s}.png`, await png(c, s)])
      files.push([at + 'manifest.webmanifest', new Blob([JSON.stringify({ icons: [192, 512].map((s) => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }, null, 2)])])
      files.push([at + 'head.html', new Blob(['<link rel="icon" href="favicon.ico" sizes="48x48">\n<link rel="icon" href="icon-192.png" type="image/png" sizes="192x192">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<link rel="manifest" href="manifest.webmanifest">\n'])])
    },
  }
  for (const f of o.formats) {
    try {
      await ways[f]()
    } catch {
      failed.push(f)
    }
  }
  return { files, cleared, vector: !!svg, failed }
}

// ── one file of many ──
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})
export const crc = (u8) => {
  let c = ~0
  for (const b of u8) c = TABLE[(c ^ b) & 255] ^ (c >>> 8)
  return ~c >>> 0
}
export async function zip(files) {
  const out = [],
    list = []
  let at = 0
  const now = new Date()
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1),
    day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  for (const [name, blob] of files) {
    const n = enc.encode(name),
      b = await bytes(blob),
      sum = crc(b)
    const same = (v, o) => {
      v.setUint16(o, 20, true)
      v.setUint16(o + 2, 0x0800, true) // (names in utf-8)
      v.setUint16(o + 6, time, true)
      v.setUint16(o + 8, day, true)
      v.setUint32(o + 10, sum, true)
      v.setUint32(o + 14, b.length, true)
      v.setUint32(o + 18, b.length, true)
      v.setUint16(o + 22, n.length, true)
    }
    const h = new DataView(new ArrayBuffer(30))
    h.setUint32(0, 0x04034b50, true)
    same(h, 4)
    const l = new DataView(new ArrayBuffer(46))
    l.setUint32(0, 0x02014b50, true)
    l.setUint16(4, 20, true)
    same(l, 6)
    l.setUint32(42, at, true)
    out.push(h, n, b)
    list.push(l, n)
    at += 30 + n.length + b.length
  }
  const long = list.reduce((a, x) => a + x.byteLength, 0)
  const e = new DataView(new ArrayBuffer(22))
  e.setUint32(0, 0x06054b50, true)
  e.setUint16(8, files.length, true)
  e.setUint16(10, files.length, true)
  e.setUint32(12, long, true)
  e.setUint32(16, at, true)
  return new Blob([...out, ...list, e], { type: 'application/zip' })
}

export function save(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name.split('/').pop() })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
