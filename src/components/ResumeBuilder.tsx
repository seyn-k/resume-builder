import { Reorder, useDragControls } from 'motion/react'
import { ArrowDown, ArrowLeft, ArrowUp, CheckCircle2, ChevronDown, Circle, CircleDashed, Download, Eye, EyeOff, GripVertical, ListTree, Palette, PenLine, Plus, Redo2, ScissorsLineDashed, ShieldCheck, Target, Trash2, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ALL_SECTIONS, SECTIONS } from '../data/sections'
import { completeness, sectionState } from '../lib/check'
import { edit, openResume, redo, saveNow, toast, undo, useApp } from '../state/app'
import type { Resume, SectionKey } from '../types'
import { ExportManager } from './ExportManager'
import { AccountButton } from './Header'
import { LiveResumePreview } from './LiveResumePreview'
import { ATSAnalyzer, DesignPanel, JobMatcher } from './Panels'
import type { PagesInfo } from './ResumePages'
import { ResumeForm, Tips } from './SectionForms'
import { go } from './ui'

const TABS = { content: ['Content', PenLine], sections: ['Sections', ListTree], design: ['Design', Palette], check: ['Check', ShieldCheck], job: ['Job match', Target] } as const
type Tab = keyof typeof TABS
const ICON = { done: CheckCircle2, started: CircleDashed, empty: Circle }, SAYS = { done: 'Complete', started: 'Needs attention', empty: 'Empty' }

