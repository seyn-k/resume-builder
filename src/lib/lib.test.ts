import { describe, expect, it } from 'vitest'
import { EXAMPLES, exampleResume } from '../data/examples'
import { PERSONAS } from '../data/sections'
import { TEMPLATE_LIST } from '../data/templates'
import { contrast } from './colour'
import { copyResume, newItem, newResume } from './make'
import { showDate, toEntry, toPrinted, toText, webLink } from './model'
import { paginate } from './paginate'

describe('page splitting', () => {
  const p = (height: number, o = {}) => ({ height, lead: 10, ...o })
  it('fills a page, then starts another', () => expect(paginate([p(50), p(40), p(30)], () => 100)).toEqual([[0, 1], [2]]))
  it('drops the space above the first piece on a page', () => expect(paginate([p(100), p(100)], () => 100)).toEqual([[0], [1]]))
  it('never leaves a heading alone at the bottom', () => expect(paginate([p(60), p(20, { keep: true }), p(40)], () => 100)).toEqual([[0], [1, 2]]))
  it('starts a new page when asked, but never an empty one', () => expect(paginate([p(10, { newPage: true }), p(10, { newPage: true })], () => 100)).toEqual([[0], [1]]))
  it('splits a group taller than a page without losing anything', () => {
    const pages = paginate(Array.from({ length: 12 }, () => p(30, { keep: true })), () => 100)
    expect(pages.flat()).toEqual([...Array(12).keys()])
    expect(pages.every((x) => x.length && x.length <= 3)).toBe(true)
  })
  it('gives page one less room when there is a header', () => expect(paginate([p(50), p(50)], (n) => (n ? 100 : 60))).toEqual([[0], [1]]))
  it('copes with nothing to print', () => expect(paginate([], () => 100)).toEqual([[]]))
})

describe('what gets printed', () => {
  it('writes dates people can read', () => {
    expect(showDate('2024-06')).toBe('Jun 2024')
    expect(showDate('2024')).toBe('2024')
    expect(toEntry('experience', newItem({ title: 'A', start: '2024-06', current: 'yes', end: '2025' })).dates).toBe('Jun 2024 – Present')
  })
  it('only links to real web addresses', () => {
    expect(webLink('github.com/me')).toEqual({ text: 'github.com/me', href: 'https://github.com/me' })
    expect(webLink('javascript:alert(1)')).toBeNull()
    expect(webLink('not a link')).toBeNull()
  })
  it('leaves out empty and hidden sections', () => {
    const r = newResume('school')
    expect(toPrinted(r).blocks).toEqual([])
    r.data.summary = 'Hello'
    r.data.lists.projects = [newItem()]
    expect(toPrinted(r).blocks.map((b) => b.key)).toEqual(['summary'])
    r.hidden = ['summary']
    expect(toPrinted(r).blocks).toEqual([])
  })
  it('shows spoken languages once', () => {
    const r = newResume('school')
    r.data.skills.spoken = ['Tamil']
    r.data.skills.soft = ['Teamwork']
    expect(toText(toPrinted(r)).match(/Tamil/g)).toHaveLength(1)
  })
  it('joins degrees and classes naturally', () => {
    expect(toEntry('education', newItem({ title: 'B.Sc.', field: 'Physics' })).title).toBe('B.Sc. in Physics')
    expect(toEntry('education', newItem({ title: 'Class 12', field: 'Commerce' })).title).toBe('Class 12, Commerce')
  })
  it('never asks a school student for work experience', () => expect(PERSONAS.school.order).not.toContain('experience'))
})

describe('templates and examples', () => {
  it('has twelve templates with readable colours', () => {
    expect(TEMPLATE_LIST).toHaveLength(12)
    for (const t of TEMPLATE_LIST) expect(contrast(t.design.accent)).toBeGreaterThan(4.5)
  })
  it('keeps ATS templates to one plain column', () => {
    for (const t of TEMPLATE_LIST.filter((x) => x.group === 'ats')) expect([t.design.layout, t.chips, t.design.photo, t.simple]).toEqual(['single', false, false, true])
  })
  it('has a full example for each kind of person', () => {
    expect(EXAMPLES).toHaveLength(8)
    for (const e of EXAMPLES) expect(toPrinted(exampleResume(e.key)).blocks.length).toBeGreaterThan(3)
  })
  it('copies without sharing', () => {
    const a = exampleResume('cs'), b = copyResume(a, 'Copy')
    expect(b.id).not.toBe(a.id)
    expect(b.data.lists.projects![0].id).not.toBe(a.data.lists.projects![0].id)
    expect(toText(toPrinted(b))).toBe(toText(toPrinted(a)))
  })
})
