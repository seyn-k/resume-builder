import type { Basics, Item, ListKey, Resume } from '../types'

/**
 * Where a piece of text on the page comes from, so it can be typed over in place:
 * basics.name, summary.0, item.projects.<id>.title, bullet.projects.<id>.0
 */
export type Spot = string
const MARK = /^\s*(?:[-*•–·]\s+|[•·])/
const clean = (l: string) => l.replace(MARK, '').trim()
/** The nth printed line, counted the way the page counts: blank lines are not printed. */
const nth = (text: string, n: number) => text.split('\n').map((l, i) => ({ l, i })).filter((x) => clean(x.l))[n]?.i ?? -1
const find = (r: Resume, list: string, id: string): Item | undefined => r.data.lists[list as ListKey]?.find((i) => i.id === id)

export function readSpot(r: Resume, spot: Spot): string {
  const [kind, a, id, field] = spot.split('.')
  if (kind === 'basics') return r.data.basics[a as keyof Basics] ?? ''
  if (kind === 'summary') return clean(r.data.summary.split('\n')[nth(r.data.summary, +a)] ?? '')
  const item = find(r, a, id)
  if (kind === 'item') return item?.[field] ?? ''
  const bullets = item?.bullets ?? ''
  return clean(bullets.split('\n')[nth(bullets, +field)] ?? '')
}

const replaceLine = (text: string, n: number, next: string) => {
  const at = nth(text, n), all = text.split('\n')
  if (at < 0) return text
  all.splice(at, 1, ...(next ? [next] : []))
  return all.join('\n')
}
/** Puts new text in place. Emptied lines are removed. */
export function writeSpot(r: Resume, spot: Spot, raw: string) {
  const text = raw.replace(/\s*\n\s*/g, ' ').trim(), [kind, a, id, field] = spot.split('.')
  if (kind === 'basics') { r.data.basics[a as keyof Basics] = text; return }
  if (kind === 'summary') { r.data.summary = replaceLine(r.data.summary, +a, text); return }
  const item = find(r, a, id)
  if (!item) return
  if (kind === 'item') item[field] = text
  else item.bullets = replaceLine(item.bullets ?? '', +field, text)
}
