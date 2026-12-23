import { findSkills, wordPattern, type Skill } from '../data/skills'
import { SECTIONS, isList } from '../data/sections'
import { TEMPLATES } from '../data/templates'
import type { Resume, SectionKey } from '../types'
import { contrast } from './colour'
import { isBlank, toPrinted, toText } from './model'
import { WEAK, weaknesses } from './writer'

export type Level = 'good' | 'could' | 'fix'
export interface Finding { id: string; level: Level; title: string; advice?: string; go?: string }
export interface Report { score: number; findings: Finding[] }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** An estimate of formatting and content quality. It cannot know what any one employer's software does. */
export function checkResume(r: Resume, pages: number): Report {
  const p = toPrinted(r), b = r.data.basics, t = TEMPLATES[r.design.template]
  const findings: Finding[] = []
  let got = 0, of = 0
  const rule = (id: string, points: number, ok: boolean | number, good: string, title: string, advice: string, go?: string, level: Level = 'fix') => {
    const share = typeof ok === 'number' ? ok : ok ? 1 : 0
    of += points
    got += points * share
    findings.push(share >= 1 ? { id, level: 'good', title: good } : { id, level: share >= 0.6 ? 'could' : level, title, advice, go })
  }
  const block = (k: SectionKey) => p.blocks.find((x) => x.key === k)
  const beginner = ['school', 'college', 'graduate'].includes(r.persona)

  rule('name', 8, !!p.name, 'Your name is there', 'Your name is missing', 'Add your full name at the top.', 'basics')
  rule('email', 8, EMAIL.test(b.email.trim()), 'Email looks right', b.email ? 'Your email looks wrong' : 'No email address', 'Employers need a working email to reply to you.', 'basics')
  rule('phone', 5, b.phone.replace(/\D/g, '').length >= 7, 'Phone number is there', b.phone ? 'Your phone number looks too short' : 'No phone number', 'Add a number with its country code, such as +91.', 'basics')
  rule('place', 2, !!b.city.trim(), 'City is there', 'No city', 'Your city is enough. Never put your full address.', 'basics', 'could')

  const intro = r.data.summary.trim().split(/\s+/).filter(Boolean).length
  rule('summary', 9, !block('summary') ? 0 : intro < 12 ? 0.6 : intro > 90 ? 0.7 : 1, 'Your introduction is a good length', !block('summary') ? 'No introduction' : intro < 12 ? 'Your introduction is very short' : 'Your introduction is long', 'Two or three sentences work best.', 'summary')
  rule('education', 8, !!block('education'), 'Education is there', 'No education', 'Add where you study or studied.', 'education')
  const main: SectionKey[] = beginner ? ['projects', 'internships', 'experience', 'achievements', 'activities', 'volunteer', 'leadership', 'research'] : ['experience', 'projects', 'internships']
  const target = r.order.find((k) => main.includes(k)) ?? main[0]
  rule('proof', 12, main.some(block), beginner ? 'You show things you have done' : 'Your work is there', beginner ? 'Nothing yet that shows what you have done' : 'No work or projects', beginner ? 'Add a project, activity or achievement. School work counts.' : 'Add your jobs or client projects.', target)

  const skills = Object.values(r.data.skills).flat().length
  rule('skills', 8, !block('skills') ? 0 : skills < 5 ? 0.6 : skills > 25 ? 0.7 : 1, 'A good number of skills', !block('skills') ? 'No skills' : skills < 5 ? 'Only a few skills' : 'A very long skill list', skills > 25 ? 'Keep the ones that fit the job.' : 'Eight to fifteen is a good number. Add only real ones.', 'skills')

  const entries = p.blocks.flatMap((x) => (x.type === 'entries' ? x.entries.map((e) => ({ ...e, key: x.key })) : []))
  const points = entries.flatMap((e) => e.bullets.map((text) => ({ text, key: e.key })))
  // Tidy but nearly empty should not score well.
  const enough = beginner ? 4 : 6
  rule('detail', 30, points.length >= enough ? 1 : (points.length / enough) * 0.9, 'Enough detail about what you did', points.length ? 'Not much detail yet' : 'No points about what you did', `You have ${points.length} of about ${enough} points. Under each project, job or activity, say what you did and what you used.`, target)
  if (points.length) {
    const bad = points.map((x) => ({ ...x, w: weaknesses(x.text) })).filter((x) => x.w.length)
    const share = 1 - bad.length / points.length
    rule('points', 14, share, 'Your points start strong and read well', bad.length === 1 ? 'One point could be stronger' : `${bad.length} points could be stronger`, bad[0] ? `"${bad[0].text.slice(0, 70)}${bad[0].text.length > 70 ? '...' : ''}" ${WEAK[bad[0].w[0]]}` : '', bad[0]?.key)
    if (!beginner) rule('numbers', 4, points.some((x) => /\d/.test(x.text)), 'You use real numbers', 'No numbers yet', 'If you know a true number, such as how many people or how much time, add it. Never guess one.', points[0].key, 'could')
  }
  const thin = entries.filter((e) => ['experience', 'projects', 'internships'].includes(e.key) && !e.bullets.length)
  if (entries.some((e) => ['experience', 'projects', 'internships'].includes(e.key))) rule('thin', 6, !thin.length, 'Every job and project is explained', `"${thin[0]?.title}" has no description`, 'Add what you built or did, and which tools you used.', thin[0]?.key)
  const undated = entries.filter((e) => ['experience', 'education', 'internships'].includes(e.key) && !e.dates)
  if (entries.some((e) => ['experience', 'education', 'internships'].includes(e.key))) rule('dates', 6, !undated.length, 'Dates are filled in', `"${undated[0]?.title}" has no dates`, 'Add at least the year.', undated[0]?.key)
  const swapped = Object.entries(r.data.lists).flatMap(([k, l]) => (l ?? []).filter((i) => !isBlank(i) && !i.current && i.start && i.end && i.end < i.start.slice(0, i.end.length)).map((i) => ({ k, i })))
  if (swapped.length) rule('order', 4, false, '', `"${swapped[0].i.title}" ends before it starts`, 'Check the two dates.', swapped[0].k)
  const caps = [p.name, ...points.map((x) => x.text)].filter((x) => x.length > 12 && x === x.toUpperCase() && /[A-Z]/.test(x))
  const uneven = points.length > 2 && new Set(points.map((x) => /[.]$/.test(x.text))).size > 1
  rule('style', 4, !caps.length && !uneven, 'Writing style is even', caps.length ? 'Some text is all capitals' : 'Some points end with a full stop and some do not', caps.length ? 'Use normal letters. They are easier to read.' : 'Pick one way and use it everywhere.', points[0]?.key ?? 'basics', 'could')

  const most = beginner ? 1 : 2
  rule('length', 6, pages <= most ? 1 : pages === most + 1 ? 0.6 : 0.2, pages === 1 ? 'Fits on one page' : `${pages} pages, fine for your experience`, `${pages} pages is long`, `Aim for ${most === 1 ? 'one page' : 'two pages at most'}. Remove older or less useful points first.`, 'design')
  rule('layout', 6, r.design.layout === 'single' ? 1 : 0.5, 'One column, easy for software to read', 'Two columns', 'Some screening software mixes up side columns. For online forms, pick an ATS-friendly template.', 'design', 'could')
  rule('graphics', 3, !p.photo && !t.chips, 'No pictures or decorations to confuse software', p.photo ? 'Your photo is on the resume' : 'Skills are shown as labels', p.photo ? 'Many companies prefer no photo. Turn it off unless they ask for one.' : 'Plain text is safer for online forms.', 'design', 'could')
  rule('readable', 3, r.design.size >= 9.5 && contrast(r.design.accent) >= 4.5, 'Text is easy to read', r.design.size < 9.5 ? 'Text is very small' : 'Heading colour is too light', r.design.size < 9.5 ? 'Use at least 9.5 points.' : 'Pick a darker colour.', 'design', 'could')
  const odd = (toText(p).match(/[^\p{L}\p{M}\p{N}\p{P}\p{Z}\p{Sc}\p{Sm}\n]/gu) ?? []).filter((c) => !'|^`'.includes(c))
  if (odd.length) rule('symbols', 3, false, '', 'Emoji or unusual symbols', `Remove ${[...new Set(odd)].slice(0, 4).join(' ')}. Screening software may not read them.`, 'summary', 'could')

  const rank = { fix: 0, could: 1, good: 2 }
  return { score: Math.round((got / of) * 100), findings: findings.sort((a, c) => rank[a.level] - rank[c.level]) }
}

