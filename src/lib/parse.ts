import { canonical, findSkills } from '../data/skills'
import { LISTS } from '../data/sections'
import type { Item, ListKey, ResumeData, SectionKey, SkillGroup } from '../types'
import { emptyData, newItem } from './make'

/** Reads an old resume. Guesses are shown to the person for checking before anything is saved. */
export interface Line { text: string; x?: number }

const HEADS: [SectionKey | 'skip', RegExp][] = [
  ['summary', /^(?:professional |career |executive )?(?:summary|profile|objective)$|^about(?: me)?$|^career objective$/], ['experience', /^(?:(?:work|professional|employment|relevant|job) )?(?:experience|history)$|^employment$/], ['education', /^(?:education(?:al)?(?: (?:background|qualifications?|details))?|academics?(?: (?:background|details|qualifications?))?|qualifications?)$/],
  ['projects', /^(?:(?:personal|academic|key|selected|college) )?projects?$/], ['internships', /^internships?(?: experience)?$/], ['skills', /^(?:(?:technical|key|core|professional) )?(?:skills|competencies)(?: (?:and|&) .+)?$|^technologies$/],
  ['certifications', /^(?:certifications?|certificates|courses|licen[cs]es)(?: (?:and|&) .+)?$/], ['achievements', /^(?:key )?(?:achievements?|accomplishments)$/], ['awards', /^(?:awards?|honou?rs)(?: (?:and|&) .+)?$/], ['activities', /^(?:extra-?\s?curricular(?: activities)?|activities)$/],
  ['volunteer', /^volunteer(?:ing)?(?: (?:experience|work))?$/], ['leadership', /^leadership(?: experience)?$|^positions? of responsibility$/], ['publications', /^publications?$/], ['research', /^research(?: experience)?$/], ['workshops', /^workshops?(?: (?:and|&) .+)?$|^training$/],
  ['languages', /^languages?(?: known)?$/], ['hobbies', /^(?:hobbies|interests)(?: (?:and|&) (?:hobbies|interests))?$/], ['memberships', /^(?:professional )?memberships?$/], ['references', /^references?$/], ['skip', /^(?:contact(?: (?:details|information|me))?|personal (?:details|information)|declaration)$/],
]
const headOf = (t: string) => { const k = t.toLowerCase().replace(/[:\s]+$/, '').replace(/^\W+/, '').trim(); return k.length < 40 ? HEADS.find(([, re]) => re.test(k))?.[0] : undefined }

