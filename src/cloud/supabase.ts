import { createClient } from '@supabase/supabase-js'
import type { Saved } from '../lib/db'
import type { Resume } from '../types'
import type { Remote } from './sync'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined
/** Links in account emails come back with their result after the #. Read before the client clears it. */
const back = new URLSearchParams(typeof location === 'undefined' ? '' : location.hash.slice(1))
export const fromEmail = { recovering: back.get('type') === 'recovery', failed: back.has('error') }
/** Null when the app is built without account settings; it then works for guests only. */
export const supabase = url && key ? createClient(url, key) : null

/** Whether Google sign-in is switched on in the project. The button stays hidden otherwise. */
export const googleOn = () => fetch(`${url}/auth/v1/settings`, { headers: { apikey: key! } }).then((r) => r.json()).then((s) => !!s?.external?.google).catch(() => false)

const PAGE = 1000
interface Row { id: string; doc: Resume; rev: number; created_at: string; updated_at: string }
const toRow = (b: Saved): Row => ({ id: b.id, doc: b.doc, rev: b.rev ?? 1, created_at: new Date(b.createdAt).toISOString(), updated_at: new Date(b.updatedAt).toISOString() })

export function remoteFor(userId: string): Remote {
  const rows = () => supabase!.from('resumes')
  return {
    async list() {
      const all: { id: string; rev: number }[] = []
      // Reads every page: a missing row is treated as deleted, so a cut-off list would lose resumes.
      for (;;) {
        const { data, error } = await rows().select('id, rev').eq('user_id', userId).order('id').range(all.length, all.length + PAGE - 1)
        if (error) throw error
        if (!data.length) return all
        all.push(...data)
      }
    },
    async get(id) {
      const { data, error } = await rows().select('id, doc, rev, created_at, updated_at').eq('user_id', userId).eq('id', id).maybeSingle()
      if (error) throw error
      const r = data as Row | null
      return r && { id: r.id, doc: r.doc, rev: r.rev, createdAt: Date.parse(r.created_at), updatedAt: Date.parse(r.updated_at) }
    },
    async insert(b) {
      const { error } = await rows().insert({ ...toRow(b), user_id: userId })
      if (error?.code === '23505') return false
      if (error) throw error
      return true
    },
    async update(b, base) {
      const { data, error } = await rows().update(toRow(b)).eq('user_id', userId).eq('id', b.id).eq('rev', base).select('id')
      if (error) throw error
      return data.length > 0
    },
    async remove(id) {
      const { error } = await rows().delete().eq('user_id', userId).eq('id', id)
      if (error) throw error
    },
  }
}

/** The account is shared with the vision board, so its photos have to go too. They go first, while we may still delete them. */
export async function eraseAccount(userId: string) {
  const photos = supabase!.storage.from('photos')
  for (;;) {
    const { data, error } = await photos.list(userId, { limit: 100 })
    if (error) throw error
    if (!data.length) break
    const gone = await photos.remove(data.map((p) => `${userId}/${p.name}`))
    if (gone.error) throw gone.error
    if (!gone.data.length) throw new Error('Photos could not be deleted.')
  }
  // Copies behind vision board share links, one folder for each link.
  const shared = supabase!.storage.from('shared')
  for (;;) {
    const { data, error } = await shared.list('', { limit: 100 })
    if (error && /bucket not found/i.test(error.message)) break
    if (error) throw error
    if (!data.length) break
    for (const folder of data) {
      const inside = await shared.list(folder.name, { limit: 100 })
      if (inside.error) throw inside.error
      const gone = await shared.remove(inside.data.map((f) => `${folder.name}/${f.name}`))
      if (gone.error) throw gone.error
      if (!gone.data.length) throw new Error('Shared photos could not be deleted.')
    }
  }
  const { error } = await supabase!.rpc('delete_my_account')
  if (error) throw error
}
