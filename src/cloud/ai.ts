import { honest, introductions, rewrite, type Answers, type Mode, type Tone } from '../lib/writer'
import type { Persona } from '../types'
import { useAccount } from './account'
import { supabase } from './supabase'

/** Set VITE_AI=on in .env once the resume-ai function is deployed. */
export const aiBuilt = import.meta.env.VITE_AI === 'on' && !!supabase
export interface Help { list: string[]; from: 'ai' | 'built-in'; note?: string }
const NOTES: Record<string, string> = { limit: "You have used today's AI requests. These come from our built-in helper.", other: 'The AI helper is not answering. These come from our built-in helper.' }

async function askAi(body: object, source: string): Promise<string[]> {
  const { data, error } = await supabase!.functions.invoke('resume-ai', { body })
  if (error) throw new Error((error as { context?: Response }).context?.status === 429 ? 'limit' : 'other')
  // A second guard on the server's instructions: anything with a new number is dropped here.
  const list = honest(source, Array.isArray(data?.suggestions) ? data.suggestions.filter((s: unknown) => typeof s === 'string') : [])
  if (!list.length) throw new Error('other')
  return list
}
async function either(builtIn: string[], body: object, source: string): Promise<Help> {
  if (!aiBuilt || !useAccount.getState().user) return { list: builtIn, from: 'built-in' }
  try { return { list: await askAi(body, source), from: 'ai' } } catch (e) { return { list: builtIn, from: 'built-in', note: NOTES[(e as Error).message] ?? NOTES.other } }
}
export const helpWrite = (text: string, mode: Mode) => either(rewrite(text, mode), { mode, text }, text)
export const helpIntroduce = (a: Answers, persona: Persona, long: boolean, tone: Tone) => {
  const text = `Studying or working as: ${a.is}\nStrongest skills: ${a.strengths}\nInterests: ${a.interest}\nLooking for: ${a.goal}`
  return either(introductions(a, persona, long, tone), { mode: 'summary', text, tone, long }, text)
}
