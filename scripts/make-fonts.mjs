// Unpacks the resume fonts from WOFF to TTF, so the PDF uses exactly the letters seen on screen.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

const FONTS = ['source-sans-3', 'source-serif-4', 'eb-garamond', 'ibm-plex-sans', 'merriweather', 'libre-franklin']
mkdirSync('public/fonts', { recursive: true })
function toTtf(woff) {
  const count = woff.readUInt16BE(12)
  const tables = Array.from({ length: count }, (_, i) => {
    const o = 44 + i * 20
    const [at, packed, size] = [woff.readUInt32BE(o + 4), woff.readUInt32BE(o + 8), woff.readUInt32BE(o + 12)]
    const raw = woff.subarray(at, at + packed)
    return { tag: woff.subarray(o, o + 4), sum: woff.readUInt32BE(o + 16), data: packed < size ? inflateSync(raw) : raw }
  })
  const power = Math.floor(Math.log2(count))
  const head = Buffer.alloc(12 + count * 16)
  head.writeUInt32BE(woff.readUInt32BE(4), 0)
  head.writeUInt16BE(count, 4)
  head.writeUInt16BE(2 ** power * 16, 6)
  head.writeUInt16BE(power, 8)
  head.writeUInt16BE(count * 16 - 2 ** power * 16, 10)
  let at = head.length
  const body = tables.map((t, i) => {
    const o = 12 + i * 16
    t.tag.copy(head, o)
    head.writeUInt32BE(t.sum, o + 4)
    head.writeUInt32BE(at, o + 8)
    head.writeUInt32BE(t.data.length, o + 12)
    const padded = Buffer.concat([t.data, Buffer.alloc((4 - (t.data.length % 4)) % 4)])
    at += padded.length
    return padded
  })
  return Buffer.concat([head, ...body])
}
for (const f of FONTS) for (const set of ['latin', 'latin-ext']) for (const w of [400, 700]) {
  writeFileSync(`public/fonts/${f}-${set}-${w}.ttf`, toTtf(readFileSync(`node_modules/@fontsource/${f}/files/${f}-${set}-${w}-normal.woff`)))
}
