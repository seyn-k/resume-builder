import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Resume } from '../types'
import { upToDate } from './make'

export interface Saved { id: string; doc: Resume; createdAt: number; updatedAt: number; rev?: number; dirty?: boolean }
interface Schema extends DBSchema {
  resumes: { key: string; value: Saved }
  /** Resumes deleted here that the account has not been told about yet. */
  deletions: { key: string; value: { id: string } }
}

/** One browser database for guests, and one for each account, so people sharing a computer never mix resumes. */
export class LocalStore {
  private conn?: Promise<IDBPDatabase<Schema>>
  readonly name: string
  constructor(readonly owner: string | null) { this.name = owner ? `resume-builder-${owner}` : 'resume-builder' }
  private db() {
    return (this.conn ??= openDB<Schema>(this.name, 1, {
      upgrade(d) { d.createObjectStore('resumes', { keyPath: 'id' }); d.createObjectStore('deletions', { keyPath: 'id' }) },
      blocking: (_, __, e) => { (e.target as IDBDatabase).close(); this.conn = undefined },
      terminated: () => { this.conn = undefined },
    }).catch((e) => { this.conn = undefined; throw e }))
  }
  /** Stores an edit made on this device, keeping what is known about the online copy. */
  async save(doc: Resume) {
    const tx = (await this.db()).transaction('resumes', 'readwrite')
    const old = await tx.store.get(doc.id)
    await tx.store.put({ id: doc.id, doc, createdAt: doc.createdAt, updatedAt: doc.updatedAt, rev: old?.rev, dirty: true })
    await tx.done
  }
  async get(id: string) { const s = await (await this.db()).get('resumes', id); return s && fresh(s) }
  async list() { return (await (await this.db()).getAll('resumes')).map(fresh).sort((a, b) => b.updatedAt - a.updatedAt) }
  async remove(id: string) {
    const tx = (await this.db()).transaction(['resumes', 'deletions'], 'readwrite')
    await tx.objectStore('resumes').delete(id)
    if (this.owner) await tx.objectStore('deletions').put({ id })
    await tx.done
  }
  /** Brings back a resume deleted a moment ago. */
  async restore(doc: Resume) {
    const tx = (await this.db()).transaction(['resumes', 'deletions'], 'readwrite')
    await tx.objectStore('deletions').delete(doc.id)
    await tx.objectStore('resumes').put({ id: doc.id, doc, createdAt: doc.createdAt, updatedAt: doc.updatedAt, dirty: true })
    await tx.done
  }
  /** Stores the online version, unless this device has edits or a deletion waiting. */
  async pull(r: Saved) {
    const tx = (await this.db()).transaction(['resumes', 'deletions'], 'readwrite')
    const all = tx.objectStore('resumes')
    if (!(await all.get(r.id))?.dirty && !(await tx.objectStore('deletions').get(r.id))) await all.put({ ...r, dirty: false })
    await tx.done
  }
  /** Notes a finished upload. Edits made during the upload keep it marked as waiting. */
  async pushed(sent: Saved, rev: number) {
    const tx = (await this.db()).transaction('resumes', 'readwrite')
    const now = await tx.store.get(sent.id)
    if (now) await tx.store.put({ ...now, rev, dirty: now.updatedAt !== sent.updatedAt })
    await tx.done
  }
  async dropIfClean(id: string) {
    const tx = (await this.db()).transaction('resumes', 'readwrite')
    if (!(await tx.store.get(id))?.dirty) await tx.store.delete(id)
    await tx.done
  }
  async deletions() { return (await (await this.db()).getAll('deletions')).map((d) => d.id) }
  async forgetDeletion(id: string) { await (await this.db()).delete('deletions', id) }
  async unsynced() { return (await this.list()).filter((b) => b.dirty).length + (await this.deletions()).length }
  async wipe() {
    const tx = (await this.db()).transaction(['resumes', 'deletions'], 'readwrite')
    await Promise.all([tx.objectStore('resumes').clear(), tx.objectStore('deletions').clear(), tx.done])
  }
}
const fresh = (s: Saved) => ({ ...s, doc: upToDate(s.doc) })
export const guestStore = new LocalStore(null)
let active = guestStore
export const local = () => active
export const switchStore = (owner: string | null) => { if (active.owner !== owner) active = owner ? new LocalStore(owner) : guestStore }
