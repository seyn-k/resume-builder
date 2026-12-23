import type { LocalStore, Saved } from '../lib/db'
import { uid } from '../lib/make'

/** What syncing needs from the server. Tests use an in-memory version. */
export interface Remote {
  list: () => Promise<{ id: string; rev: number }[]>
  get: (id: string) => Promise<(Saved & { rev: number }) | null>
  /** False when the account already has a resume with this id. */
  insert: (b: Saved) => Promise<boolean>
  /** Replaces the row only if it is still at `base`. False when another device got there first. */
  update: (b: Saved, base: number) => Promise<boolean>
  remove: (id: string) => Promise<void>
}
/** The resume on screen, which must never change under someone's hands. */
export interface Open { id: () => string | null; replace: (r: Saved) => boolean }

/** Compares content only; the database does not keep the order of keys. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>
  const keys = Object.keys(x).filter((k) => x[k] !== undefined)
  return keys.length === Object.keys(y).filter((k) => y[k] !== undefined).length && keys.every((k) => same(x[k], y[k]))
}

async function push(local: LocalStore, remote: Remote, b: Saved) {
  let base = b.rev
  for (let attempt = 0; attempt < 4; attempt++) {
    if (base === undefined ? await remote.insert({ ...b, rev: 1 }) : await remote.update({ ...b, rev: base + 1 }, base)) return local.pushed(b, (base ?? 0) + 1)
    const theirs = await remote.get(b.id)
    if (!theirs) { base = undefined; continue }
    if (same(theirs.doc, b.doc)) return local.pushed(b, theirs.rev)
    // Two devices changed the same resume. Both versions are kept.
    await local.save({ ...theirs.doc, id: uid(), name: `${theirs.doc.name} (other device)` })
    base = theirs.rev
  }
  throw new Error('This resume keeps changing on another device.')
}

/** One full pass: deletions out, edits out, then changes in. Safe to repeat or interrupt at any point. */
export async function syncOnce(local: LocalStore, remote: Remote, open: Open) {
  for (const id of await local.deletions()) { await remote.remove(id); await local.forgetDeletion(id) }
  // A second round picks up copies made while settling conflicts.
  for (let round = 0; round < 2; round++) for (const b of await local.list()) if (b.dirty) await push(local, remote, b)
  const rows = await remote.list(), mine = new Map((await local.list()).map((b) => [b.id, b]))
  for (const { id, rev } of rows) {
    const have = mine.get(id)
    if (have && (have.dirty || have.rev === rev)) continue
    const got = await remote.get(id)
    if (!got) continue
    if (open.id() === id && ((await local.get(id))?.dirty || !open.replace(got))) continue
    await local.pull(got)
  }
  const there = new Set(rows.map((r) => r.id))
  for (const b of mine.values()) if (!b.dirty && b.rev !== undefined && !there.has(b.id) && open.id() !== b.id) await local.dropIfClean(b.id)
}
