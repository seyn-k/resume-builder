import { parseResume, type Line } from './parse'

/** Opens an old resume in this browser. The file is never sent anywhere. */
export async function readResume(file: File) {
  if (file.size > 15e6) throw new Error('That file is over 15 MB. Please choose a smaller one.')
  const name = file.name.toLowerCase(), data = await file.arrayBuffer()
  const kind = new TextDecoder().decode(data.slice(0, 5))
  let lines: Line[]
  try {
    if (kind.startsWith('%PDF')) lines = await fromPdf(data)
    else if (name.endsWith('.docx') && kind.startsWith('PK')) lines = await fromWord(data)
    else throw new Error(name.endsWith('.doc') ? 'Old .doc files cannot be read. Open it in Word, save it as .docx, and try again.' : 'Please choose a PDF or a Word (.docx) file.')
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new Error('That PDF has a password. Save a copy without one and try again.')
    if (/^(?:Old|Please)/.test((e as Error).message)) throw e
    throw new Error('We could not open that file. It may be damaged.')
  }
  if (lines.map((l) => l.text).join('').replace(/\s/g, '').length < 40) throw new Error('We found no text in that file. It may be a photo or a scan, which we cannot read.')
  return parseResume(lines)
}

export interface Bit { str: string; x: number; y: number; w: number; size: number }
/** Joins loose pieces of text into lines, in the order the file lists them, so side columns stay apart. */
export function joinBits(bits: Bit[]): Line[] {
  const out: (Line & { y: number; end: number })[] = []
  for (const b of bits) {
    if (!b.str) continue
    const l = out.at(-1)
    if (l && Math.abs(l.y - b.y) < b.size * 0.4 && b.x >= l.end - b.size) {
      const gap = b.x - l.end
      l.text += (gap > b.size * 1.2 ? '   ' : gap > b.size * 0.15 && !/\s$/.test(l.text) && !/^\s/.test(b.str) ? ' ' : '') + b.str
      l.end = b.x + b.w
    } else if (b.str.trim()) out.push({ text: b.str, x: b.x, y: b.y, end: b.x + b.w })
  }
  return out.map(({ text, x }) => ({ text, x }))
}

async function fromPdf(data: ArrayBuffer) {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data })
  const doc = await task.promise
  const lines: Line[] = []
  for (let n = 1; n <= Math.min(doc.numPages, 12); n++) {
    const { items } = await (await doc.getPage(n)).getTextContent()
    lines.push(...joinBits(items.flatMap((i) => ('str' in i ? [{ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width, size: Math.hypot(i.transform[0], i.transform[1]) || 10 }] : []))))
  }
  await task.destroy()
  return lines
}

async function fromWord(data: ArrayBuffer) {
  const { default: mammoth } = await import('mammoth')
  const { value } = await mammoth.convertToHtml({ arrayBuffer: data }, { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) })
  const page = new DOMParser().parseFromString(value, 'text/html')
  return [...page.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li')].filter((e) => !e.querySelector('p, li')).flatMap((e) => {
    e.querySelectorAll('br').forEach((b) => b.replaceWith('\n'))
    return (e.textContent ?? '').split('\n').map((t): Line => ({ text: `${e.closest('li') ? '• ' : ''}${t.replace(/\t+/g, '   ')}` }))
  })
}
