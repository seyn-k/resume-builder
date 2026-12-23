import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { ResumePages } from '../components/ResumePages'
import type { Resume } from '../types'

/** Draws the resume at true size, off screen, and waits until its letters and page breaks have settled. */
export async function stage(resume: Resume) {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-20000px;top:0;pointer-events:none'
  host.setAttribute('aria-hidden', 'true')
  document.body.append(host)
  const root = createRoot(host)
  root.render(createElement(ResumePages, { resume }))
  const close = () => { root.unmount(); host.remove() }
  const end = Date.now() + 15000
  while (!host.querySelector('.rs[data-ready]')) {
    if (Date.now() > end) { close(); throw new Error('The page took too long to prepare. Please try again.') }
    await new Promise((r) => setTimeout(r, 40))
  }
  await document.fonts.ready
  await Promise.all([...host.querySelectorAll('img')].map((i) => i.decode().catch(() => {})))
  // One more measurement may follow the last letters arriving.
  await new Promise((r) => setTimeout(r, 80))
  return { host, pages: [...host.querySelectorAll<HTMLElement>('.rs-page')], close }
}

type RGB = [number, number, number]
const colour = (css: string): RGB | null => {
  const n = css.match(/[\d.]+/g)?.map(Number)
  return !n || n.length < 3 || n[3] === 0 ? null : [n[0] / 255, n[1] / 255, n[2] / 255]
}
interface Run { text: string; left: number; right: number; top: number }

/** Splits a piece of text into the lines the browser broke it into. */
function linesOf(node: Text): Run[] {
  const out: Run[] = [], range = document.createRange()
  let at = 0
  for (const ch of node.data) {
    range.setStart(node, at)
    range.setEnd(node, at += ch.length)
    const box = range.getClientRects()[0]
    if (!box || !box.width) continue
    const last = out.at(-1)
    const text = /\s/.test(ch) ? ' ' : ch
    if (last && Math.abs(last.top - box.top) < 2 && box.left >= last.right - 1) { last.text += text; last.right = box.right } else out.push({ text, left: box.left, right: box.right, top: box.top })
  }
  return out
}

function roundPhoto(img: HTMLImageElement, size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = Math.round(size * 4)
  const g = c.getContext('2d')!, s = Math.min(img.naturalWidth, img.naturalHeight)
  g.beginPath()
  g.arc(c.width / 2, c.width / 2, c.width / 2, 0, 7)
  g.clip()
  g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, c.width, c.width)
  return c.toDataURL('image/png')
}

