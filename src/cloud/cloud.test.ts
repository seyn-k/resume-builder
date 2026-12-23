/// <reference types="node" />
import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { handle, type Deps } from '../../supabase/functions/resume-ai/handler'
import { suggest } from '../../supabase/functions/resume-ai/model'
import { LocalStore, type Saved } from '../lib/db'
import { newResume } from '../lib/make'
import { syncOnce, type Remote } from './sync'

const ANA = '00000000-0000-0000-0000-00000000000a', BEN = '00000000-0000-0000-0000-00000000000b'
describe('database privacy rules', () => {
  let db: PGlite
  const as = (who: string | null, sql: string) => db.transaction(async (tx) => {
    await tx.exec(`set local role ${who ? 'authenticated' : 'anon'}; select set_config('test.uid', '${who ?? ''}', true);`)
    return (await tx.query(sql)).rows
  })
  const put = (owner: string, id: string) => `insert into public.resumes (user_id, id, doc) values ('${owner}', '${id}', '{"name":"x"}')`
  beforeAll(async () => {
    db = new PGlite()
    await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated;
      alter default privileges in schema public grant execute on functions to anon, authenticated;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      insert into auth.users values ('${ANA}'), ('${BEN}');`)
    const script = readFileSync('supabase/schema.sql', 'utf8')
    await db.exec(script)
    await db.exec(script)
    await as(ANA, put(ANA, 'one'))
  }, 60_000)
  it('shows people only their own resumes', async () => {
    expect(await as(ANA, 'select id from public.resumes')).toHaveLength(1)
    expect(await as(BEN, 'select id from public.resumes')).toHaveLength(0)
  })
  it('stops people changing, deleting or planting resumes in another account', async () => {
    expect(await as(BEN, `update public.resumes set doc = '{}' returning id`)).toHaveLength(0)
    expect(await as(BEN, 'delete from public.resumes returning id')).toHaveLength(0)
    await expect(as(BEN, put(ANA, 'planted'))).rejects.toThrow(/row-level security/)
    await expect(as(ANA, `update public.resumes set user_id = '${BEN}'`)).rejects.toThrow(/row-level security/)
  })
  it('gives visitors who are not signed in nothing', async () => {
    for (const sql of ['select * from public.resumes', 'select public.take_ai_turn()', 'select public.delete_my_account()']) await expect(as(null, sql)).rejects.toThrow(/permission denied/)
  })
  it('limits AI requests per person, and nobody can reset the count', async () => {
    for (let i = 0; i < 40; i++) expect(await as(ANA, 'select public.take_ai_turn() ok')).toEqual([{ ok: true }])
    expect(await as(ANA, 'select public.take_ai_turn() ok')).toEqual([{ ok: false }])
    expect(await as(BEN, 'select public.take_ai_turn() ok')).toEqual([{ ok: true }])
    await expect(as(ANA, 'delete from public.ai_use')).rejects.toThrow(/permission denied/)
  })
  it('deletes only the account of the person asking, with its resumes', async () => {
    await as(BEN, put(BEN, 'two'))
    await as(ANA, 'select public.delete_my_account()')
    expect((await db.query('select user_id from public.resumes')).rows).toEqual([{ user_id: BEN }])
  })
})

describe('syncing', () => {
  let rows: Map<string, Saved & { rev: number }>, n = 0
  const none = { id: () => null, replace: () => true }
  const remote: Remote = {
    list: async () => [...rows.values()].map(({ id, rev }) => ({ id, rev })), get: async (id) => structuredClone(rows.get(id) ?? null),
    insert: async (b) => !rows.has(b.id) && !!rows.set(b.id, structuredClone({ ...b, rev: b.rev! })), update: async (b, base) => rows.get(b.id)?.rev === base && !!rows.set(b.id, structuredClone({ ...b, rev: b.rev! })), remove: async (id) => void rows.delete(id),
  }
  const device = () => new LocalStore(`t${++n}`)
  beforeEach(() => { rows = new Map() })
  it('brings a resume to a second device', async () => {
    const a = device(), b = device(), r = newResume('school', 'Mine')
    await a.save(r); await syncOnce(a, remote, none); await syncOnce(b, remote, none)
    expect((await b.get(r.id))!.doc).toEqual(r)
    expect(await a.unsynced()).toBe(0)
  })
  it('keeps both versions when two devices edit the same resume', async () => {
    const a = device(), b = device(), r = newResume('school', 'Mine')
    await a.save(r); await syncOnce(a, remote, none); await syncOnce(b, remote, none)
    await a.save({ ...r, name: 'From A', updatedAt: r.updatedAt + 1 }); await b.save({ ...r, name: 'From B', updatedAt: r.updatedAt + 2 })
    await syncOnce(a, remote, none); await syncOnce(b, remote, none); await syncOnce(a, remote, none)
    const names = async (s: LocalStore) => (await s.list()).map((x) => x.doc.name).sort()
    expect(await names(a)).toEqual(['From A (other device)', 'From B'])
    expect(await names(b)).toEqual(await names(a))
    for (const x of await a.list()) expect(x.doc.id).toBe(x.id)
  })
  it('passes on deletions, and undoing one brings it back', async () => {
    const a = device(), b = device(), r = newResume('school')
    await a.save(r); await syncOnce(a, remote, none); await syncOnce(b, remote, none)
    await a.remove(r.id); await syncOnce(a, remote, none); await syncOnce(b, remote, none)
    expect(await b.list()).toEqual([])
    await a.restore(r); await syncOnce(a, remote, none); await syncOnce(b, remote, none)
    expect(await b.list()).toHaveLength(1)
  })
})

describe('AI helper on the server', () => {
  const deps = (o: Partial<Deps> = {}): Deps => ({ origins: ['https://site'], user: async (t) => (t === 'good' ? 'u' : null), allowed: async () => true, ask: async () => ['Built a site'], ...o })
  const call = (body: unknown, o?: Partial<Deps>, token = 'good') => handle(new Request('https://x', { method: 'POST', headers: { authorization: `Bearer ${token}`, origin: 'https://evil' }, body: typeof body === 'string' ? body : JSON.stringify(body) }), deps(o))
  it('answers signed-in people', async () => { const r = await call({ mode: 'improve', text: 'i made a site' }); expect(r.status).toBe(200); expect(await r.json()).toEqual({ suggestions: ['Built a site'] }) })
  it('refuses everyone else before spending anything', async () => {
    const ask = vi.fn(async () => ['x'])
    expect((await call({ mode: 'improve', text: 'a' }, { ask }, 'bad')).status).toBe(401)
    for (const bad of ['{', { mode: 'toString', text: 'a' }, { mode: 'improve', text: '' }, { mode: 'improve', text: 'a'.repeat(3001) }]) expect((await call(bad, { ask })).status).toBe(400)
    expect((await call({ mode: 'improve', text: 'a' }, { ask, allowed: async () => false })).status).toBe(429)
    expect(ask).not.toHaveBeenCalled()
  })
  it('only names our own site as allowed', async () => expect((await call({ mode: 'improve', text: 'a' })).headers.get('Access-Control-Allow-Origin')).toBe('https://site'))
  it('hides the reason when the model fails', async () => { vi.spyOn(console, 'error').mockImplementation(() => {}); const r = await call({ mode: 'improve', text: 'a' }, { ask: async () => { throw new Error('key sk-secret') } }); expect(r.status).toBe(502); expect(await r.text()).not.toContain('secret') })
  it('uses an answer only when the model finished properly', async () => {
    const model = (stop_reason: string, text = '{"suggestions":["A",""]}') => ({ beta: { messages: { create: async () => ({ stop_reason, content: [{ type: 'text', text }] }) } } }) as never
    expect(await suggest(model('end_turn'), { system: '', prompt: '' })).toEqual(['A'])
    for (const s of ['refusal', 'max_tokens', 'schema_enforcement_failed']) expect(await suggest(model(s, '{'), { system: '', prompt: '' })).toBeNull()
  })
})
