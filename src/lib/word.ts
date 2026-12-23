import { AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, ImageRun, LevelFormat, Packer, Paragraph, TabStopType, TextRun, type ParagraphChild } from 'docx'
import { FONTS, TEMPLATES } from '../data/templates'
import type { Resume } from '../types'
import { toPrinted, type Link } from './model'

const MM = 56.7 // Word measures in twentieths of a point.

/** A Word file with real headings and bullets in one column, so it is easy to edit and easy for software to read. */
export function wordDocument(r: Resume) {
  const p = toPrinted(r), d = r.design, t = TEMPLATES[d.template]
  const accent = d.accent.slice(1), size = Math.round(d.size * 2), middle = t.header === 'center'
  const paper = d.paper === 'a4' ? { width: 11906, height: 16838 } : { width: 12240, height: 15840 }
  const margin = Math.round(d.margin * MM), right = paper.width - 2 * margin
  const say = (s: string) => (t.caps ? s.toUpperCase() : s)
  const linked = (l: Link) => new ExternalHyperlink({ link: l.href, children: [new TextRun({ text: l.text, color: accent })] })
  const align = middle ? AlignmentType.CENTER : AlignmentType.LEFT
  const body: Paragraph[] = []
  if (p.photo) body.push(new Paragraph({ alignment: align, children: [new ImageRun({ type: 'jpg', data: Uint8Array.from(atob(p.photo.split(',')[1]), (c) => c.charCodeAt(0)), transformation: { width: 92, height: 92 } })] }))
  if (p.name) body.push(new Paragraph({ heading: HeadingLevel.TITLE, alignment: align, spacing: { after: 40 }, children: [new TextRun({ text: say(p.name), bold: true, color: accent, size: Math.round(size * 2.2) })] }))
  if (p.headline) body.push(new Paragraph({ alignment: align, children: [new TextRun({ text: p.headline, size: size + 3 })] }))
  if (p.contacts.length) body.push(new Paragraph({
    alignment: align, spacing: { before: 60 },
    children: p.contacts.flatMap((c, i): ParagraphChild[] => [...(i ? [new TextRun(' | ')] : []), c.href ? linked({ text: c.text, href: c.href }) : new TextRun(c.text)]),
  }))
  for (const b of p.blocks) {
    body.push(new Paragraph({
      heading: HeadingLevel.HEADING_1, keepNext: true, pageBreakBefore: b.newPage, alignment: d.heading === 'centered' ? AlignmentType.CENTER : AlignmentType.LEFT, spacing: { before: d.gap * 15, after: 80 },
      border: d.heading === 'line' || d.heading === 'centered' ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent, space: 2 } } : undefined,
      children: [new TextRun({ text: say(b.title), bold: true, color: accent, size: size + 4 })],
    }))
    if (b.type === 'text') body.push(...b.paragraphs.map((x) => new Paragraph(x)))
    else if (b.type === 'tags') body.push(new Paragraph(b.items.join(', ')))
    else if (b.type === 'skills') body.push(...b.groups.map((g) => new Paragraph({ children: [new TextRun({ text: `${g.label}: `, bold: true }), new TextRun(g.items.join(', '))] })))
    else b.entries.forEach((e, n) => {
      const second = [e.org, e.place].filter(Boolean).join(' · '), more = e.bullets.length + e.notes.length + e.links.length > 0
      body.push(new Paragraph({
        heading: HeadingLevel.HEADING_2, keepNext: more || !!second, spacing: { before: n ? d.gap * 9 : 0 }, tabStops: [{ type: TabStopType.RIGHT, position: right }],
        children: [new TextRun({ text: e.title || second, bold: true, size: size + 1 }), ...(e.dates ? [new TextRun({ text: `\t${e.dates}`, color: '555B67' })] : [])],
      }))
      if (e.title && second) body.push(new Paragraph({ keepNext: more, children: [new TextRun({ text: second, color: '444A55' })] }))
      body.push(...e.notes.map((x) => new Paragraph(x)), ...e.bullets.map((x) => new Paragraph({ text: x, numbering: { reference: 'dots', level: 0 } })), ...e.links.map((l) => new Paragraph({ children: [linked(l)] })))
    })
  }
  const font = FONTS[d.font].word, plain = { font, color: '22262E', size }
  return new Document({
    title: `${p.name || r.name} - Resume`, creator: p.name || 'Resume Builder',
    styles: { default: { document: { run: plain, paragraph: { spacing: { line: Math.round(d.line * 200) } } }, title: { run: plain }, heading1: { run: plain }, heading2: { run: plain } } },
    numbering: { config: [{ reference: 'dots', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 260, hanging: 200 } } } }] }] },
    sections: [{ properties: { page: { size: paper, margin: { top: margin, bottom: margin, left: margin, right: margin } } }, children: body }],
  })
}
export const makeWord = (r: Resume) => Packer.toBlob(wordDocument(r))
