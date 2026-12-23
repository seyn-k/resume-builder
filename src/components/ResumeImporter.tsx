import { FileUp } from 'lucide-react'
import { useRef, useState } from 'react'
import { PERSONAS, SECTIONS, isList } from '../data/sections'
import { newResume } from '../lib/make'
import { toEntry } from '../lib/model'
import type { parseResume } from '../lib/parse'
import { addResume, toast } from '../state/app'
import type { Persona, SectionKey } from '../types'
import { TextInput, checkEmail, checkPhone } from './Fields'
import { Modal, go } from './ui'

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [over, setOver] = useState(false)
  const [got, setGot] = useState<ReturnType<typeof parseResume>>(), [skip, setSkip] = useState<SectionKey[]>([]), [persona, setPersona] = useState<Persona>('professional')
  const read = async (f?: File) => {
    if (!f) return
    setBusy(true); setErr('')
    try { const { readResume } = await import('../lib/readFile'); const r = await readResume(f); setGot(r); setPersona(r.data.lists.experience?.length ? 'professional' : 'graduate') } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  const basic = (k: 'name' | 'headline' | 'email' | 'phone' | 'city' | 'country') => (v: string) => setGot({ ...got!, data: { ...got!.data, basics: { ...got!.data.basics, [k]: v } } })
  const save = async () => {
    const d = structuredClone(got!.data)
    for (const k of skip) { if (isList(k)) delete d.lists[k]; else if (k === 'summary') d.summary = ''; else if (k === 'hobbies') d.hobbies = []; else if (k === 'languages') d.skills.spoken = []; else for (const g of Object.keys(d.skills) as (keyof typeof d.skills)[]) if (g !== 'spoken') d.skills[g] = [] }
    const r = newResume(persona, d.basics.name ? `${d.basics.name}'s resume` : 'Imported resume', d)
    const found = got!.order.filter((k) => !skip.includes(k))
    r.order = [...found, ...r.order.filter((k) => !found.includes(k))]
    await addResume(r)
    toast('Added. Read through it once, as some details may be in the wrong box.')
    go(`edit/${r.id}`)
    onClose()
  }
  const lines = (k: SectionKey) => { const d = got!.data; return isList(k) ? (d.lists[k] ?? []).map((i) => { const e = toEntry(k, i); return [e.title, e.org, e.dates].filter(Boolean).join(', ') + (e.bullets.length ? ` (${e.bullets.length} ${e.bullets.length === 1 ? 'point' : 'points'})` : '') }) : k === 'summary' ? [d.summary] : k === 'hobbies' ? [d.hobbies.join(', ')] : k === 'languages' ? [d.skills.spoken.join(', ')] : [Object.entries(d.skills).filter(([g]) => g !== 'spoken').flatMap(([, v]) => v).join(', ')] }
  if (!got) return (
    <Modal title="Bring in your old resume" onClose={onClose}>
      <button type="button" disabled={busy} onClick={() => input.current!.click()} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]) }} className={`grid w-full place-items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-12 ${over ? 'border-green bg-wash' : 'border-[#bcc6c1] bg-mist'}`}><FileUp size={30} className="text-green" /><b>{busy ? 'Reading your resume...' : 'Choose a file, or drop it here'}</b><span className="text-[15px] text-soft">PDF or Word (.docx), up to 15 MB</span></button>
      <input ref={input} type="file" aria-label="Resume file" tabIndex={-1} accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = '' }} />
      {err && <p role="alert" className="mt-3 font-medium text-bad">{err}</p>}<p className="mt-3 text-sm text-soft">The file is read in your browser. It is not uploaded.</p>
    </Modal>)
  const b = got.data.basics
  return (
    <Modal title="Is this right?" width={720} onClose={onClose} foot={<><button className="btn" onClick={() => setGot(undefined)}>Choose another file</button><button className="btn btn-main" onClick={() => void save().catch(() => setErr('Could not save. Please try again.'))}>Looks good, continue</button></>}>
      <p className="mb-5 text-soft">We guessed what each part means, and guesses can be wrong. Nothing is saved until you continue.</p>
      <div className="grid gap-4 sm:grid-cols-2"><TextInput label="Name" value={b.name} onChange={basic('name')} /><TextInput label="Short title" value={b.headline} onChange={basic('headline')} /><TextInput label="Email" value={b.email} onChange={basic('email')} check={checkEmail} /><TextInput label="Phone" value={b.phone} onChange={basic('phone')} check={checkPhone} /><TextInput label="City" value={b.city} onChange={basic('city')} /><TextInput label="Country" value={b.country} onChange={basic('country')} /></div>
      <label className="mt-5 block text-[15px] font-semibold">What best describes you?<select className="field mt-1.5" value={persona} onChange={(e) => setPersona(e.target.value as Persona)}>{Object.entries(PERSONAS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</select></label>
      <h3 className="mb-2 mt-6 font-bold">What we found</h3>
      {got.order.length ? <ul className="grid gap-2">{got.order.map((k) => <li key={k}><label className="flex gap-3 rounded-xl border border-line p-3"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-green" checked={!skip.includes(k)} onChange={() => setSkip(skip.includes(k) ? skip.filter((x) => x !== k) : [...skip, k])} /><span className="min-w-0"><b>{SECTIONS[k].title}</b>{lines(k).map((l, i) => <span key={i} className="block text-[14.5px] text-soft">{l}</span>)}</span></label></li>)}</ul> : <p className="text-soft">We could not recognise any section headings. You can continue and fill in the rest yourself.</p>}
      {err && <p role="alert" className="mt-3 text-bad">{err}</p>}
    </Modal>)
}