const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*'
const POINT = `(?:${MONTH}\\.?,?\\s+(?:19|20)\\d{2}|(?:0?[1-9]|1[0-2])/(?:19|20)\\d{2}|(?:19|20)\\d{2})`
const RANGE = new RegExp(`\\(?\\b(${POINT})\\s*(?:-|–|—|to|until)\\s*(${POINT}|present|current|now|till date|today|ongoing)\\b\\)?|\\(?\\b(${POINT})\\b\\)?`, 'i')
const BULLET = /^\s*(?:[•●▪■◦‣·*–-]|\u00b7|\uf0b7)\s*/
const NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
export function toDate(s = '') {
  const y = s.match(/(?:19|20)\d{2}/)?.[0]
  if (!y) return ''
  const m = NAMES.indexOf(s.toLowerCase().match(/[a-z]{3}/)?.[0] ?? '') + 1 || Number(s.match(/^(\d{1,2})\//)?.[1] ?? 0)
  return m ? `${y}-${String(m).padStart(2, '0')}` : y
}
const cut = (s: string) => s.replace(/^[\s|,·•–—-]+|[\s|,·•–—-]+$/g, '').trim()

function toItem(key: ListKey, head: string[], bullets: string[]): Item {
  const item: Record<string, string> = {}
  const rest = head.map((h) => {
    const url = h.match(/(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|io|dev|in|app|me)(?:\/\S*)?/i)?.[0]
    if (url && !item.url) { item.url = url; h = h.replace(url, '') }
    const m = !item.end && !item.start && h.match(RANGE)
    if (m) {
      if (m[1]) { item.start = toDate(m[1]); if (/^\D+$/.test(m[2])) item.current = 'yes'; else item.end = toDate(m[2]) } else item.end = toDate(m[3])
      h = h.replace(m[0], '  ')
    }
    const g = key === 'education' && h.match(/(?:(?:grade|marks|score|percentage)\s*:?\s*)?((?:c?gpa)\s*:?\s*[\d.]+(?:\s*\/\s*\d+)?|\d{2}(?:\.\d+)?\s*%)/i)
    if (g) { item.grade = g[1].trim(); h = h.replace(g[0], '') }
    const c = key === 'education' && h.match(/^relevant coursework:\s*(.+)/i)
    if (c) { item.coursework = c[1]; return '' }
    return cut(h)
  }).filter(Boolean)
  const parts = rest.flatMap((h, i) => (rest.length > 1 && i === 0 ? h.split(/\s{2,}|\s+\|\s+/) : h.split(/\s{2,}|\s+[|·–—]\s+|\s+-\s+/))).map(cut).filter(Boolean)
  if (parts.length === 1 && / at /.test(parts[0]) && key !== 'projects') parts.splice(0, 1, ...parts[0].split(/ at (?=[A-Z])/))
  item.title = parts[0] ?? ''
  if (key === 'education') { const m = item.title.match(/^(.{1,40}?)(?: in |, )(.+)$/); if (m) { item.title = m[1]; item.field = m[2] } }
  const second = key === 'projects' ? 'tech' : 'org', third = LISTS[key].fields.some((f) => f.key === 'place') ? 'place' : ''
  if (parts[1]) item[second] = parts[1]
  if (parts[2]) { if (third) item[third] = parts.slice(2).join(', '); else item[second] += `, ${parts.slice(2).join(', ')}` }
  if (bullets.length) item.bullets = bullets.join('\n')
  return newItem(item)
}

function entries(key: ListKey, lines: Line[]): Item[] {
  const out: Item[] = []
  let head: string[] = [], points: string[] = [], bulletX: number | undefined
  const push = () => { if (head.length || points.length) out.push(toItem(key, head, points)); head = []; points = [] }
  for (const { text, x } of lines) {
    if (BULLET.test(text) && text.replace(BULLET, '').length > 1) { points.push(text.replace(BULLET, '').trim()); bulletX = x; continue }
    const wrapped = points.length && (x !== undefined && bulletX !== undefined ? x > bulletX + 3 : /^[a-z(]/.test(text))
    if (wrapped) { points[points.length - 1] += ` ${text.trim()}`; continue }
    // Prose with no bullets still belongs to the entry above it.
    if (head.length && !points.length && head.length > 1 && text.length > 70) { points.push(text.trim()); bulletX = undefined; continue }
    const dated = RANGE.test(text) && /(?:19|20)\d{2}/.test(text)
    if (points.length || (head.length && dated && head.some((h) => /(?:19|20)\d{2}/.test(h))) || (key === 'certifications' && head.length && dated && head.length > 1)) push()
    head.push(text)
  }
  push()
  return out.filter((i) => i.title || i.bullets)
}

export function parseResume(lines: Line[]): { data: ResumeData; order: SectionKey[]; found: number } {
  const d = emptyData(), all = lines.map((l) => ({ ...l, text: l.text.replace(/\u00a0/g, ' ').trim() })).filter((l) => l.text)
  const whole = all.map((l) => l.text).join('\n')
  const b = d.basics
  b.email = whole.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0] ?? ''
  b.linkedin = whole.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/[^\s|,]+/i)?.[0] ?? ''
  b.github = whole.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s|,/]+(?![^\s|,])/i)?.[0] ?? ''
  const groups: { key: SectionKey | 'top' | 'skip'; lines: Line[] }[] = [{ key: 'top', lines: [] }]
  for (const l of all) { const h = headOf(l.text); if (h) groups.push({ key: h, lines: [] }); else groups.at(-1)!.lines.push(l) }

  const top = groups[0].lines.map((l) => l.text)
  const contact = (t: string) => /@|\d{5,}|\d{3}[\s-]\d{3}|linkedin|github|https?:|www\./i.test(t)
  b.phone = (top.join('\n') + '\n' + groups.filter((g) => g.key === 'skip').flatMap((g) => g.lines.map((l) => l.text)).join('\n')).match(/\+?\d[\d\s().-]{7,16}\d/)?.[0].trim() ?? ''
  const at = top.findIndex((t) => !contact(t) && !/resume|curriculum/i.test(t) && /^[\p{L}\p{M} .'-]{2,50}$/u.test(t) && t.split(/\s+/).length <= 5)
  if (at >= 0) {
    b.name = top[at] === top[at].toUpperCase() ? top[at].toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase()) : top[at]
    const next = top[at + 1]
    if (next && !contact(next) && next.length < 70) b.headline = next
  }
  const place = top.flatMap((t) => t.split(/\s*[|•·]\s*/)).find((t, i) => i > at && !contact(t) && t !== b.headline && /^[\p{L} .]+,\s*[\p{L} .]+$/u.test(t) && t.length < 45)
  if (place) [b.city, b.country] = place.split(/,\s*/).slice(-2)

  const order: SectionKey[] = []
  for (const g of groups.slice(1)) {
    if (g.key === 'skip' || g.key === 'top' || !g.lines.length) continue
    if (!order.includes(g.key)) order.push(g.key)
    const text = g.lines.map((l) => l.text)
    if (g.key === 'summary') d.summary = text.join(' ')
    else if (g.key === 'hobbies') d.hobbies = split(text)
    else if (g.key === 'languages') d.skills.spoken.push(...split(text))
    else if (g.key === 'skills') for (const line of text) {
      const [, label, rest] = line.replace(BULLET, '').match(/^([^:]{2,30}):\s*(.+)$/) ?? [null, '', line]
      const guess: SkillGroup = /soft|personal|interpersonal/i.test(label!) ? 'soft' : /^languages?$|spoken/i.test(label!) && !findSkills(rest!).length ? 'spoken' : /industry/i.test(label!) ? 'industry' : /tool|software/i.test(label!) ? 'tools' : 'technical'
      for (const s of split([rest!])) { const k = canonical(s); const to = guess === 'spoken' ? 'spoken' : k?.group ?? guess; if (!d.skills[to].includes(k?.name ?? s)) d.skills[to].push(k?.name ?? s) }
    }
    else (d.lists[g.key as ListKey] ??= []).push(...entries(g.key as ListKey, g.lines))
  }
  return { data: d, order, found: order.length + [b.name, b.email, b.phone].filter(Boolean).length }
}
const split = (t: string[]) => [...new Set(t.flatMap((l) => l.replace(BULLET, '').split(/\s*[,;|•·]\s*|\s{2,}/)).map((s) => s.replace(/\.$/, '').trim()).filter((s) => s && s.length < 50))]
