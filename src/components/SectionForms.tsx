import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown, ArrowUp, ChevronDown, Copy, ImagePlus, Lightbulb, Plus, RefreshCw, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { helpIntroduce, type Help } from '../cloud/ai'
import { LISTS, SECTIONS, SKILL_GROUPS, isList } from '../data/sections'
import { SKILLS, canonical, suggestSkills } from '../data/skills'
import { newItem } from '../lib/make'
import { toEntry, toPrinted, toText } from '../lib/model'
import type { Answers, Tone } from '../lib/writer'
import { edit, toast } from '../state/app'
import type { Basics, Item, ListKey, Resume, SectionKey, SkillGroup } from '../types'
import { ConfigField, LongText, TextInput, WritingAssistant, checkEmail, checkLink, checkPhone } from './Fields'
import { Explain } from './ui'

export type BasicsPart = 'name' | 'contact' | 'links' | 'all'
const setBasic = (k: keyof Basics) => (v: string) => edit((r) => { r.data.basics[k] = v }, `basics-${k}`)

export function PersonalInfoForm({ resume, part = 'all' }: { resume: Resume; part?: BasicsPart }) {
  const b = resume.data.basics, on = (p: BasicsPart) => part === 'all' || part === p
  const file = useRef<HTMLInputElement>(null)
  const photo = async (f?: File) => {
    if (!f) return
    try {
      const img = await createImageBitmap(f), s = Math.min(img.width, img.height), c = document.createElement('canvas')
      c.width = c.height = Math.min(400, s)
      const g = c.getContext('2d')!
      g.fillStyle = '#fff'
      g.fillRect(0, 0, c.width, c.width)
      // Faces are usually in the upper part of a tall photo.
      g.drawImage(img, (img.width - s) / 2, (img.height - s) / 4, s, s, 0, 0, c.width, c.width)
      const url = c.toDataURL('image/jpeg', 0.88)
      edit((r) => { r.data.basics.photo = url; r.design.photo = true })
    } catch { toast('That photo could not be opened. Please use a JPG, PNG or WebP picture.', { bad: true }) }
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {on('name') && <><TextInput label="Full name" tag="Needed" value={b.name} onChange={setBasic('name')} example="Asha Raman" auto="name" />
        <TextInput label="Short title" tag="Recommended" value={b.headline} onChange={setBasic('headline')} example={['school'].includes(resume.persona) ? 'Class 10 Student' : 'Computer Science Student'} hint="Goes under your name." /></>}
      {on('contact') && <><TextInput label="Email" tag="Needed" type="email" value={b.email} onChange={setBasic('email')} example="asha@example.com" check={checkEmail} auto="email" />
        <TextInput label="Phone number" tag="Needed" type="tel" value={b.phone} onChange={setBasic('phone')} example="+91 98765 43210" check={checkPhone} auto="tel" />
        <TextInput label="City" tag="Recommended" value={b.city} onChange={setBasic('city')} example="Chennai" hint="Your city is enough. Leave out your street." />
        <TextInput label="Country" tag="Optional" value={b.country} onChange={setBasic('country')} example="India" /></>}
      {on('links') && <><TextInput label="LinkedIn" tag={resume.persona === 'school' ? 'Optional' : 'Recommended'} type="url" value={b.linkedin} onChange={setBasic('linkedin')} example="linkedin.com/in/yourname" check={checkLink} />
        <TextInput label="GitHub" tag="Optional" type="url" value={b.github} onChange={setBasic('github')} example="github.com/yourname" check={checkLink} hint="For people who write code." />
        <TextInput label="Portfolio" tag="Optional" type="url" value={b.portfolio} onChange={setBasic('portfolio')} example="yourname.com/work" check={checkLink} />
        <TextInput label="Website" tag="Optional" type="url" value={b.website} onChange={setBasic('website')} example="yourname.com" check={checkLink} />
        <div className="flex items-center gap-4 sm:col-span-2">
          {b.photo ? <img src={b.photo} alt="Your photo" className="h-16 w-16 rounded-full object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-full bg-mist text-soft"><ImagePlus size={22} /></span>}
          <div className="grow"><div className="text-[15px] font-semibold">Photo <span className="font-medium text-soft">(optional)</span></div><p className="text-[13.5px] text-soft">Many companies prefer no photo. Add one only if it is usual where you apply.</p>
            <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="btn btn-small" onClick={() => file.current!.click()}>{b.photo ? 'Replace photo' : 'Add photo'}</button>{b.photo && <button type="button" className="btn btn-small btn-quiet" onClick={() => edit((r) => { r.data.basics.photo = '' })}>Remove</button>}</div>
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Choose a photo" onChange={(e) => { void photo(e.target.files?.[0]); e.target.value = '' }} /></div>
        </div></>}
    </div>
  )
}

