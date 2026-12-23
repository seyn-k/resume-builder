import { Packer } from 'docx'
import mammoth from 'mammoth'
import { describe, expect, it } from 'vitest'
import { EXAMPLES, exampleResume } from '../data/examples'
import { TEMPLATE_LIST } from '../data/templates'
import { toPrinted } from './model'
import { joinBits } from './readFile'
import { wordDocument } from './word'

describe('Word file', () => {
  it('holds every word of every example', async () => {
    for (const e of EXAMPLES) {
      const r = exampleResume(e.key)
      const { value } = await mammoth.extractRawText({ buffer: await Packer.toBuffer(wordDocument(r)) })
      const text = value.toLowerCase(), p = toPrinted(r)
      for (const want of [p.name, p.headline, ...p.contacts.map((c) => c.text), ...p.blocks.flatMap((b) => [b.title, ...(b.type === 'entries' ? b.entries.flatMap((x) => [x.title, x.org, x.dates, ...x.notes, ...x.bullets]) : b.type === 'skills' ? b.groups.flatMap((g) => g.items) : b.type === 'tags' ? b.items : b.paragraphs)])]) expect(text, `${e.key}: ${want}`).toContain(want.toLowerCase())
    }
  })
  it('can be made in all twelve templates', async () => { for (const t of TEMPLATE_LIST) expect((await Packer.toBuffer(wordDocument(exampleResume('cs', t.key)))).length).toBeGreaterThan(5000) })
})
describe('lines from a PDF', () => {
  it('joins words on a line, and marks wide gaps', () => expect(joinBits([{ str: 'Junior', x: 10, y: 100, w: 30, size: 10 }, { str: 'Dev', x: 43, y: 100, w: 15, size: 10 }, { str: '2024', x: 300, y: 100, w: 20, size: 10 }, { str: 'Acme', x: 10, y: 86, w: 20, size: 10 }]).map((l) => l.text)).toEqual(['Junior Dev   2024', 'Acme']))
  it('keeps side columns apart', () => expect(joinBits([{ str: 'Side', x: 10, y: 50, w: 20, size: 10 }, { str: 'Main', x: 200, y: 90, w: 20, size: 10 }]).map((l) => l.text)).toEqual(['Side', 'Main']))
})
