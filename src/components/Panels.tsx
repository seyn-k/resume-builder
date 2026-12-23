import { AlertCircle, AlertTriangle, CheckCircle2, ChevronDown, Plus, Target } from 'lucide-react'
import { useState } from 'react'
import { SECTIONS, SKILL_GROUPS } from '../data/sections'
import { ACCENTS, FONTS, HEADINGS, PRESETS, TEMPLATES, designFor } from '../data/templates'
import { checkResume, matchJob } from '../lib/check'
import { contrast } from '../lib/colour'
import { tailor } from '../lib/tailor'
import { addResume, edit, toast } from '../state/app'
import type { Design, HeadingStyle, Resume } from '../types'
import { PAPER } from './ResumePages'
import { TemplateGallery } from './TemplateGallery'
import { Modal, go } from './ui'

const put = <K extends keyof Design>(k: K, v: Design[K]) => edit((r) => { r.design[k] = v }, `design-${k}`)
function Slide({ label, k, d, min, max, step, unit }: { label: string; k: 'size' | 'line' | 'margin' | 'gap'; d: Design; min: number; max: number; step: number; unit: string }) {
  return <label className="block text-[15px] font-semibold"><span className="flex justify-between">{label}<span className="font-normal tabular-nums text-soft">{d[k]} {unit}</span></span><input type="range" className="mt-1.5 h-8 w-full accent-green" min={min} max={max} step={step} value={d[k]} onChange={(e) => put(k, +e.target.value)} /></label>
}
export function DesignPanel({ resume }: { resume: Resume }) {
  const d = resume.design, [picking, setPicking] = useState(false), [more, setMore] = useState(false)
  return (
    <div className="grid gap-7 p-5">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-mist p-4"><div><div className="text-sm text-soft">Template</div><b className="text-lg">{TEMPLATES[d.template].name}</b></div><button className="btn" onClick={() => setPicking(true)}>Change</button></div>
      <fieldset><legend className="mb-2 font-bold">Colour</legend><div className="flex flex-wrap items-center gap-2.5">{ACCENTS.map((c) => <button key={c} aria-label={`Colour ${c}`} aria-pressed={d.accent === c} onClick={() => put('accent', c)} className={`h-9 w-9 rounded-full border-2 border-white ${d.accent === c ? 'ring-2 ring-ink' : ''}`} style={{ background: c }} />)}<label className="flex items-center gap-2 text-sm font-semibold">Other<input type="color" value={d.accent} onChange={(e) => put('accent', e.target.value)} className="h-9 w-11 cursor-pointer rounded border border-line bg-white p-0.5" /></label></div>{contrast(d.accent) < 4.5 && <p className="mt-2 text-sm text-warn">This colour is hard to read on white. Try a darker one.</p>}</fieldset>
      <label className="block font-bold">Font<select className="field mt-2 font-normal" value={d.font} onChange={(e) => put('font', e.target.value as Design['font'])}>{Object.entries(FONTS).map(([k, f]) => <option key={k} value={k} style={{ fontFamily: f.css }}>{f.label}</option>)}</select></label>
      <fieldset><legend className="mb-2 font-bold">Spacing</legend><div className="grid grid-cols-3 gap-2">{PRESETS.map((p) => <button key={p.key} aria-pressed={Object.entries(p.set).every(([k, v]) => d[k as keyof Design] === v)} onClick={() => edit((r) => { Object.assign(r.design, p.set) })} className="rounded-xl border border-line p-3 text-left hover:border-green aria-pressed:border-green aria-pressed:bg-wash"><b className="block">{p.label}</b><span className="text-[13px] text-soft">{p.note}</span></button>)}</div></fieldset>
      <div className="rounded-2xl border border-line"><button className="flex w-full items-center justify-between p-4 font-bold" aria-expanded={more} onClick={() => setMore(!more)}>Advanced settings<ChevronDown size={18} className={`transition-transform ${more ? 'rotate-180' : ''}`} /></button>
        <div className="fold" data-open={more}><div><div className="grid gap-5 px-4 pb-5">
          <Slide label="Text size" k="size" d={d} min={8.5} max={13} step={0.5} unit="pt" /><Slide label="Line spacing" k="line" d={d} min={1.15} max={1.8} step={0.05} unit="" /><Slide label="Page margins" k="margin" d={d} min={10} max={28} step={1} unit="mm" /><Slide label="Space between sections" k="gap" d={d} min={6} max={32} step={1} unit="px" />
          <label className="block text-[15px] font-semibold">Heading style<select className="field mt-1.5 font-normal" value={d.heading} onChange={(e) => put('heading', e.target.value as HeadingStyle)}>{Object.entries(HEADINGS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <label className="block text-[15px] font-semibold">Page layout<select className="field mt-1.5 font-normal" value={d.layout} onChange={(e) => put('layout', e.target.value as Design['layout'])}><option value="single">One column (best for online forms)</option><option value="left">Side column on the left</option><option value="right">Side column on the right</option></select></label>
          <label className="block text-[15px] font-semibold">Paper<select className="field mt-1.5 font-normal" value={d.paper} onChange={(e) => put('paper', e.target.value as Design['paper'])}>{Object.entries(PAPER).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}</select></label>
          <label className="flex min-h-10 items-center gap-3 text-[15px] font-semibold"><input type="checkbox" className="h-5 w-5 accent-green" checked={d.together} onChange={(e) => put('together', e.target.checked)} />Keep each job or project on one page</label>
          <label className="flex min-h-10 items-center gap-3 text-[15px] font-semibold"><input type="checkbox" className="h-5 w-5 accent-green" checked={d.photo} onChange={(e) => put('photo', e.target.checked)} />Show my photo{!resume.data.basics.photo && <span className="font-normal text-soft">(none added yet)</span>}</label>
          <button className="btn justify-self-start" onClick={() => edit((r) => { r.design = { ...designFor(d.template, d.paper), photo: d.photo } })}>Reset to template</button>
        </div></div></div></div>
      {picking && <Modal title="Choose a template" width={1080} onClose={() => setPicking(false)}><TemplateGallery resume={resume} current={d.template} onPick={(k) => { edit((r) => { r.design = { ...designFor(k, d.paper), photo: TEMPLATES[k].design.photo || (d.photo && !!r.data.basics.photo) } }); setPicking(false) }} /></Modal>}
    </div>
  )
}

function Dial({ value, label }: { value: number; label: string }) {
  const c = 2 * Math.PI * 42
  return <div className="relative h-28 w-28 shrink-0" role="img" aria-label={`${label}: ${value} out of 100`}><svg viewBox="0 0 100 100" className="-rotate-90"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-line)" strokeWidth="9" /><circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-green)" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} style={{ transition: 'stroke-dashoffset .6s ease' }} /></svg><span className="absolute inset-0 grid place-items-center text-3xl font-bold tabular-nums">{value}</span></div>
}
export function ATSAnalyzer({ resume, pages, onGo }: { resume: Resume; pages: number; onGo: (where: string) => void }) {
  const { score, findings } = checkResume(resume, pages), todo = findings.filter((f) => f.level !== 'good'), good = findings.filter((f) => f.level === 'good')
  return (
    <div className="grid gap-6 p-5">
      <div className="flex items-center gap-5"><Dial value={score} label="Resume score" /><div><h3 className="text-xl font-bold">{score >= 85 ? 'Looking strong' : score >= 60 ? 'Good start' : 'Keep going'}</h3><p className="mt-1 text-[14.5px] text-soft">An estimate of how clear and complete your resume is. It is not a promise that you will pass any company's screening.</p></div></div>
      {todo.length > 0 && <ul className="grid gap-2.5">{todo.map((f) => <li key={f.id} className="flex gap-3 rounded-2xl border border-line p-4">{f.level === 'fix' ? <AlertCircle size={20} className="mt-0.5 shrink-0 text-bad" aria-label="Fix this" /> : <AlertTriangle size={20} className="mt-0.5 shrink-0 text-warn" aria-label="Could be better" />}<div className="min-w-0"><b className="break-words">{f.title}</b><p className="break-words text-[15px] text-soft">{f.advice}</p>{f.go && <button className="mt-1 min-h-8 font-semibold text-green" onClick={() => onGo(f.go!)}>Fix this</button>}</div></li>)}</ul>}
      <div><h4 className="mb-2 font-bold">Already good</h4><ul className="grid gap-1.5 text-[15px]">{good.map((f) => <li key={f.id} className="flex gap-2.5"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-green" />{f.title}</li>)}</ul></div>
    </div>
  )
}

export function JobMatcher({ resume, onGo }: { resume: Resume; onGo: (where: string) => void }) {
  const [text, setText] = useState(resume.job?.text ?? ''), [title, setTitle] = useState(resume.job?.title ?? ''), [ran, setRan] = useState(!!resume.job?.text)
  const m = ran && text.trim() ? matchJob(resume, text) : null
  const copy = async () => { try { const id = await addResume(tailor(resume, title.trim(), text)); toast('Copy made. Your best-fitting projects and skills are now first.'); go(`edit/${id}/job`) } catch { toast('Could not make the copy. Please try again.', { bad: true }) } }
  return (
    <div className="grid gap-5 p-5">
      <div><h3 className="text-xl font-bold">Match My Resume to a Job</h3><p className="mt-1 text-[15px] text-soft">Paste a job advert. It is compared here in your browser and not sent anywhere.</p></div>
      <label className="text-[15px] font-semibold">Job title<input className="field mt-1.5" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Web Developer Intern" /></label>
      <label className="text-[15px] font-semibold">Job description<textarea className="field mt-1.5 !max-h-72" rows={7} value={text} maxLength={20000} onChange={(e) => { setText(e.target.value); setRan(false) }} placeholder="Paste the full advert here" /></label>
      <button className="btn btn-main justify-self-start" disabled={!text.trim()} onClick={() => { setRan(true); if (resume.job) edit((r) => { r.job = { title, text } }) }}><Target size={17} />Compare</button>
      {m && <div className="grid gap-6" aria-live="polite">
        <div className="flex items-center gap-5"><Dial value={m.percent} label="Match" /><p className="text-[14.5px] text-soft">An estimate from the words in the advert and your resume. It is not the score an employer would see.{!m.enough && <b className="mt-1 block text-warn">That advert is very short, so this is a rough guess.</b>}</p></div>
        <div><h4 className="mb-2 font-bold">Skills you have</h4>{m.have.length ? <div className="flex flex-wrap gap-2">{m.have.map((s) => <span key={s.name} className="chip !border-green/40 !bg-wash">{s.name}</span>)}</div> : <p className="text-[15px] text-soft">No matching skills found yet.</p>}</div>
        {m.missing.length > 0 && <div><h4 className="font-bold">Asked for, but not on your resume</h4><p className="mb-2 text-[14.5px] text-soft">Tap one only if you truly have it. Missing skills are never added for you.</p><div className="flex flex-wrap gap-2">{m.missing.map((s) => <button key={s.name} className="chip border-dashed" title={`Add to ${SKILL_GROUPS[s.group].plain}`} onClick={() => { edit((r) => { r.data.skills[s.group].push(s.name) }); toast(`${s.name} added to your skills`) }}><Plus size={14} />I know {s.name}</button>)}</div></div>}
        {m.words.length > 0 && <div><h4 className="mb-2 font-bold">Words this advert repeats</h4><div className="flex flex-wrap gap-2">{m.words.map((w) => <span key={w.word} className={`chip ${w.have ? '!border-green/40 !bg-wash' : ''}`}>{w.word}<span className="sr-only">{w.have ? ', in your resume' : ', not in your resume'}</span>{w.have && <CheckCircle2 size={14} className="text-green" />}</span>)}</div></div>}
        {m.relevant.length > 0 && <div><h4 className="mb-2 font-bold">Your most relevant experience</h4><ul className="grid gap-2">{m.relevant.map((x) => <li key={x.title} className="text-[15px]"><b>{x.title}</b><span className="text-soft"> ({x.because.join(', ')})</span></li>)}</ul></div>}
        {m.tips.length > 0 && <div><h4 className="mb-2 font-bold">What to change</h4><ul className="grid list-disc gap-1.5 pl-5 text-[15px]">{m.tips.map((t) => <li key={t}>{t}</li>)}</ul><button className="mt-2 font-semibold text-green" onClick={() => onGo('summary')}>Edit my {SECTIONS.summary.title.toLowerCase()}</button></div>}
        {!resume.job && <div className="rounded-2xl bg-mist p-4"><b>Make a version for this job</b><p className="mb-3 mt-1 text-[15px] text-soft">Your original stays as it is.</p><button className="btn" onClick={() => void copy()}>Create a tailored copy</button></div>}
      </div>}
    </div>
  )
}