const TONES: { key: Tone; label: string }[] = [{ key: 'plain', label: 'Simple' }, { key: 'warm', label: 'Friendly' }, { key: 'confident', label: 'Confident' }]
function SummaryForm({ resume }: { resume: Resume }) {
  const { data } = resume, text = data.summary
  const edu = data.lists.education?.[0], job = data.lists.experience?.[0]
  const [open, setOpen] = useState(!text), [polish, setPolish] = useState(false)
  const [a, setA] = useState<Answers>(() => ({ is: data.basics.headline || job?.title || (edu?.title ? `${edu.title}${edu.field ? ` ${edu.field}` : ''} student` : ''), strengths: Object.entries(data.skills).filter(([k]) => k !== 'spoken').flatMap(([, v]) => v).slice(0, 3).join(', '), interest: '', goal: '' }))
  const [tone, setTone] = useState<Tone>('plain'), [long, setLong] = useState(true), [help, setHelp] = useState<Help>(), [busy, setBusy] = useState(false), [turn, setTurn] = useState(0)
  const latest = useRef(0)
  const make = async (t = tone, l = long) => { const mine = ++latest.current; setBusy(true); const h = await helpIntroduce(a, resume.persona, l, t); if (mine === latest.current) { setHelp(h); setBusy(false); setTurn((n) => n + 1) } }
  const q = (k: keyof Answers, label: string, example: string) => <TextInput label={label} value={a[k]} example={example} onChange={(v) => setA({ ...a, [k]: v })} wide />
  // "Regenerate" also changes which draft comes first, since the built-in helper has a fixed set.
  const list = help ? help.list.map((_, i) => help.list[(i + turn - 1) % help.list.length]) : []
  return (
    <div className="grid gap-4">
      <Explain {...SECTIONS.summary.help!} />
      <LongText label="Your introduction" value={text} onChange={(v) => edit((r) => { r.data.summary = v }, 'summary')} hint={text.trim() ? `${text.trim().split(/\s+/).length} words. 25 to 60 is a good length.` : 'Write it yourself, or let us draft it below.'} />
      {text.trim() && <div>{polish ? <WritingAssistant key={text} text={text} onClose={() => setPolish(false)} onUse={(t) => { edit((r) => { r.data.summary = t }); setPolish(false) }} /> : <button type="button" className="btn btn-small" onClick={() => setPolish(true)}><Sparkles size={15} />Improve my wording</button>}</div>}
      {!open ? <button type="button" className="btn justify-self-start" onClick={() => setOpen(true)}><Sparkles size={17} />Draft one for me</button> : (
        <div className="grid gap-4 rounded-2xl border border-line bg-mist p-4">
          <h4 className="font-bold">Answer four quick questions</h4>
          {q('is', 'What are you studying or working as?', 'Class 10 student, or sales assistant')}
          {q('strengths', 'What are you best at?', 'drawing, teamwork, Excel')}
          {q('interest', 'What are you interested in?', 'robotics')}
          {q('goal', 'What are you looking for?', 'a summer internship')}
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Style">
            {TONES.map((t) => <button key={t.key} type="button" className="chip" aria-pressed={tone === t.key} onClick={() => { setTone(t.key); if (help) void make(t.key) }}>{t.label}</button>)}
            <span className="mx-1 h-6 w-px bg-line" />
            {[false, true].map((l) => <button key={String(l)} type="button" className="chip" aria-pressed={long === l} onClick={() => { setLong(l); if (help) void make(tone, l) }}>{l ? 'Longer' : 'Shorter'}</button>)}
          </div>
          <button type="button" className="btn btn-main justify-self-start" disabled={busy || !Object.values(a).some((x) => x.trim())} onClick={() => void make()}>{help ? <RefreshCw size={16} /> : <Sparkles size={16} />}{busy ? 'Writing...' : help ? 'Regenerate' : 'Write my introduction'}</button>
          {help && <div className="grid gap-2" aria-live="polite">{list.map((s) => <button type="button" key={s} className="rounded-xl border border-line bg-white p-3 text-left text-[15px] hover:border-green" onClick={() => { edit((r) => { r.data.summary = s }); toast('Added. You can still change any word.') }}>{s}<span className="mt-1 block text-sm font-semibold text-green">Use this</span></button>)}
            <p className="text-[13px] text-soft">{help.note ? `${help.note} ` : ''}{help.from === 'ai' ? 'Written by AI from your answers. ' : 'Made only from your answers. '}Check it is true before you use it.</p></div>}
        </div>)}
    </div>
  )
}

