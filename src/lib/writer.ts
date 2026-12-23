import { SKILLS, wordPattern } from '../data/skills'
import type { Persona } from '../types'

/**
 * Writing help that runs in the browser. It only reshapes the person's own words:
 * it changes wording, never adds a fact, a number or a skill.
 */
export type Mode = 'improve' | 'professional' | 'concise' | 'alternatives'
export type Tone = 'plain' | 'warm' | 'confident'
export interface Answers { is: string; strengths: string; interest: string; goal: string }

const cap = (s: string) => s.replace(/^[^\p{L}\p{N}]*\p{L}/u, (c) => c.toUpperCase())
export const listed = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`)
const swap = (s: string, pairs: [RegExp, string][]) => pairs.reduce((t, [a, b]) => t.replace(a, b), s)

const TYPOS: [RegExp, string][] = [
  [/\bteh\b/gi, 'the'], [/\brecieved?\b/gi, 'received'], [/\bmanagment\b/gi, 'management'], [/\bexperi[ae]nce\b/gi, 'experience'], [/\bresponsib(?:il|le)ty\b/gi, 'responsibility'], [/\balot\b/gi, 'a lot'],
  [/\bseperate/gi, 'separate'], [/\bacheiv/gi, 'achiev'], [/\bacheve/gi, 'achieve'], [/\bdevelope\b/gi, 'develop'], [/\bcollage student/gi, 'college student'], [/\bwebsit\b/gi, 'website'], [/\bcustmer/gi, 'customer'], [/\bsuccesful/gi, 'successful'], [/\bknowlege\b/gi, 'knowledge'],
  [/\bi\b(?!\.)/g, 'I'], [/\bi'm\b/gi, "I'm"], [/\bdidnt\b/gi, "didn't"], [/\bdont\b/gi, "don't"],
]
const FILLER: [RegExp, string][] = [
  [/\b(?:very|really|basically|actually|just|simply|quite|kind of|sort of)\s+/gi, ''], [/\bin order to\b/gi, 'to'], [/\ba lot of\b|\blots of\b/gi, 'many'], [/\bdue to the fact that\b/gi, 'because'],
  [/\bat that time\b,?\s*/gi, ''], [/\b(?:and )?(?:etc\.?|and so on)\s*$/gi, ''], [/\bwith the help of\b/gi, 'using'], [/\bby using\b/gi, 'using'], [/\bmake use of\b/gi, 'use'], [/\bwas able to\b/gi, 'could'],
]
const NAMES = SKILLS.filter((s) => !s.common && !['soft', 'industry'].includes(s.group))
const NAME_OF = new Map(NAMES.flatMap((s) => [s.name, ...s.aliases].map((n) => [n.toLowerCase(), s.name] as const)))
const NAME = wordPattern([...NAME_OF.keys()])
const RUN = new RegExp(`${NAME.source}(?:(?:\\s*,\\s*and\\s+|\\s*,\\s*|\\s+and\\s+|\\s*&\\s*|\\s+)${NAME.source})+`, 'gi')

/** Spelling, capitals and commas only. */
export function tidy(raw: string) {
  let s = raw.replace(/^\s*[-*•–]\s*/, '').replace(/\s+/g, ' ').trim()
  s = swap(s, TYPOS).replace(/\s+([,.;:!?])/g, '$1').replace(/,(?=[^\s\d])/g, ', ')
  s = s.replace(RUN, (run) => listed([...new Set([...run.matchAll(NAME)].map((m) => NAME_OF.get(m[0].toLowerCase()) ?? m[0]))]))
  s = s.replace(NAME, (m) => NAME_OF.get(m.toLowerCase()) ?? m)
  return cap(s)
}

/** What people write first, and stronger words that mean the same. Never a stronger claim. */
const VERBS: [RegExp, string[]][] = [
  [/^(?:was |am |is )?responsible for (?:the )?(?:managing|management of)\b/i, ['Managed', 'Oversaw']],
  [/^(?:was |am |is )?responsible for\b/i, ['Handled', 'Managed', 'Took charge of']],
  [/^(?:was |am )?in charge of\b/i, ['Led', 'Managed', 'Oversaw']],
  [/^(?:worked|working|work) on\b/i, ['Contributed to', 'Helped develop', 'Worked on']],
  [/^(?:worked|working|work) with\b/i, ['Worked with', 'Collaborated with', 'Partnered with']],
  [/^(?:worked|working) as (?:an? )?/i, ['Served as ', 'Worked as ']],
  [/^(?:made|did make|making|created|creating)\b/i, ['Created', 'Built', 'Developed', 'Produced']],
  [/^(?:built|building|developed|developing|coded)\b/i, ['Built', 'Developed', 'Created']],
  [/^(?:did|done|doing)\b/i, ['Completed', 'Carried out']],
  [/^(?:helped|helping)(?: to)?\b/i, ['Helped', 'Assisted', 'Supported']],
  [/^(?:managed|managing|handled|handling|looked after|took care of)\b/i, ['Managed', 'Handled', 'Coordinated']],
  [/^(?:led|leading|headed)\b/i, ['Led', 'Guided', 'Directed']],
  [/^(?:organi[sz]ed|organi[sz]ing|planned|planning|arranged)\b/i, ['Organised', 'Planned', 'Coordinated']],
  [/^(?:taught|teaching)\b/i, ['Taught', 'Tutored', 'Coached']],
  [/^(?:fixed|fixing|solved|solving)\b/i, ['Fixed', 'Resolved', 'Solved']],
  [/^(?:checked|checking|tested|testing)\b/i, ['Checked', 'Tested', 'Reviewed']],
  [/^(?:wrote|writing)\b/i, ['Wrote', 'Drafted', 'Prepared']],
  [/^(?:talked to|spoke to|spoke with|talked with)\b/i, ['Spoke with', 'Consulted']],
  [/^(?:used|using)\b/i, ['Used', 'Applied', 'Worked with']],
  [/^(?:learned|learnt|learning)\b/i, ['Learned', 'Studied']],
  [/^(?:collected|collecting|gathered)\b/i, ['Collected', 'Gathered', 'Compiled']],
  [/^(?:designed|designing)\b/i, ['Designed', 'Planned and designed']],
  [/^(?:sold|selling)\b/i, ['Sold']], [/^(?:won|got|received)\b/i, ['Won', 'Earned', 'Received']],
  [/^(?:improved|improving|made better)\b/i, ['Improved', 'Strengthened']], [/^(?:started|began|founded)\b/i, ['Started', 'Launched', 'Set up']],
  [/^(?:presented|presenting|showed)\b/i, ['Presented', 'Demonstrated']], [/^(?:trained|training)\b/i, ['Trained', 'Coached']],
]
export const STRONG = ['Built', 'Created', 'Designed', 'Led', 'Organised', 'Improved', 'Solved', 'Taught', 'Wrote', 'Planned', 'Tested', 'Presented', 'Managed', 'Launched', 'Researched', 'Trained']

const bare = (s: string) => s.replace(/^(?:I|we)(?:'m|'ve|\s+am|\s+have|\s+had|\s+also)?\s+(?=\S)/i, '').replace(/^(?:my (?:job|role|work|duty) (?:is|was) to)\s+/i, '').replace(/^(?:also|then|mainly|mostly)\s+/i, '')
const finish = (s: string) => cap(s.replace(/\s+/g, ' ').trim().replace(/[.;,\s]+$/, ''))
const article = (s: string) => s.replace(/^(\S+(?: \S+)?) (?=(?:shopping|quiz|chat|portfolio|personal|school|college|weather|small|simple|new|mobile|web|e-commerce|online)\b[^,.]*\b(?:website|app|application|page|game|system|tool|project)\b)/i, (m, head: string) => (/\b(?:an?|the|my|our|this|two|three|\d+)$/i.test(head) ? m : `${head} a `)).replace(/\ba (?=online|e-commerce|[aeio])/gi, 'an ')

/** Between one and four ways to put the same thing. Empty when there is nothing to improve. */
export function rewrite(raw: string, mode: Mode): string[] {
  const input = raw.trim()
  if (!input) return []
  const clean = finish(bare(tidy(input)))
  const short = finish(swap(clean, FILLER))
  const hit = VERBS.find(([re]) => re.test(short))
  const rest = hit ? short.replace(hit[0], '') : ''
  const verbs = hit ? hit[1].map((v) => finish(article(`${v}${rest}`))) : []
  const tight = finish(swap(short, [[/,? (?:which|that) (?:was|were|is|are)\b/gi, ''], [/\s*\([^)]*\)/g, ''], [/\bfor the purpose of\b/gi, 'for'], [/\bas well as\b/gi, 'and'], [/\ba number of\b/gi, 'several'], [/\bsuccessfully\s+/gi, ''], [/\bon a daily basis\b/gi, 'daily']]))
  const pick = mode === 'improve' ? [article(clean), article(short)] : mode === 'concise' ? [tight] : mode === 'professional' ? [verbs[0] ?? short, verbs[1]] : [...verbs, short, clean]
  return [...new Set(pick.filter(Boolean).map((s) => s!))].filter((s) => s !== input).slice(0, 4)
}

export type Weakness = 'short' | 'long' | 'person' | 'verb' | 'vague'
export const WEAK: Record<Weakness, string> = {
  short: 'Very short. Say what you did, and what you used.', long: 'Long. Try splitting it into two points.', person: 'Leave out "I", "me" and "my".',
  verb: 'Start with an action word, such as Built, Led or Organised.', vague: 'Say what you did yourself. "Responsible for" and "worked on" hide your part.',
}
const ACTION = /^(?:\p{L}+ed|\p{L}+es?|built|led|made|wrote|taught|won|ran|run|sold|spoke|kept|grew|cut|set|took|found|began|drew|held|gave|sent|met|dealt|mentor|plan|build|write|design|develop|teach|help|pass|work|train|speak|sell|check|test|record|support|report|act|own|run|organi[sz]e|manage|lead)\b/iu
export function weaknesses(bullet: string): Weakness[] {
  const b = bullet.trim(), words = b.split(/\s+/).length, out: Weakness[] = []
  if (!b) return out
  if (words < 4) out.push('short')
  if (words > 32) out.push('long')
  if (/\b(?:I|me|my|I'm|we|our)\b/.test(b) || /^i\s/.test(b)) out.push('person')
  if (/^(?:I\s+)?(?:was |am )?(?:responsible for|worked on|work on|in charge of|involved in)/i.test(b)) out.push('vague')
  else if (!ACTION.test(bare(b))) out.push('verb')
  return out
}

/* ---------- Introductions ---------- */
const strip = (s: string) => tidy(s).replace(/[.\s]+$/, '')
const lower = (s: string) => (/^(?:[A-Z][a-z]+\b|A\s)/.test(s) && !NAME_OF.has(s.split(' ')[0].toLowerCase()) && !/^(?:English|Tamil|Hindi|French|German|Class|Google)\b/.test(s) ? s[0].toLowerCase() + s.slice(1) : s)
export function who(raw: string, persona: Persona) {
  let s = strip(raw).replace(/^I(?:'m| am)\s+/i, '').replace(/^(?:currently|now)\s+/i, '').replace(/^(?:a|an|the)\s+/i, '')
  s = s.replace(/^working as (?:an? )?/i, '').replace(/^(?:studying|doing|learning)\s+(?:in\s+)?(.+)$/i, (_, x: string) => (/student/i.test(x) ? x : /^(?:class|\d)/i.test(x) ? `${x} student` : `${x} student`))
  if (!s) s = { school: 'School student', college: 'College student', graduate: 'Recent graduate', professional: 'Professional', experienced: 'Experienced professional', changer: 'Professional changing careers', freelancer: 'Freelancer', returner: 'Professional returning to work' }[persona]
  else if (/^(?:\d+(?:st|nd|rd|th)?|class \d+)(?: (?:standard|std|grade|class))?$/i.test(s)) s += ' student'
  return cap(s)
}
const wants = (raw: string) => {
  const s = strip(raw).replace(/^I(?:'m| am)?\s+/i, '').replace(/^(?:want|would like|hope|wish|am looking|looking|searching)\s*(?:to get|to find|for|to have)?\s*/i, '').trim()
  if (!s) return ''
  if (/^to\s/i.test(s)) return `Looking ${lower(s)}`
  const n = lower(s)
  const plain = /^(?:an?|the|my|any|work|jobs|internships|roles|opportunities|projects|clients)\b/i.test(n) || !/\b(?:job|internship|role|position|opportunity|scholarship|placement|apprenticeship|project|place|course|programme|program)\b/i.test(n)
  return `Looking for ${plain ? n : `${/^[aeiou]/i.test(n) ? 'an' : 'a'} ${n}`}`
}
const pieces = (s: string) => s.split(/,|;|\n|\band\b|&/i).map((x) => strip(x)).filter(Boolean)

/** Three drafts made only from the answers given. */
export function introductions(a: Answers, persona: Persona, long: boolean, tone: Tone): string[] {
  const me = who(a.is, persona)
  const good = listed(pieces(a.strengths).map((s, i) => (i ? lower(s) : lower(s))))
  const likes = listed(pieces(strip(a.interest).replace(/^I(?:'m| am)?\s+(?:like|love|enjoy|interested in)\s+/i, '').replace(/^interested in\s+/i, '')).map(lower))
  const goal = wants(a.goal)
  const an = /^[aeiou]/i.test(me) ? 'An' : 'A'
  const S = {
    plain: { with: `${me}${likes ? ` with an interest in ${likes}` : ''}`, good: good && `Good at ${good}`, alt: good && `Skills include ${good}`, like: likes && `Interested in ${likes}` },
    warm: { with: `${an} ${tone === 'warm' ? 'friendly ' : ''}${lower(me)}${likes ? ` who enjoys ${likes}` : ''}`.replace(/^An friendly/, 'A friendly'), good: good && `Happiest when using ${good}`, alt: good && `Brings ${good}`, like: likes && `Enjoys ${likes}` },
    confident: { with: `${me}${likes ? ` focused on ${likes}` : ''}`, good: good && `Strong in ${good}`, alt: good && `Offers ${good}`, like: likes && `Driven by ${likes}` },
  }[tone]
  const say = (parts: (string | false)[]) => parts.filter(Boolean).map((p) => `${cap(p as string)}.`).join(' ')
  const drafts = long
    ? [say([S.with, S.good, goal]), say([`${me}${good ? ` with skills in ${good}` : ''}`, S.like, goal]), say([goal && `${me} ${goal[0].toLowerCase()}${goal.slice(1)}`, S.alt, S.like])]
    : [say([`${me}${good ? ` skilled in ${good}` : ''}`, goal]), say([S.with, goal]), say([goal ? `${me} ${goal[0].toLowerCase()}${goal.slice(1)}` : me, S.good])]
  return [...new Set(drafts.filter(Boolean))]
}

/** Drops any suggestion containing a number the person never wrote. A last guard on outside AI. */
export function honest(source: string, suggestions: string[]) {
  const known = new Set(source.match(/\d+(?:[.,]\d+)*/g) ?? [])
  return suggestions.map((s) => s.trim()).filter((s) => s && (s.match(/\d+(?:[.,]\d+)*/g) ?? []).every((n) => known.has(n)))
}
