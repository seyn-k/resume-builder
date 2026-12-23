import { motion } from 'motion/react'
import { ArrowRight, Briefcase, Check, FileUp, GraduationCap, ListChecks, Lock, MousePointerClick, PenLine, Target, WandSparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { exampleResume } from '../data/examples'
import { local } from '../lib/db'
import { useApp } from '../state/app'
import type { Resume } from '../types'
import { Header } from './Header'
import { TemplateGallery } from './TemplateGallery'
import { Thumb, go } from './ui'

/** Builds an example up section by section, so visitors see a resume being made. */
function Growing() {
  const full = useMemo(() => exampleResume('cs', 'internship'), []), last = full.order.length
  const [n, setN] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? last : 0))
  useEffect(() => { if (n >= last) return; const t = setTimeout(() => setN(n + 1), n ? 650 : 900); return () => clearTimeout(t) }, [n, last])
  const now: Resume = useMemo(() => ({ ...full, hidden: full.order.slice(n) }), [full, n])
  return <motion.div initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: 'easeOut' }} className="mx-auto w-full max-w-[430px]"><Thumb resume={now} /></motion.div>
}
const Head = ({ title, note }: { title: string; note?: string }) => <div className="mx-auto mb-9 max-w-2xl text-center"><h2 className="text-3xl font-bold sm:text-[38px] sm:leading-tight">{title}</h2>{note && <p className="mt-3 text-lg text-soft">{note}</p>}</div>

const STEPS = [['Tell us about yourself', 'Answer short, friendly questions. Skip anything that does not fit you.'], ['Let AI build your resume', 'We turn plain words into clear, professional points. You approve every one.'], ['Download and apply for jobs', 'Save it as PDF or Word, ready to send.']]
const FEATURES = [
  [WandSparkles, 'Writing help', 'Not sure how to say it? Get better wording without made-up claims.'], [MousePointerClick, 'Live preview', 'See the real page change as you type.'], [ListChecks, 'Resume check', 'Find missing details and weak points, with a clear fix for each.'],
  [Target, 'Job match', 'Paste a job advert to see what fits and what is missing.'], [FileUp, 'Bring your old resume', 'Open a PDF or Word file and carry on from there.'], [Lock, 'Private', 'Without an account, everything stays in your browser.'],
] as const
const FAQ = [
  ['I have never had a job. Can I still make a resume?', 'Yes. Choose "School student" or "College student". We ask about studies, projects, activities and achievements instead of jobs.'],
  ['What does ATS-friendly mean?', 'Many companies use software, called an applicant tracking system, to read resumes. Our ATS-friendly templates use one column, normal headings and selectable text, which such software usually reads well. Nobody can promise how one company\'s system will treat your resume.'],
  ['Is it free?', 'Yes. Making, checking and downloading resumes is free, with no watermark.'],
  ['Do I need an account?', 'No. Your resumes are saved in this browser. An account lets you open them on other devices.'],
  ['Will it invent things about me?', 'No. The writing help rewords what you wrote. Please still read every line, because you will be asked about it in an interview.'],
  ['How long should my resume be?', 'One page for students and first jobs. Two pages at most if you have years of experience.'],
]