function ChipList({ items, onRemove, onPick, picked }: { items: string[]; onRemove: (s: string) => void; onPick?: (s: string) => void; picked?: string }) {
  return <ul className="flex flex-wrap gap-2"><AnimatePresence initial={false}>{items.map((s) => <motion.li key={s} layout="position" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.15 }} className={`chip !pr-1 ${picked === s ? '!border-green !bg-wash' : ''}`}>{onPick ? <button type="button" aria-label={`Move ${s} to another group`} onClick={() => onPick(s)}>{s}</button> : s}<button type="button" className="grid h-7 w-7 place-items-center rounded-full text-soft hover:bg-mist hover:text-bad" aria-label={`Remove ${s}`} onClick={() => onRemove(s)}><X size={14} /></button></motion.li>)}</AnimatePresence></ul>
}
const has = (list: string[], s: string) => list.some((x) => x.toLowerCase() === s.toLowerCase())

function SkillsManager({ resume }: { resume: Resume }) {
  const skills = resume.data.skills
  const [q, setQ] = useState(''), [to, setTo] = useState<SkillGroup | 'auto'>('auto'), [move, setMove] = useState<{ s: string; from: SkillGroup }>()
  const all = Object.values(skills).flat(), words = useMemo(() => toText(toPrinted({ ...resume, hidden: [] })), [resume])
  const ideas = suggestSkills(words, all).slice(0, 14)
  const hits = q.trim() ? SKILLS.filter((s) => !has(all, s.name) && [s.name, ...s.aliases].some((n) => n.toLowerCase().startsWith(q.trim().toLowerCase()))).slice(0, 7) : []
  const add = (raw: string, group?: SkillGroup) => {
    const names = raw.split(',').map((s) => s.trim()).filter(Boolean)
    edit((r) => { for (const n of names) { const k = canonical(n), name = k?.name ?? n; if (!has(Object.values(r.data.skills).flat(), name)) r.data.skills[group ?? (to === 'auto' ? k?.group ?? 'technical' : to)].push(name) } })
    setQ('')
  }
  return (
    <div className="grid gap-4">
      <Explain {...SECTIONS.skills.help!} />
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim()) add(q) }}>
        <div className="min-w-48 grow"><TextInput label="Search or type a skill" value={q} onChange={setQ} example="Excel" /></div>
        <select className="field !w-auto" aria-label="Skill group" value={to} onChange={(e) => setTo(e.target.value as SkillGroup)}><option value="auto">Choose group for me</option>{Object.entries(SKILL_GROUPS).map(([k, g]) => <option key={k} value={k}>{g.plain}</option>)}</select>
        <button className="btn btn-main" disabled={!q.trim()}><Plus size={17} />Add</button>
      </form>
      {hits.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Matching skills">{hits.map((s) => <button key={s.name} type="button" className="chip" onClick={() => add(s.name, to === 'auto' ? s.group : to)}><Plus size={14} />{s.name}</button>)}</div>}
      {(Object.keys(SKILL_GROUPS) as SkillGroup[]).filter((g) => skills[g].length && !(g === 'spoken' && resume.order.includes('languages'))).map((g) => (
        <div key={g}><h4 className="mb-2 text-sm font-semibold text-soft">{SKILL_GROUPS[g].plain}</h4>
          <ChipList items={skills[g]} picked={move?.s} onPick={(s) => setMove(move?.s === s ? undefined : { s, from: g })} onRemove={(s) => edit((r) => { r.data.skills[g] = r.data.skills[g].filter((x) => x !== s) })} />
          {move?.from === g && <label className="mt-2 flex flex-wrap items-center gap-2 text-[15px]">Move "{move.s}" to<select className="field !w-auto" autoFocus value={g} onChange={(e) => { const t = e.target.value as SkillGroup; edit((r) => { r.data.skills[g] = r.data.skills[g].filter((x) => x !== move.s); r.data.skills[t].push(move.s) }); setMove(undefined) }}>{Object.entries(SKILL_GROUPS).map(([k, x]) => <option key={k} value={k}>{x.plain}</option>)}</select></label>}
        </div>))}
      {ideas.length > 0 && <div className="rounded-2xl bg-mist p-4"><h4 className="font-bold">Do you have any of these?</h4><p className="mb-3 text-[14px] text-soft">Ideas from what you told us. Tap only the ones that are true.</p><div className="flex flex-wrap gap-2">{ideas.map((s) => <button key={s.name} type="button" className="chip" onClick={() => add(s.name, s.group)}><Plus size={14} />{s.name}</button>)}</div></div>}
    </div>
  )
}

