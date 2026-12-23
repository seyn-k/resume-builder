import type { Session } from '@supabase/supabase-js'
import { create } from 'zustand'
import { guestStore, local, switchStore } from '../lib/db'
import { applyRescue, bump, closeResume, hooks, replaceOpen, saveNow, toast, useApp } from '../state/app'
import { eraseAccount, fromEmail, remoteFor, supabase } from './supabase'
import { syncOnce } from './sync'

export interface User { id: string; email: string }
export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'setup' | 'error'
export type AccountDialog = 'signin' | 'signup' | 'forgot' | 'newpass' | 'account' | null
export const useAccount = create<{ user: User | null; sync: SyncState; dialog: AccountDialog }>(() => ({ user: null, sync: 'idle', dialog: null }))
const set = useAccount.setState
const LAST = 'resume-builder:user'
const copiedKey = (id: string) => `resume-builder:copied:${id}`

let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<boolean> | null = null
let again = false, failures = 0, paused = false

export function requestSync(delay = 1200) {
  if (!useAccount.getState().user || paused) return
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), delay)
}
hooks.saved = () => requestSync()

/** Resolves to true once everything on this device has reached the account. */
export function syncNow(): Promise<boolean> {
  clearTimeout(timer)
  const user = useAccount.getState().user
  if (!user || paused) return Promise.resolve(false)
  if (running) { again = true; return running }
  const store = local(), here = () => local() === store
  running = (async () => {
    try {
      do {
        again = false
        set({ sync: 'syncing' })
        const pass = () => syncOnce(store, remoteFor(user.id), { id: () => (here() ? useApp.getState().open?.id ?? null : null), replace: (r) => here() && replaceOpen(r) })
        await (navigator.locks ? navigator.locks.request(`resume-builder-sync-${user.id}`, pass) : pass())
      } while (again && here())
      failures = 0
      if (here()) set({ sync: 'synced' })
      return true
    } catch (e) {
      console.warn('Sync did not finish', e)
      if (here()) {
        const code = (e as { code?: string }).code
        set({ sync: navigator.onLine === false || /fetch|network/i.test(String((e as Error)?.message)) ? 'offline' : code === 'PGRST205' || code === '42P01' ? 'setup' : 'error' })
        failures++
        timer = setTimeout(() => void syncNow(), Math.min(300_000, 10_000 * 2 ** Math.min(failures, 5)))
      }
      return false
    } finally { running = null; if (here()) bump() }
  })()
  return running
}

let changing: Promise<void> = Promise.resolve()
/** Saves and closes the open resume, then moves to that person's own storage. */
function become(user: User | null) {
  changing = changing.then(async () => {
    if ((useAccount.getState().user?.id ?? null) === (user?.id ?? null)) return
    await closeResume()
    clearTimeout(timer)
    switchStore(user?.id ?? null)
    if (user) localStorage.setItem(LAST, JSON.stringify(user)); else localStorage.removeItem(LAST)
    await applyRescue()
    set({ user, sync: user ? 'syncing' : 'idle' })
    bump()
    if (user) requestSync(0)
  }).catch((e) => console.error('Could not switch account', e))
  return changing
}
const userOf = (s: Session | null): User | null => (s ? { id: s.user.id, email: s.user.email ?? '' } : null)

let started: Promise<void> | undefined
/** Finds the signed-in person before anything is shown. Offline, it trusts the last known one. */
export const startAccount = () => (started ??= start())
async function start() {
  await applyRescue()
  if (!supabase) return
  const last = (() => { try { return JSON.parse(localStorage.getItem(LAST) ?? 'null') as User | null } catch { return null } })()
  const slow = new Promise<'slow'>((r) => setTimeout(() => r('slow'), 3000))
  const got = await Promise.race([supabase.auth.getSession(), slow]).catch(() => 'slow' as const)
  if (got === 'slow' || (got.error && !got.data.session)) { if (last) await become(last) } else await become(userOf(got.data.session))
  supabase.auth.onAuthStateChange((event, session) => {
    // Runs later on purpose: the client is locked while this callback is active.
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') set({ dialog: 'newpass' })
      if (event === 'SIGNED_OUT') void become(null)
      else if (session && event !== 'INITIAL_SESSION') void become(userOf(session))
    })
  })
  if (fromEmail.recovering && useAccount.getState().user) set({ dialog: 'newpass' })
  if (fromEmail.failed) toast('That email link has expired or was already used. Ask for a new one.', { bad: true })
  addEventListener('online', () => requestSync(0))
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && requestSync(300))
}

export async function signOut() {
  const store = local()
  await saveNow()
  const done = (await syncNow()) && !(await store.unsynced())
  const { error } = await supabase!.auth.signOut({ scope: 'local' })
  if (error && (await supabase!.auth.getSession()).data.session) throw error
  await become(null)
  set({ dialog: null })
  if (done) await store.wipe()
  toast(done ? 'Signed out' : 'Signed out. Some changes have not reached your account. They stay in this browser until you sign in here again.', { bad: !done })
}

/** Removes every resume here and in the account, but keeps the account itself. */
export async function deleteAllResumes() {
  await closeResume()
  const store = local(), user = useAccount.getState().user
  if (user) {
    const { error } = await supabase!.from('resumes').delete().eq('user_id', user.id)
    if (error && !['PGRST205', '42P01'].includes(error.code)) throw error
  }
  await store.wipe()
  bump()
}
export async function deleteAccount() {
  const user = useAccount.getState().user
  if (!user) return
  const store = local()
  paused = true
  try {
    clearTimeout(timer)
    await running
    await eraseAccount(user.id)
    await supabase!.auth.signOut({ scope: 'local' })
    await become(null)
    await store.wipe()
    localStorage.removeItem(copiedKey(user.id))
    set({ dialog: null })
    toast('Your account and everything in it is deleted')
  } finally { paused = false }
}

const copied = (id: string): string[] => { try { return JSON.parse(localStorage.getItem(copiedKey(id)) ?? '[]') } catch { return [] } }
export async function guestResumes() {
  const user = useAccount.getState().user
  if (!user) return []
  const done = new Set(copied(user.id))
  return (await guestStore.list()).filter((b) => !done.has(b.id))
}
/** Copies resumes made before signing in. The originals stay where they were. */
export async function copyGuestResumes() {
  const user = useAccount.getState().user, store = local()
  if (!user || store.owner !== user.id) return 0
  const all = await guestResumes()
  for (const b of all) {
    if (!(await store.get(b.id))) await store.save(b.doc)
    localStorage.setItem(copiedKey(user.id), JSON.stringify([...copied(user.id), b.id]))
  }
  bump()
  requestSync(0)
  return all.length
}
