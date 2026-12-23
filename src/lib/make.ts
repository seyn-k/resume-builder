import { PERSONAS } from '../data/sections'
import { designFor } from '../data/templates'
import type { Item, Persona, Resume, ResumeData, TemplateKey } from '../types'

export const uid = () => crypto.randomUUID()
export const newItem = (fields: Record<string, string> = {}): Item => ({ ...fields, id: uid() }) as Item
export const emptyData = (): ResumeData => ({
  basics: { name: '', headline: '', email: '', phone: '', city: '', country: '', linkedin: '', github: '', portfolio: '', website: '', photo: '' },
  summary: '',
  skills: { technical: [], programming: [], frameworks: [], databases: [], tools: [], soft: [], spoken: [], industry: [], other: [] },
  hobbies: [],
  lists: {},
})
export function newResume(persona: Persona, name = 'My resume', data: ResumeData = emptyData(), template = PERSONAS[persona].template as TemplateKey): Resume {
  const now = Date.now()
  // The US and Canada print on Letter; everyone else uses A4. Many browsers elsewhere are set to US English, so the time zone must agree.
  const paper = typeof navigator !== 'undefined' && /-(US|CA)$/i.test(navigator.language) && /^(America|US|Canada|Pacific\/Honolulu)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone ?? '') ? 'letter' : 'a4'
  return { id: uid(), name, persona, createdAt: now, updatedAt: now, data, order: [...PERSONAS[persona].order], hidden: [], breaks: [], design: designFor(template, paper) }
}
/** Fills in anything added to the app since this resume was saved. */
export function upToDate(r: Resume): Resume {
  r.data.skills = { ...emptyData().skills, ...r.data.skills }
  return r
}
/** Fresh ids throughout, so a copy never shares anything with its original. */
export function copyResume(r: Resume, name: string, extra: Partial<Resume> = {}): Resume {
  const c = structuredClone(r), now = Date.now()
  for (const list of Object.values(c.data.lists)) for (const i of list ?? []) i.id = uid()
  return { ...c, id: uid(), name, createdAt: now, updatedAt: now, step: undefined, ...extra }
}