/** Traces the real pages into a PDF with selectable text. `missing` lists characters the fonts cannot draw. */
export async function makePdf(resume: Resume): Promise<{ bytes: Uint8Array; pages: number; missing: string[] }> {
  const [{ PDFDocument, PDFString, rgb, setCharacterSpacing }, { default: fontkit }] = await Promise.all([import('pdf-lib'), import('@pdf-lib/fontkit')])
  const { pages, close } = await stage(resume)
  try {
    const doc = await PDFDocument.create()
    doc.registerFontkit(fontkit)
    doc.setTitle(`${resume.data.basics.name || resume.name} - Resume`)
    if (resume.data.basics.name) doc.setAuthor(resume.data.basics.name)
    doc.setLanguage(navigator.language || 'en')
    const load = async (set: string, weight: number) => {
      const res = await fetch(`${import.meta.env.BASE_URL}fonts/${resume.design.font}-${set}-${weight}.ttf`)
      if (!res.ok) throw new Error('A font could not be downloaded. Check your connection and try again.')
      const data = new Uint8Array(await res.arrayBuffer()), known = new Set(fontkit.create(data as never).characterSet)
      return { known, font: await doc.embedFont(data, { subset: true, features: { liga: false, kern: false, clig: false, calt: false } }) }
    }
    const [r1, r2, b1, b2] = await Promise.all([load('latin', 400), load('latin-ext', 400), load('latin', 700), load('latin-ext', 700)])
    const faces = { 400: [r1, r2], 700: [b1, b2] }
    const missing = new Set<string>(), pen = document.createElement('canvas').getContext('2d')!
    const K = 0.75 // CSS pixels to PDF points
    for (const el of pages) {
      const origin = el.getBoundingClientRect(), H = origin.height * K
      const page = doc.addPage([origin.width * K, H])
      const box = (x: number, y: number, w: number, h: number, c: RGB, radius = 0) => {
        if (w <= 0 || h <= 0) return
        const X = (x - origin.left) * K, Y = H - (y - origin.top) * K, W = w * K, T = h * K, r = Math.min(radius * K, T / 2)
        if (!r) page.drawRectangle({ x: X, y: Y - T, width: W, height: T, color: rgb(...c) })
        else page.drawSvgPath(`M${r} 0H${W - r}Q${W} 0 ${W} ${r}V${T - r}Q${W} ${T} ${W - r} ${T}H${r}Q0 ${T} 0 ${T - r}V${r}Q0 0 ${r} 0Z`, { x: X, y: Y, color: rgb(...c) })
      }
      const visit = async (e: HTMLElement) => {
        const st = getComputedStyle(e), at = e.getBoundingClientRect()
        const back = colour(st.backgroundColor)
        if (back && e !== el) box(at.left, at.top, at.width, at.height, back, parseFloat(st.borderRadius) || 0)
        const under = parseFloat(st.borderBottomWidth), side = parseFloat(st.borderLeftWidth)
        if (under) box(at.left, at.bottom - under, at.width, under, colour(st.borderBottomColor)!)
        const over = parseFloat(st.borderTopWidth)
        if (over) box(at.left, at.top, at.width, over, colour(st.borderTopColor)!)
        if (side) box(at.left, at.top, side, at.height, colour(st.borderLeftColor)!)
        if (e instanceof HTMLImageElement) {
          if (e.naturalWidth) page.drawImage(await doc.embedPng(roundPhoto(e, at.width)), { x: (at.left - origin.left) * K, y: H - (at.bottom - origin.top) * K, width: at.width * K, height: at.height * K })
          return
        }
        if (e instanceof HTMLAnchorElement) for (const q of e.getClientRects()) page.node.addAnnot(doc.context.register(doc.context.obj({
          Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0], Rect: [(q.left - origin.left) * K, H - (q.bottom - origin.top) * K, (q.right - origin.left) * K, H - (q.top - origin.top) * K],
          A: { Type: 'Action', S: 'URI', URI: PDFString.of(encodeURI(decodeURI(e.href)).replace(/[()\\]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)) },
        })))
        for (const n of e.childNodes) {
          if (n instanceof HTMLElement) await visit(n)
          else if (n instanceof Text) {
            const size = parseFloat(st.fontSize), weight = +st.fontWeight >= 600 ? 700 : 400, ink = colour(st.color) ?? [0, 0, 0]
            pen.font = `${weight} ${size}px ${st.fontFamily}`
            const rise = pen.measureText('x').fontBoundingBoxAscent
            for (const line of linesOf(n)) {
              // Mostly one run; a second font file holds signs such as the rupee.
              const runs: { text: string; face: (typeof faces)[400][number] }[] = []
              for (const ch of line.text) {
                const face = faces[weight].find((f) => f.known.has(ch.codePointAt(0)!))
                if (!face) { missing.add(ch); continue }
                if (runs.at(-1)?.face === face) runs.at(-1)!.text += ch
                else runs.push({ text: ch, face })
              }
              const natural = runs.reduce((t, r) => t + r.face.font.widthOfTextAtSize(r.text, size), 0)
              const count = [...line.text].length
              // Spreads any difference from the screen evenly, so every line ends exactly where it does there.
              const spread = missing.size ? 0 : (line.right - line.left - natural) / count
              let x = line.left
              page.pushOperators(setCharacterSpacing(spread * K))
              for (const r of runs) {
                page.drawText(r.text, { x: (x - origin.left) * K, y: H - (line.top + rise - origin.top) * K, size: size * K, font: r.face.font, color: rgb(...ink) })
                x += r.face.font.widthOfTextAtSize(r.text, size) + spread * [...r.text].length
              }
              page.pushOperators(setCharacterSpacing(0))
            }
          }
        }
      }
      await visit(el)
    }
    return { bytes: await doc.save(), pages: pages.length, missing: [...missing] }
  } finally { close() }
}

/** Uses the browser's own printing, which can also draw letters our fonts do not have. */
export async function printResume(resume: Resume) {
  const { pages, host, close } = await stage(resume)
  const sheet = document.createElement('div'), css = document.createElement('style')
  sheet.id = 'print-sheet'
  const frame = host.querySelector('.rs')!.cloneNode(false) as HTMLElement
  frame.append(...pages.map((p) => p.cloneNode(true)))
  sheet.append(frame)
  css.textContent = `@page { size: ${resume.design.paper === 'a4' ? 'A4' : 'letter'}; margin: 0 }`
  close()
  document.head.append(css)
  document.body.append(sheet)
  const title = document.title
  document.title = fileName(resume)
  await new Promise((r) => setTimeout(r, 60))
  const done = () => { sheet.remove(); css.remove(); document.title = title }
  addEventListener('afterprint', done, { once: true })
  window.print()
}

export const fileName = (r: Resume) => `${(r.data.basics.name || r.name).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'My'} Resume`
export function download(data: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(data)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