function SimpleList({ items, onChange, label, example }: { items: string[]; onChange: (next: string[]) => void; label: string; example: string }) {
  const [q, setQ] = useState('')
  return <div className="grid gap-3"><form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); const add = q.split(',').map((s) => s.trim()).filter((s) => s && !has(items, s)); if (add.length) onChange([...items, ...add]); setQ('') }}><div className="grow"><TextInput label={label} value={q} onChange={setQ} example={example} /></div><button className="btn btn-main" disabled={!q.trim()}><Plus size={17} />Add</button></form><ChipList items={items} onRemove={(s) => onChange(items.filter((x) => x !== s))} /></div>
}

function ItemForm({ list, item }: { list: ListKey; item: Item }) {
  const fields = LISTS[list].fields, [more, setMore] = useState(false)
  const put = (k: string) => (v: string) => edit((r) => { const i = r.data.lists[list]!.find((x) => x.id === item.id); if (i) i[k] = v }, `${item.id}-${k}`)
  const extra = fields.filter((f) => f.extra), draw = (f: (typeof fields)[number]) => <ConfigField key={f.key} f={f} value={item[f.key] ?? ''} onChange={put(f.key)} off={f.key === 'end' && !!item.current} />
  return <div className="grid gap-4 sm:grid-cols-2">{fields.filter((f) => !f.extra).map(draw)}{extra.length > 0 && (more || extra.some((f) => item[f.key]) ? extra.map(draw) : <button type="button" className="justify-self-start text-[15px] font-semibold text-green sm:col-span-2" onClick={() => setMore(true)}>More details</button>)}</div>
}