export function LandingPage() {
  const [saved, setSaved] = useState(0), version = useApp((s) => s.version)
  useEffect(() => { void local().list().then((l) => setSaved(l.length)).catch(() => {}) }, [version])
  const start = () => go('start')
  return (
    <>
      <Header><a href="#/templates" className="btn btn-small btn-quiet max-sm:!hidden">Templates</a><a href="#/dashboard" className="btn btn-small btn-quiet">My resumes</a></Header>
      <main>
        <section className="bg-gradient-to-b from-paper to-wash/70"><div className="wrap grid items-center gap-10 py-12 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div><h1 className="text-[42px] font-bold leading-[1.06] sm:text-6xl">Your Dream Career Starts With a Great Resume.</h1>
            <p className="mt-5 max-w-xl text-lg text-soft sm:text-xl">Create a professional, ATS-friendly resume in minutes. No writing experience required. Just answer a few simple questions, and we'll do the rest.</p>
            <div className="mt-8 flex flex-wrap gap-3"><button className="btn btn-main btn-big" onClick={start}>Create My Resume<ArrowRight size={19} /></button><a className="btn btn-big" href="#/templates">Explore Templates</a></div>
            {saved > 0 && <a href="#/dashboard" className="mt-5 inline-block font-semibold text-green underline underline-offset-4">Continue with your {saved === 1 ? 'saved resume' : `${saved} saved resumes`}</a>}</div>
          <Growing />
        </div></section>

        <section className="wrap py-16"><Head title="From plain words to a strong resume" note="You say what you did. We help you say it well." />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card p-6"><h3 className="mb-4 font-bold text-soft">Before</h3><ul className="grid gap-4 text-[17px] text-soft"><li>I made a shopping website using HTML CSS JavaScript.</li><li>was responsible for managing the college fest team</li><li>I helped to teach maths to younger students in order to help them pass</li></ul></div>
            <div className="card border-green/40 bg-wash p-6"><h3 className="mb-4 font-bold text-deep">After</h3><ul className="grid gap-4 text-[17px]">{['Created a shopping website using HTML, CSS and JavaScript', 'Managed the college fest team', 'Helped teach maths to younger students to help them pass'].map((t) => <li key={t} className="flex gap-3"><Check size={20} className="mt-1 shrink-0 text-green" />{t}</li>)}</ul></div>
          </div></section>

        <section className="border-y border-line bg-white"><div className="wrap py-16"><Head title="How it works" />
          <ol className="grid gap-8 md:grid-cols-3">{STEPS.map(([t, d], i) => <li key={t}><span className="grid h-11 w-11 place-items-center rounded-full bg-green text-lg font-bold text-white">{i + 1}</span><h3 className="mt-4 text-xl font-bold">{t}</h3><p className="mt-1.5 text-soft">{d}</p></li>)}</ol></div></section>

        <section className="wrap py-16"><Head title="Everything you need, nothing you don't" /><ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">{FEATURES.map(([Icon, t, d]) => <li key={t} className="flex gap-4"><Icon className="mt-1 shrink-0 text-green" size={24} /><div><h3 className="text-lg font-bold">{t}</h3><p className="text-soft">{d}</p></div></li>)}</ul></section>

        <section className="border-y border-line bg-mist"><div className="wrap py-16"><Head title="Pick a look you like" note="Twelve templates. Change your mind at any time without losing a word." /><TemplateGallery limit={4} onPick={(k) => go(`start/${k}`)} /><div className="mt-8 text-center"><a href="#/templates" className="btn">See all templates</a></div></div></section>

        <section className="wrap grid gap-5 py-16 md:grid-cols-2">
          <div className="card p-7"><GraduationCap size={28} className="text-green" /><h2 className="mt-3 text-2xl font-bold">For students</h2><ul className="mt-4 grid gap-2.5 text-[17px]">{['No work experience needed', 'Questions in everyday language', 'Examples under every box', 'Projects, clubs and prizes count'].map((t) => <li key={t} className="flex gap-2.5"><Check size={20} className="mt-0.5 shrink-0 text-green" />{t}</li>)}</ul></div>
          <div className="card p-7"><Briefcase size={28} className="text-green" /><h2 className="mt-3 text-2xl font-bold">For professionals</h2><ul className="mt-4 grid gap-2.5 text-[17px]">{['A separate version for every job', 'Fine control of fonts, spacing and page breaks', 'Checks for weak wording and missing dates', 'Clean Word and PDF files'].map((t) => <li key={t} className="flex gap-2.5"><Check size={20} className="mt-0.5 shrink-0 text-green" />{t}</li>)}</ul></div>
        </section>

        <section className="wrap max-w-3xl pb-16"><Head title="Questions people ask" /><div className="divide-y divide-line border-y border-line">{FAQ.map(([q, a]) => <details key={q} className="group py-4"><summary className="flex items-center justify-between gap-4 text-lg font-semibold">{q}<span className="text-2xl font-normal text-soft transition-transform group-open:rotate-45" aria-hidden="true">+</span></summary><p className="mt-2 pr-8 text-soft">{a}</p></details>)}</div></section>

        <section className="bg-deep text-white"><div className="wrap flex flex-col items-center gap-5 py-14 text-center"><h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">You provide the information. We help you turn it into an opportunity.</h2><button className="btn btn-big !border-white text-deep" onClick={start}><PenLine size={19} />Create My Resume</button></div></section>
      </main>
      <footer className="bg-ink text-[#c9d2ce]"><div className="wrap flex flex-wrap justify-between gap-8 py-10 text-[15px]">
        <div><b className="text-white">Resume Builder</b><p className="mt-1">Free, private and simple.</p></div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2"><a href="#/start">Create a resume</a><a href="#/templates">Templates</a><a href="#/dashboard">My resumes</a><a href={import.meta.env.DEV ? 'http://localhost:5199/' : '../vision-board/'}>Vision board</a><a href="https://github.com/seyn-k/resume-builder/issues">Contact and feedback</a></nav>
      </div></footer>
    </>
  )
}
export function TemplatesPage() {
  return <><Header><a href="#/dashboard" className="btn btn-small btn-quiet">My resumes</a></Header><main className="wrap py-10"><h1 className="text-4xl font-bold">Templates</h1><p className="mb-7 mt-2 max-w-2xl text-lg text-soft">For online applications, choose an ATS-friendly one. Colours and fonts can be changed later.</p><TemplateGallery onPick={(k) => go(`start/${k}`)} /></main></>
}
