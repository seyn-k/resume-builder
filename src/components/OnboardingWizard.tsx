import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Backpack, BriefcaseBusiness, FileUp, GraduationCap, Laptop, RotateCcw, School, Shuffle, Trophy, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PERSONAS, SECTIONS } from '../data/sections'
import { TEMPLATES, designFor } from '../data/templates'
import { sectionState } from '../lib/check'
import { newResume } from '../lib/make'
import { addResume, edit, openResume, saveNow, toast, useApp } from '../state/app'
import type { Persona, Resume, SectionKey, TemplateKey } from '../types'
import { Header } from './Header'
import { ImportDialog } from './ResumeImporter'
import { PersonalInfoForm, ResumeForm, Tips, type BasicsPart } from './SectionForms'
import { TemplateGallery } from './TemplateGallery'
import { Thumb, go } from './ui'

const ICONS: Record<Persona, LucideIcon> = { school: Backpack, college: School, graduate: GraduationCap, professional: BriefcaseBusiness, experienced: Trophy, changer: Shuffle, freelancer: Laptop, returner: RotateCcw }
export function StartPage({ template }: { template?: string }) {
  const [importing, setImporting] = useState(false), [busy, setBusy] = useState(false)
  const chosen = template && template in TEMPLATES ? (template as TemplateKey) : undefined
  const pick = async (p: Persona) => {
    setBusy(true)
    try { const r = newResume(p, 'My resume', undefined, chosen); await addResume(r); go(`guide/${r.id}`) } catch (e) { console.error(e); toast('This browser would not save your resume. Turn off private browsing and try again.', { bad: true }); setBusy(false) }
  }
  return (
    <><Header><a href="#/dashboard" className="btn btn-small btn-quiet">My resumes</a></Header>
      <main className="wrap max-w-4xl py-10 sm:py-14">
        <h1 className="text-4xl font-bold sm:text-5xl">What best describes you?</h1><p className="mt-3 text-lg text-soft">We use this to ask only the questions that fit you.{chosen && <> Template: <b className="text-ink">{TEMPLATES[chosen].name}</b>.</>}</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">{(Object.keys(PERSONAS) as Persona[]).map((k) => { const Icon = ICONS[k]; return <button key={k} disabled={busy} onClick={() => void pick(k)} className="card flex items-center gap-4 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-green hover:shadow-md"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-wash text-green"><Icon size={24} /></span><span><b className="block text-[17px]">{PERSONAS[k].label}</b><span className="text-[15px] text-soft">{PERSONAS[k].note}</span></span></button> })}</div>
        <button className="btn mt-7" onClick={() => setImporting(true)}><FileUp size={18} />I already have a resume (PDF or Word)</button>
      </main>{importing && <ImportDialog onClose={() => setImporting(false)} />}</>
  )
}

interface Step { key: string; title: string; why: string; optional: boolean }
export function stepsFor(r: Resume): Step[] {
  // The introduction comes last: it is easiest to write once the rest is there.
  const mid = r.order.filter((k) => k !== 'summary'), must: SectionKey[] = ['education', 'skills']
  const step = (k: SectionKey): Step => ({ key: k, title: SECTIONS[k].ask, why: SECTIONS[k].why, optional: !must.includes(k) })
  return [
    { key: 'name', title: "Let's start with your name", why: 'This goes at the top of your resume.', optional: false }, { key: 'contact', title: 'How can people reach you?', why: 'Employers use this to reply.', optional: false },
    ...mid.map(step), { key: 'links', title: 'Do you have any links or a photo?', why: 'All of these are optional. Skip this if you are not sure.', optional: true },
    ...(r.order.includes('summary') ? [step('summary')] : []), { key: 'template', title: 'Choose how it looks', why: 'You can change this at any time. Your words stay the same.', optional: false },
  ]
}