/* ---------- How complete ---------- */
export type State = 'done' | 'started' | 'empty'
export function sectionState(r: Resume, key: string): State {
  const d = r.data
  if (key === 'basics') { const need = [d.basics.name, d.basics.email, d.basics.phone, d.basics.city]; const n = need.filter((x) => x.trim()).length; return n === 4 ? 'done' : n ? 'started' : 'empty' }
  if (key === 'summary') return d.summary.trim() ? 'done' : 'empty'
  if (key === 'skills') { const n = Object.values(d.skills).flat().length; return n >= 4 ? 'done' : n ? 'started' : 'empty' }
  if (key === 'languages') return d.skills.spoken.length ? 'done' : 'empty'
  if (key === 'hobbies') return d.hobbies.length ? 'done' : 'empty'
  if (!isList(key as SectionKey)) return 'empty'
  const items = (d.lists[key as 'projects'] ?? []).filter((i) => !isBlank(i))
  if (!items.length) return 'empty'
  const needs = ['experience', 'projects', 'internships'].includes(key)
  return items.every((i) => i.title?.trim() && (!needs || i.bullets?.trim())) ? 'done' : 'started'
}
export function completeness(r: Resume) {
  const keys = ['basics', ...r.order.filter((k) => !r.hidden.includes(k))]
  const rows = keys.map((key) => ({ key, label: key === 'basics' ? 'Personal details' : SECTIONS[key as SectionKey].title, state: sectionState(r, key) }))
  return { rows, percent: Math.round((rows.reduce((t, x) => t + { done: 1, started: 0.5, empty: 0 }[x.state], 0) / rows.length) * 100) }
}