function SectionRow({ k, r, i, onDrop }: { k: SectionKey; r: Resume; i: number; onDrop: () => void }) {
  const drag = useDragControls(), hidden = r.hidden.includes(k), brk = r.breaks.includes(k), t = SECTIONS[k].title
  const flip = (list: 'hidden' | 'breaks') => edit((x) => { x[list] = x[list].includes(k) ? x[list].filter((y) => y !== k) : [...x[list], k] })
  const shift = (d: number) => edit((x) => { x.order.splice(i + d, 0, x.order.splice(i, 1)[0]) })
  return (
    <Reorder.Item value={k} dragListener={false} onDragEnd={onDrop} dragControls={drag} className={`flex items-center rounded-xl border border-line bg-white p-1 max-sm:flex-wrap max-sm:justify-end ${hidden ? 'opacity-60' : ''}`} whileDrag={{ scale: 1.02, boxShadow: '0 12px 30px -10px rgb(23 33 31 / 0.35)' }}>
      <span className="icon cursor-grab touch-none active:cursor-grabbing" onPointerDown={(e) => drag.start(e)} aria-hidden="true"><GripVertical size={17} /></span><span className="min-w-0 grow truncate font-semibold max-sm:basis-[calc(100%-44px)]">{t}</span>
      <button className="icon" aria-label={`Move ${t} up`} disabled={!i} onClick={() => shift(-1)}><ArrowUp size={16} /></button><button className="icon" aria-label={`Move ${t} down`} disabled={i === r.order.length - 1} onClick={() => shift(1)}><ArrowDown size={16} /></button>
      <button className={`icon max-sm:!w-9 ${brk ? '!bg-wash !text-green' : ''}`} title="Start on a new page" aria-label={`Start ${t} on a new page`} aria-pressed={brk} onClick={() => flip('breaks')}><ScissorsLineDashed size={16} /></button>
      <button className="icon max-sm:!w-9" title={hidden ? 'Show' : 'Hide'} aria-label={`${hidden ? 'Show' : 'Hide'} ${t}`} onClick={() => flip('hidden')}>{hidden ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      <button className="icon max-sm:!w-9 hover:!text-bad" title="Remove" aria-label={`Remove ${t}`} onClick={() => { edit((x) => { x.order = x.order.filter((y) => y !== k) }); toast(`${t} removed. What you wrote is kept if you add it again.`, { action: { label: 'Undo', run: undo } }) }}><Trash2 size={16} /></button>
    </Reorder.Item>)
}
function SectionsPanel({ r }: { r: Resume }) {
  const [order, setOrder] = useState(r.order)
  useEffect(() => setOrder(r.order), [r.order])
  const left = ALL_SECTIONS.filter((k) => !r.order.includes(k)), latest = useRef(order)
  latest.current = order
  // The page is redrawn once, when the row is dropped, so dragging stays smooth.
  const drop = () => { if (latest.current.join() !== r.order.join()) edit((x) => { x.order = latest.current }) }
  return <div className="grid grid-cols-1 gap-6 p-5"><p className="text-[15px] text-soft">Drag to reorder. Put your strongest section near the top.</p><Reorder.Group axis="y" values={order} onReorder={setOrder} className="grid gap-2">{order.map((k, i) => <SectionRow key={k} k={k} r={r} i={i} onDrop={drop} />)}</Reorder.Group>
    {left.length > 0 && <div><h3 className="mb-2.5 font-bold">Add a section</h3><div className="flex flex-wrap gap-2">{left.map((k) => <button key={k} className="chip" onClick={() => edit((x) => { x.order.push(k); x.hidden = x.hidden.filter((y) => y !== k) })}><Plus size={14} />{SECTIONS[k].title}</button>)}</div></div>}</div>
}

function Content({ r, at, setAt, focus }: { r: Resume; at?: string; setAt: (k?: string) => void; focus?: string }) {
  const { percent } = completeness(r)
  return (
    <div className="grid gap-3 p-5">
      <div className="mb-1 flex items-center gap-3"><div className="h-2 grow overflow-hidden rounded-full bg-line" role="progressbar" aria-label="How complete your resume is" aria-valuenow={percent}><div className="h-full rounded-full bg-green transition-all duration-500" style={{ width: `${percent}%` }} /></div><span className="text-sm font-semibold">{percent}% complete</span><button className="text-sm font-semibold text-green" onClick={() => { edit((x) => { x.step ??= 'name' }, 'step'); go(`guide/${r.id}`) }}>Guide me</button></div>
      {(['basics', ...r.order] as (SectionKey | 'basics')[]).map((k) => {
        const on = at === k, state = sectionState(r, k), Icon = ICON[state], hidden = r.hidden.includes(k as SectionKey)
        return <section key={k} id={`s-${k}`} className="scroll-mt-3 rounded-2xl border border-line bg-white">
          <h2><button className="flex w-full items-center gap-3 rounded-2xl p-4 text-left" aria-expanded={on} onClick={() => setAt(on ? undefined : k)}><Icon size={20} className={state === 'done' ? 'text-green' : state === 'started' ? 'text-warn' : 'text-[#9aa5a0]'} aria-label={SAYS[state]} /><span className="grow text-[17px] font-bold">{k === 'basics' ? 'Personal Details' : SECTIONS[k].title}</span>{hidden && <span className="text-sm text-soft">Hidden</span>}<ChevronDown size={18} className={`text-soft transition-transform ${on ? 'rotate-180' : ''}`} /></button></h2>
          <div className="fold" data-open={on}><div>{on && <div className="grid gap-5 border-t border-line p-4">{k !== 'basics' && <p className="text-[15px] text-soft">{SECTIONS[k].why}</p>}<ResumeForm resume={r} section={k} focus={focus} />{k !== 'basics' && <Tips section={k} />}</div>}</div></div>
        </section>
      })}
      <p className="text-[15px] text-soft">Want something else, such as awards or volunteering? Add it in the Sections tab.</p>
    </div>
  )
}

export function ResumeBuilder({ id, start }: { id: string; start?: string }) {
  const r = useApp((s) => s.open), save = useApp((s) => s.save), canUndo = useApp((s) => s.past.length > 0), canRedo = useApp((s) => s.future.length > 0)
  const [tab, setTab] = useState<Tab>(start && start in TABS ? (start as Tab) : 'content'), [at, setAt] = useState<string | undefined>('basics'), [focus, setFocus] = useState<string>(), [view, setView] = useState<'edit' | 'preview'>('edit'), [exporting, setExporting] = useState(false), [info, setInfo] = useState<PagesInfo>({ pages: 1, tooTall: false })
  const pane = useRef<HTMLDivElement>(null)
  useEffect(() => { void openResume(id).then((ok) => { if (!ok) { toast('That resume is not in this browser. It may be in your account, or deleted.', { bad: true }); go('dashboard') } }) }, [id])
  useEffect(() => { if (start && start in TABS) setTab(start as Tab) }, [id, start])
  useEffect(() => {
    const keys = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo() } else if (k === 'y') { e.preventDefault(); redo() } else if (k === 's') { e.preventDefault(); void saveNow().then(() => toast('Saved')) } }
    addEventListener('keydown', keys)
    return () => removeEventListener('keydown', keys)
  }, [])
  const jump = useCallback((where: string, item?: string) => {
    setView('edit')
    if (where === 'design') { setTab('design'); return }
    const now = useApp.getState().open
    if (where !== 'basics' && now && !now.order.includes(where as SectionKey)) edit((x) => { x.order.push(where as SectionKey) })
    setTab('content'); setAt(where); setFocus(item)
    setTimeout(() => { const el = document.querySelector(item ? `[data-entry="${item}"]` : `#s-${where}`); el?.scrollIntoView({ block: 'start', behavior: 'smooth' }); el?.querySelector<HTMLElement>(item ? 'input' : '.fold input, .fold textarea')?.focus({ preventScroll: true }) }, 280)
  }, [])
  if (!r || r.id !== id) return <div className="grid h-dvh lg:grid-cols-2"><div className="grid content-start gap-4 p-6">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-16 rounded-2xl" />)}</div><div className="skeleton hidden lg:block" /></div>
  const says = save === 'saving' ? 'Saving...' : save === 'failed' ? 'Not saved' : 'Saved'
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center gap-1 border-b border-line bg-white px-2 sm:px-3">
        <a href="#/dashboard" className="icon" aria-label="Back to my resumes"><ArrowLeft size={20} /></a>
        <div className="mr-auto min-w-0 grow sm:flex sm:items-center"><input key={r.id} aria-label="Resume name" defaultValue={r.name} maxLength={80} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== r.name) edit((x) => { x.name = v }); else e.target.value = r.name }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} className="w-full min-w-0 truncate rounded-lg border border-transparent bg-transparent px-2 py-0.5 font-semibold hover:border-line focus:border-green focus:outline-none sm:max-w-64 sm:py-1.5" />
        <span role="status" className={`block px-2 text-[12.5px] leading-tight sm:px-1 sm:text-sm ${save === 'failed' ? 'font-semibold text-bad' : 'text-soft'}`}>{says}</span></div>
        <button className="icon max-lg:hidden" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={undo}><Undo2 size={19} /></button><button className="icon max-lg:hidden" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={!canRedo} onClick={redo}><Redo2 size={19} /></button>
        <span className="mx-1 max-sm:hidden"><AccountButton /></span><span className="sm:hidden"><AccountButton icon /></span><button className="btn btn-main btn-small" onClick={() => setExporting(true)}><Download size={16} /><span className="max-[400px]:sr-only">Download</span></button>
      </header>
      <div className="grid min-h-0 grow lg:grid-cols-[minmax(420px,1fr)_minmax(0,1.15fr)]">
        <div className={`flex min-h-0 min-w-0 flex-col border-r border-line ${view === 'preview' ? 'max-lg:hidden' : ''}`}>
          <div role="tablist" aria-label="Editor" className="flex shrink-0 overflow-x-auto border-b border-line bg-white px-1 sm:px-3" onKeyDown={(e) => { const all = Object.keys(TABS) as Tab[], d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = all[(all.indexOf(tab) + d + all.length) % all.length]; setTab(n); document.getElementById(`t-${n}`)?.focus() } }}>
            {(Object.keys(TABS) as Tab[]).map((k) => { const [label, Icon] = TABS[k]; return <button key={k} id={`t-${k}`} role="tab" aria-selected={tab === k} aria-controls="pane" tabIndex={tab === k ? 0 : -1} onClick={() => { setTab(k); pane.current?.scrollTo(0, 0) }} className={`flex min-h-12 grow items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-2 text-[14px] font-semibold outline-offset-[-3px] max-sm:flex-col max-sm:gap-0.5 max-sm:py-1.5 max-sm:text-[12px] sm:grow-0 sm:px-3 lg:max-xl:gap-1 lg:max-xl:px-2 lg:max-xl:text-[13.5px] ${tab === k ? 'border-green text-green' : 'border-transparent text-soft hover:text-ink'}`}><Icon size={17} />{label}</button> })}
          </div>
          <div ref={pane} id="pane" role="tabpanel" aria-labelledby={`t-${tab}`} className="relative min-h-0 grow overflow-y-auto max-lg:pb-4">{tab === 'content' ? <Content r={r} at={at} setAt={(k) => { setAt(k); setFocus(undefined) }} focus={focus} /> : tab === 'sections' ? <SectionsPanel r={r} /> : tab === 'design' ? <DesignPanel resume={r} /> : tab === 'check' ? <ATSAnalyzer resume={r} pages={info.pages} onGo={jump} /> : <JobMatcher key={r.id} resume={r} onGo={jump} />}</div>
        </div>
        <div className={`min-h-0 min-w-0 ${view === 'edit' ? 'max-lg:hidden' : ''}`}><LiveResumePreview resume={r} info={info} onInfo={setInfo} onPick={jump} /></div>
      </div>
      <nav className="grid shrink-0 grid-cols-[auto_auto_1fr_1fr] items-center border-t border-line bg-white lg:hidden" aria-label="View"><button className="icon mx-1" aria-label="Undo" disabled={!canUndo} onClick={undo}><Undo2 size={19} /></button><button className="icon mr-1" aria-label="Redo" disabled={!canRedo} onClick={redo}><Redo2 size={19} /></button>{(['edit', 'preview'] as const).map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`flex min-h-13 items-center justify-center gap-2 font-semibold ${view === v ? 'bg-wash text-green' : 'text-soft'}`}>{v === 'edit' ? <PenLine size={18} /> : <Eye size={18} />}{v === 'edit' ? 'Edit' : 'Preview'}</button>)}</nav>
      {exporting && <ExportManager resume={r} onClose={() => setExporting(false)} />}
    </div>
  )
}