export function OnboardingWizard({ id }: { id: string }) {
  const r = useApp((s) => s.open), save = useApp((s) => s.save), title = useRef<HTMLHeadingElement>(null), moved = useRef(0)
  useEffect(() => { void openResume(id).then((ok) => ok || go('dashboard')) }, [id])
  useEffect(() => { if (moved.current) { title.current?.focus({ preventScroll: true }); scrollTo({ top: 0, behavior: 'instant' }) } }, [r?.step])
  if (!r || r.id !== id) return <><Header /><main className="wrap max-w-3xl py-14"><div className="skeleton h-12 w-2/3 rounded-xl" /><div className="skeleton mt-6 h-72 rounded-2xl" /></main></>
  const steps = stepsFor(r), at = Math.max(0, steps.findIndex((s) => s.key === r.step)), s = steps[at], last = at === steps.length - 1
  const move = (d: number) => { moved.current = d; edit((x) => { x.step = steps[at + d].key }, 'step') }
  const finish = async () => { edit((x) => { x.step = undefined }, 'step'); await saveNow(); go(`edit/${r.id}`) }
  const filled = s.key === 'name' ? !!r.data.basics.name.trim() : s.key === 'contact' ? !!r.data.basics.email.trim() : s.key === 'links' ? ['linkedin', 'github', 'portfolio', 'website', 'photo'].some((k) => r.data.basics[k as 'photo']) : s.key === 'template' || sectionState(r, s.key) !== 'empty'
  const part = ['name', 'contact', 'links'].includes(s.key)
  return (
    <div className="flex min-h-dvh flex-col">
      <Header><button className="btn btn-small btn-quiet" onClick={async () => { await saveNow(); go('dashboard'); toast('Saved. Come back any time.') }}>Save and finish later</button></Header>
      <div className="h-1.5 bg-line" role="progressbar" aria-label="Progress" aria-valuenow={at + 1} aria-valuemin={1} aria-valuemax={steps.length}><motion.div className="h-full bg-green" animate={{ width: `${((at + 1) / steps.length) * 100}%` }} transition={{ ease: 'easeOut', duration: 0.35 }} /></div>
      <main className={`wrap grid grow gap-10 py-8 sm:py-10 ${s.key === 'template' ? '' : 'lg:grid-cols-[1fr_300px]'}`}>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-soft">Step {at + 1} of {steps.length}</p>
            <motion.section key={s.key} initial={moved.current ? { opacity: 0, x: 24 * moved.current } : false} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>
              <h1 ref={title} tabIndex={-1} className="mt-1 text-3xl font-bold outline-none sm:text-4xl">{s.title}</h1><p className="mb-6 mt-2 text-[17px] text-soft">{s.why}</p>
              {part ? <PersonalInfoForm resume={r} part={s.key as BasicsPart} /> : s.key === 'template' ? <TemplateGallery resume={r} current={r.design.template} onPick={(k) => edit((x) => { x.design = { ...designFor(k, x.design.paper), photo: TEMPLATES[k].design.photo || (x.design.photo && !!x.data.basics.photo) } })} verb="Choose this" />
                : <div className="grid gap-5"><ResumeForm resume={r} section={s.key as SectionKey} /><Tips section={s.key as SectionKey} /></div>}
            </motion.section>
        </div>
        {s.key !== 'template' && <aside className="hidden lg:block"><div className="sticky top-24"><Thumb resume={r} /><p className="mt-3 text-center text-sm text-soft">Your resume so far</p></div></aside>}
      </main>
      <footer className="sticky bottom-0 z-20 border-t border-line bg-paper/95 backdrop-blur"><div className="wrap flex items-center justify-between gap-3 py-3">
        <button className="btn" disabled={!at} onClick={() => move(-1)}><ArrowLeft size={17} />Back</button>
        <span className="text-sm text-soft max-sm:hidden" role="status">{save === 'saving' ? 'Saving...' : save === 'failed' ? 'Not saved' : 'Saved'}</span>
        <button className="btn btn-main" onClick={() => (last ? void finish() : move(1))}>{last ? 'Finish' : !filled && s.optional ? 'Skip' : 'Next'}<ArrowRight size={17} /></button>
      </div></footer>
    </div>
  )
}
