// Deployed with: supabase functions deploy resume-ai
// Needs one secret: supabase secrets set ANTHROPIC_API_KEY=...
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { handle } from './handler.ts'
import { suggest } from './model.ts'

declare const Deno: { env: { get(k: string): string | undefined }; serve(h: (r: Request) => Promise<Response>): void }
const url = Deno.env.get('SUPABASE_URL')!, key = Deno.env.get('SUPABASE_ANON_KEY')!
const as = (token: string) => createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } })
const claude = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY'), timeout: 45_000, maxRetries: 1 })

Deno.serve((req) => handle(req, {
  origins: ['https://seyn-k.github.io', 'http://localhost:5200'],
  user: async (token) => (await as(token).auth.getUser(token)).data.user?.id ?? null,
  allowed: async (token) => (await as(token).rpc('take_ai_turn')).data === true,
  ask: (q) => suggest(claude, q),
}))