export function ListForm({ resume, list, focus }: { resume: Resume; list: ListKey; focus?: string }) {
  const s = LISTS[list], items = resume.data.lists[list] ?? []
  const [open, setOpen] = useState<string | undefined>(focus ?? (items.length === 1 ? items[0].id : undefined))
  useEffect(() => { if (focus) setOpen(focus) }, [focus])
  const add = () => { const i = newItem(); edit((r) => { (r.data.lists[list] ??= []).push(i) }); setOpen(i.id) }
  const change = (fn: (l: Item[]) => void) => edit((r) => fn(r.data.lists[list]!))
  return (
    <div className="grid gap-3">
      {s.help && <Explain {...s.help} />}
      <AnimatePresence initial={false}>{items.map((i, n) => {
        const e = toEntry(list, i), on = open === i.id
        return (
          <motion.div key={i.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} className="rounded-2xl border border-line bg-white" data-entry={i.id}>
            <div className="flex items-center gap-0.5 p-1.5 pl-2">
              <button type="button" className="flex min-w-0 grow items-center gap-2 rounded-lg p-2 text-left" aria-expanded={on} onClick={() => setOpen(on ? undefined : i.id)}><ChevronDown size={18} className={`shrink-0 text-soft transition-transform ${on ? '' : '-rotate-90'}`} /><span className="min-w-0"><span className="block truncate font-semibold">{i.title || `New ${s.one}`}</span>{(e.org || e.dates) && <span className="block truncate text-sm text-soft">{[e.org, e.dates].filter(Boolean).join(', ')}</span>}</span></button>
              {items.length > 1 && <><button type="button" className="icon" aria-label={`Move ${i.title || s.one} up`} disabled={!n} onClick={() => change((l) => { l.splice(n - 1, 0, l.splice(n, 1)[0]) })}><ArrowUp size={16} /></button><button type="button" className="icon" aria-label={`Move ${i.title || s.one} down`} disabled={n === items.length - 1} onClick={() => change((l) => { l.splice(n + 1, 0, l.splice(n, 1)[0]) })}><ArrowDown size={16} /></button></>}
              <button type="button" className="icon max-sm:hidden" aria-label={`Duplicate ${i.title || s.one}`} onClick={() => change((l) => { l.splice(n + 1, 0, newItem({ ...i })) })}><Copy size={16} /></button>
              <button type="button" className="icon hover:!text-bad" aria-label={`Delete ${i.title || s.one}`} onClick={() => change((l) => { l.splice(n, 1) })}><Trash2 size={16} /></button>
            </div>
            {on && <div className="border-t border-line p-4"><ItemForm list={list} item={i} /></div>}
          </motion.div>)
      })}</AnimatePresence>
      <button type="button" className={`btn justify-self-start ${items.length ? '' : 'btn-main'}`} onClick={add}><Plus size={17} />{items.length ? `Add another ${s.one}` : `Add ${/^[aeiou]/.test(s.one) ? 'an' : 'a'} ${s.one}`}</button>
    </div>
  )
}

export function ResumeForm({ resume, section, focus }: { resume: Resume; section: SectionKey | 'basics'; focus?: string }) {
  if (section === 'basics') return <PersonalInfoForm resume={resume} />
  if (section === 'summary') return <SummaryForm resume={resume} />
  if (section === 'skills') return <SkillsManager resume={resume} />
  if (section === 'languages') return <SimpleList items={resume.data.skills.spoken} label="Language" example="Tamil (native)" onChange={(l) => edit((r) => { r.data.skills.spoken = l })} />
  if (section === 'hobbies') return <SimpleList items={resume.data.hobbies} label="Interest" example="Badminton" onChange={(l) => edit((r) => { r.data.hobbies = l })} />
  return isList(section) ? <ListForm key={section} resume={resume} list={section} focus={focus} /> : null
}
export function Tips({ section }: { section: SectionKey }) {
  return <div className="flex gap-3 rounded-xl border border-[#eadfbf] bg-[#fdf8e9] px-4 py-3 text-[14.5px]"><Lightbulb size={18} className="mt-0.5 shrink-0 text-warn" /><ul className="grid gap-1">{SECTIONS[section].tips.map((t) => <li key={t}>{t}</li>)}</ul></div>
}