/* ---------- Matching a job ---------- */
export interface Match { percent: number; have: Skill[]; missing: Skill[]; words: { word: string; have: boolean }[]; relevant: { title: string; key: string; because: string[] }[]; tips: string[]; enough: boolean }
const STOP = new Set('about above across after against also although always among an and any are around as at be because been before being between both but by can candidate candidates company could day days do does during each either etc ensure every for from full get give good great has have having help her here high him his how ideal if in include including into is it its job join just knowledge learn like looking make many may more most must need new no not of on one only opportunity or other our out over own part people per plus preferred provide required requirements responsibilities responsible role same salary self should skills so some strong such than that the their them then there these they this those through time to under until up us use using very want was we well were what when where which who will with within work working would year years you your able ability experience experienced apply team teams environment excellent support business related across degree bachelor minimum relevant understanding description location benefits offer offers'.split(' '))
const stem = (w: string) => w.replace(/(?:ing|ed|es|s)$/, '')

export function matchJob(r: Resume, job: string): Match {
  const p = toPrinted(r), mine = toText(p)
  const asked = findSkills(job), own = new Set(findSkills(mine).map((s) => s.name))
  for (const s of Object.values(r.data.skills).flat()) for (const f of findSkills(s)) own.add(f.name)
  const have = asked.filter((s) => own.has(s.name)), missing = asked.filter((s) => !own.has(s.name))
  // Words the advert repeats, beyond the skills we already know.
  const known = wordPattern(asked.flatMap((s) => [s.name, ...s.aliases]))
  const counts = new Map<string, number>(), shown = new Map<string, string>()
  for (const w of job.toLowerCase().replace(known, ' ').match(/\p{L}{4,}/gu) ?? []) { if (STOP.has(w)) continue; const k = stem(w); counts.set(k, (counts.get(k) ?? 0) + 1); if (!shown.has(k)) shown.set(k, w) }
  const stems = new Set((mine.toLowerCase().match(/\p{L}{4,}/gu) ?? []).map(stem))
  const words = [...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k]) => ({ word: shown.get(k)!, have: stems.has(k) }))
  const relevant = p.blocks.flatMap((b) => (b.type !== 'entries' ? [] : b.entries.map((e) => {
    const text = [e.title, e.org, ...e.bullets].join(' '), found = findSkills(text).filter((s) => asked.includes(s)).map((s) => s.name)
    const w = words.filter((x) => new RegExp(`\\b${x.word.replace(/(?:ing|ed|es|s)$/, '')}`, 'i').test(text)).map((x) => x.word)
    return { title: [e.title, e.org].filter(Boolean).join(', '), key: b.key as string, because: [...found, ...w].slice(0, 5) }
  }))).filter((x) => x.because.length).sort((a, b) => b.because.length - a.because.length).slice(0, 5)
  const a = asked.length ? have.length / asked.length : null, w = words.length ? words.filter((x) => x.have).length / words.length : null
  const percent = Math.round(100 * (a === null ? w ?? 0 : w === null ? a : a * 0.75 + w * 0.25))
  const tips: string[] = []
  const inIntro = findSkills(r.data.summary).map((s) => s.name)
  const lead = have.filter((s) => !inIntro.includes(s.name)).slice(0, 3).map((s) => s.name)
  if (lead.length) tips.push(`Mention ${lead.join(', ')} in your introduction. You have ${lead.length > 1 ? 'these skills' : 'this skill'} and the job asks for ${lead.length > 1 ? 'them' : 'it'}.`)
  if (missing.length) tips.push(`Do you really know ${missing.slice(0, 3).map((s) => s.name).join(', ')}? If yes, add it. If no, leave it out.`)
  if (relevant[0]) tips.push(`Put "${relevant[0].title}" near the top. It fits this job best.`)
  const gap = words.filter((x) => !x.have).slice(0, 3).map((x) => x.word)
  if (gap.length) tips.push(`The advert keeps saying ${gap.map((g) => `"${g}"`).join(', ')}. Use the same words where they are true for you.`)
  return { percent, have, missing, words, relevant, tips, enough: job.trim().split(/\s+/).length >= 25 }
}
