import type { Design, Item, Resume, SkillGroup } from '../types'
import { matchJob } from './check'
import { copyResume } from './make'

/** A copy for one job: the best-fitting projects and skills move to the front. Nothing is added or reworded. */
export function tailor(r: Resume, title: string, text: string): Resume {
  const m = matchJob(r, text), c = copyResume(r, `${r.name} for ${title || 'a job'}`.slice(0, 80), { job: { title, text } })
  const fit = new Map(m.relevant.filter((x) => x.key === 'projects').map((x) => [x.title, x.because.length]))
  const score = (i: Item) => fit.get([i.title, i.tech].filter(Boolean).join(', ')) ?? 0
  c.data.lists.projects?.sort((a, b) => score(b) - score(a))
  const wanted = new Set(m.have.map((s) => s.name.toLowerCase()))
  for (const g of Object.keys(c.data.skills) as SkillGroup[]) c.data.skills[g].sort((a, b) => +wanted.has(b.toLowerCase()) - +wanted.has(a.toLowerCase()))
  return c
}
/** Less empty space, same letter size. Used to try for one page. */
export const tighter = (d: Design): Design => ({ ...d, margin: Math.min(d.margin, 12), gap: Math.min(d.gap, 9), line: Math.min(d.line, 1.25) })
