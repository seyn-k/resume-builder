import { create } from 'zustand'
import { local, type Saved } from '../lib/db'
import { upToDate } from '../lib/make'
import type { Resume } from '../types'

export interface Toast { id: number; text: string; bad?: boolean; action?: { label: string; run: () => void } }
interface App {
  open: Resume | null
  past: Resume[]
  future: Resume[]
  save: 'saved' | 'saving' | 'failed'
  toasts: Toast[]
  /** Goes up whenever the stored list may have changed. */
  version: number
}
export const useApp = create<App>(() => ({ open: null, past: [], future: [], save: 'saved', toasts: [], version: 0 }))
const { setState: set, getState: get } = useApp
export const bump = () => set((s) => ({ version: s.version + 1 }))

let n = 0
export function toast(text: string, o: Partial<Toast> = {}) {
  const id = ++n
  set((s) => ({ toasts: [...s.toasts.slice(-2), { id, text, ...o }] }))
  setTimeout(() => closeToast(id), o.action || o.bad ? 9000 : 4000)
}
export const closeToast = (id: number) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))

/* ---------- Saving ---------- */
const RESCUE = 'resume-builder:rescue'
const tabs = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('resume-builder')
let timer: ReturnType<typeof setTimeout> | undefined
let unsaved = false
let busy: Promise<void> = Promise.resolve()
/** Set by the account code, so edits reach the account soon after they reach this device. */
export const hooks = { saved: () => {} }

const later = () => { unsaved = true; set({ save: 'saving' }); clearTimeout(timer); timer = setTimeout(() => void saveNow(), 500) }
export function saveNow(): Promise<void> {
  clearTimeout(timer)
  const store = local()
  return (busy = busy.then(async () => {
    const doc = get().open
    if (!unsaved || !doc) return
    unsaved = false
    try {
      await store.save(doc)
      localStorage.removeItem(RESCUE)
      if (!unsaved) set({ save: 'saved' })
      tabs?.postMessage({ id: doc.id, owner: store.owner })
      hooks.saved()
    } catch (e) {
      console.error(e)
      unsaved = true
      if (get().save !== 'failed') toast('Your changes could not be saved. This browser may be out of space or in private mode. Download your resume before you leave.', { bad: true })
      set({ save: 'failed' })
      timer = setTimeout(() => void saveNow(), 5000)
    }
  }))
}
if (typeof addEventListener !== 'undefined') {
  // A closing page may not finish a database write, so the last edit is also kept somewhere instant.
  addEventListener('pagehide', () => {
    if (unsaved && get().open) try { localStorage.setItem(RESCUE, JSON.stringify({ owner: local().owner, doc: get().open })) } catch { /* full: the normal save is still running */ }
    void saveNow()
  })
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && void saveNow())
}
if (tabs) tabs.onmessage = async ({ data }) => {
  if (data.owner !== local().owner) return
  const r = get().open?.id === data.id ? await local().get(data.id) : null
  if (r) replaceOpen(r)
  bump()
}
export async function applyRescue() {
  try {
    const r = JSON.parse(localStorage.getItem(RESCUE) ?? 'null') as { owner: string | null; doc: Resume } | null
    if (!r || r.owner !== local().owner) return
    const now = await local().get(r.doc.id)
    if (now && now.updatedAt < r.doc.updatedAt) await local().save(r.doc)
    localStorage.removeItem(RESCUE)
  } catch (e) { console.warn('Nothing to rescue', e) }
}

/* ---------- The resume being edited ---------- */
export async function openResume(id: string) {
  if (get().open?.id === id) return true
  await closeResume()
  const r = await local().get(id)
  if (!r) return false
  set({ open: r.doc, past: [], future: [], save: 'saved' })
  return true
}
export async function closeResume() { await saveNow(); set({ open: null, past: [], future: [] }) }
/** Shows a newer version from another tab or device, unless there are unsaved edits here. */
export function replaceOpen(r: Saved) {
  if (unsaved || get().open?.id !== r.id) return false
  set({ open: upToDate(r.doc), past: [], future: [] })
  return true
}

let last = { group: '', at: 0 }
/** Every change goes through here. Edits to one field in quick succession undo as one step. */
export function edit(change: (r: Resume) => void, group = '') {
  const now = get().open
  if (!now) return
  const next = structuredClone(now)
  change(next)
  next.updatedAt = Math.max(Date.now(), now.updatedAt + 1)
  const joins = !!group && group === last.group && Date.now() - last.at < 1200 && get().past.length > 0
  last = { group, at: Date.now() }
  set((s) => ({ open: next, past: joins ? s.past : [...s.past.slice(-99), now], future: [] }))
  later()
}
function step(from: 'past' | 'future') {
  const s = get(), to = s[from].at(-1)
  if (!to || !s.open) return
  last = { group: '', at: 0 }
  const rest = s[from].slice(0, -1), doc = { ...to, updatedAt: Math.max(Date.now(), s.open.updatedAt + 1) }
  set(from === 'past' ? { open: doc, past: rest, future: [...s.future, s.open] } : { open: doc, future: rest, past: [...s.past, s.open] })
  later()
}
export const undo = () => step('past')
export const redo = () => step('future')

/* ---------- The list ---------- */
export async function addResume(r: Resume) { await local().save(r); bump(); hooks.saved(); return r.id }
export async function changeStored(id: string, change: (r: Resume) => void) {
  const r = await local().get(id)
  if (!r) return
  change(r.doc)
  r.doc.updatedAt = Date.now()
  await local().save(r.doc)
  bump()
  hooks.saved()
}
export async function deleteResume(doc: Resume) {
  const store = local()
  if (get().open?.id === doc.id) await closeResume()
  await store.remove(doc.id)
  bump()
  hooks.saved()
  toast(`"${doc.name}" deleted`, { action: { label: 'Undo', run: () => void store.restore(doc).then(() => { bump(); hooks.saved() }) } })
}
