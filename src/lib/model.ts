import { LISTS, SECTIONS, SKILL_GROUPS, isList } from '../data/sections'
import type { Item, ListKey, Resume, SectionKey, SkillGroup } from '../types'

/** What actually gets printed. The page, the PDF, the Word file and the checker all read this, so they always agree. */
export interface Link { text: string; href: string }
export interface Entry { id: string; title: string; org: string; place: string; dates: string; notes: string[]; bullets: string[]; links: Link[]
  /** Parts that come straight from one box in the form, so they can be typed over on the page. */
  titleParts?: { parts: { text: string; field: string }[]; by: string }; boxes: { org?: string; place?: string }
}
export type Block = { key: SectionKey; title: string; newPage: boolean } & (
  | { type: 'text'; paragraphs: string[] }
  | { type: 'skills'; groups: { label: string; items: string[] }[] }
  | { type: 'tags'; items: string[] }
  | { type: 'entries'; entries: Entry[] })
export interface Contact { kind: 'email' | 'phone' | 'place' | 'linkedin' | 'github' | 'portfolio' | 'website'; text: string; href?: string }
export interface Printed { name: string; headline: string; photo: string; contacts: Contact[]; blocks: Block[] }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** Dates are stored as 2024 or 2024-06. */
export const showDate = (d = '') => { const [y, m] = d.split('-'); return y ? (m ? `${MONTHS[+m - 1] ?? ''} ${y}`.trim() : y) : '' }
export const lines = (s = '') => s.split('\n').map((l) => l.replace(/^\s*(?:[-*•–·]\s+|[•·])/, '').trim()).filter(Boolean)
const join = (parts: (string | undefined)[], by: string) => parts.map((p) => p?.trim()).filter(Boolean).join(by)

/** Accepts only web addresses. Anything else is shown as plain text, never as a link. */
export function webLink(raw = ''): Link | null {
  const t = raw.trim()
  if (!t) return null
  const text = t.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '')
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : `https://${t}`)
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? { text, href: u.href } : null
  } catch { return null }
}

function range(key: ListKey, i: Item) {
  const end = i.current ? 'Present' : showDate(i.end)
  const both = join([showDate(i.start), end], ' – ')
  return key === 'certifications' && i.expires ? join([both, `valid until ${showDate(i.expires)}`], ', ') : both
}
export const isBlank = (i: Item) => Object.entries(i).every(([k, v]) => k === 'id' || k === 'level' || k === 'kind' || !v?.trim())

export function toEntry(key: ListKey, i: Item): Entry {
  const by = i.title && /\b(class|grade)\b|\d+(th|st|nd|rd)/i.test(i.title) ? ', ' : ' in '
  const title = key === 'education' ? join([i.title, i.field], by) : i.title ?? ''
  const parts = [{ text: i.title?.trim() ?? '', field: 'title' }, ...(key === 'education' ? [{ text: i.field?.trim() ?? '', field: 'field' }] : [])].filter((x) => x.text)
  const joined = key === 'references' || key === 'memberships', kind = key === 'experience' && i.kind !== 'Full-time' ? i.kind : ''
  return {
    id: i.id,
    titleParts: parts.length ? { parts, by } : undefined,
    boxes: { org: joined ? undefined : key === 'projects' ? 'tech' : 'org', place: kind ? undefined : 'place' },
    title: joined ? title : title || LISTS[key].one.replace(/^./, (c) => c.toUpperCase()),
    org: joined ? join([i.role, i.org], ', ') : key === 'projects' ? i.tech ?? '' : i.org ?? '',
    place: join([i.place, kind], ' · '),
    dates: range(key, i),
    notes: [i.grade && (/[a-z]{3}/i.test(i.grade) ? i.grade : `Grade: ${i.grade}`), i.coursework && `Relevant coursework: ${i.coursework}`, i.authors && `Authors: ${i.authors}`, i.credential && `Certificate number: ${i.credential}`, i.contact].filter((x): x is string => !!x?.trim()),
    bullets: lines(i.bullets),
    links: [webLink(i.url), webLink(i.repo)].filter((l): l is Link => !!l),
  }
}

export function toPrinted(r: Resume): Printed {
  const { basics: b, skills, lists, summary, hobbies } = r.data
  const shown = r.order.filter((k) => !r.hidden.includes(k))
  const contacts: Contact[] = []
  if (b.email.trim()) contacts.push({ kind: 'email', text: b.email.trim(), href: `mailto:${b.email.trim()}` })
  if (b.phone.trim()) contacts.push({ kind: 'phone', text: b.phone.trim(), href: `tel:${b.phone.replace(/[^\d+]/g, '')}` })
  const place = join([b.city, b.country], ', ')
  if (place) contacts.push({ kind: 'place', text: place })
  for (const kind of ['linkedin', 'github', 'portfolio', 'website'] as const) {
    const raw = b[kind].trim(), l = webLink(raw)
    if (raw) contacts.push({ kind, text: l?.text ?? raw, href: l?.href })
  }
  const blocks = shown.flatMap((key): Block[] => {
    const head = { key, title: SECTIONS[key].title, newPage: r.breaks.includes(key) }
    if (key === 'summary') { const paragraphs = lines(summary); return paragraphs.length ? [{ ...head, type: 'text', paragraphs }] : [] }
    if (key === 'hobbies') return hobbies.length ? [{ ...head, type: 'tags', items: hobbies }] : []
    if (key === 'languages') return skills.spoken.length ? [{ ...head, type: 'tags', items: skills.spoken }] : []
    if (key === 'skills') {
      const groups = (Object.keys(SKILL_GROUPS) as SkillGroup[]).filter((g) => skills[g].length && !(g === 'spoken' && shown.includes('languages'))).map((g) => ({ label: SKILL_GROUPS[g].label, items: skills[g] }))
      return groups.length ? [{ ...head, type: 'skills', groups }] : []
    }
    if (!isList(key)) return []
    const entries = (lists[key] ?? []).filter((i) => !isBlank(i)).map((i) => toEntry(key, i))
    return entries.length ? [{ ...head, type: 'entries', entries }] : []
  })
  return { name: b.name.trim(), headline: b.headline.trim(), photo: r.design.photo ? b.photo : '', contacts, blocks }
}

export function toText(p: Printed) {
  const out = [p.name, p.headline, p.contacts.map((c) => c.text).join(' | ')]
  for (const b of p.blocks) {
    out.push('', b.title.toUpperCase())
    if (b.type === 'text') out.push(...b.paragraphs)
    else if (b.type === 'tags') out.push(b.items.join(', '))
    else if (b.type === 'skills') out.push(...b.groups.map((g) => `${g.label}: ${g.items.join(', ')}`))
    else for (const e of b.entries) out.push(join([e.title, e.org, e.place, e.dates], ' | '), ...e.notes, ...e.bullets.map((x) => `- ${x}`), ...e.links.map((l) => l.text))
  }
  return out.filter((l, i) => l || i > 2).join('\n')
}
