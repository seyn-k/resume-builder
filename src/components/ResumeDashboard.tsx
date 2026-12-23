import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Copy, FilePlus2, FileUp, PenLine, Target, Trash2, Type } from 'lucide-react'
import { useEffect, useState } from 'react'
import { copyGuestResumes, guestResumes, useAccount } from '../cloud/account'
import { EXAMPLES, exampleResume } from '../data/examples'
import { PERSONAS } from '../data/sections'
import { completeness } from '../lib/check'
import { local, type Saved } from '../lib/db'
import { copyResume } from '../lib/make'
import { tailor } from '../lib/tailor'
import { addResume, changeStored, deleteResume, toast, useApp } from '../state/app'
import type { Resume } from '../types'
import { DeleteEverything } from './AccountSettings'
import { TextInput } from './Fields'
import { Header } from './Header'
import { ImportDialog } from './ResumeImporter'
import { Modal, Thumb, go } from './ui'

const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }
const failed = (e: unknown) => { console.error(e); toast('That did not work. Please try again.', { bad: true }) }

function ExamplesDialog({ onClose }: { onClose: () => void }) {
  const [k, setK] = useState(EXAMPLES[0].key), r = exampleResume(k), e = EXAMPLES.find((x) => x.key === k)!
  return <Modal title="Example resumes" width={760} onClose={onClose} foot={<button className="btn btn-main" onClick={() => void addResume({ ...r, name: 'My resume' }).then((id) => { toast('Now replace the example details with your own.'); go(`edit/${id}`) }).catch(failed)}>Start from this example</button>}>
    <p className="mb-4 text-soft">These people are invented. Use them for ideas, and replace every detail with your own.</p><div className="mb-5 flex flex-wrap gap-2">{EXAMPLES.map((x) => <button key={x.key} className="chip" aria-pressed={k === x.key} onClick={() => setK(x.key)}>{x.label}</button>)}</div>
    <div className="mx-auto max-w-[560px]" aria-label={`Example for: ${e.label}`}><Thumb key={k} resume={r} /></div></Modal>
}
function NameDialog({ r, onClose }: { r: Resume; onClose: () => void }) {
  const [v, setV] = useState(r.name)
  const save = () => void changeStored(r.id, (x) => { x.name = v.trim() || r.name }).then(onClose, failed)
  return <Modal title="Rename resume" onClose={onClose} foot={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-main" onClick={save}>Save</button></>}><form onSubmit={(e) => { e.preventDefault(); save() }}><TextInput label="Name" value={v} onChange={setV} example="Internship Resume" hint="Only you see this." /></form></Modal>
}
export function JobCopyDialog({ r, onClose }: { r: Resume; onClose: () => void }) {
  const [title, setTitle] = useState(''), [text, setText] = useState('')
  return <Modal title="Make a version for one job" onClose={onClose} foot={<button className="btn btn-main" disabled={!title.trim() && !text.trim()} onClick={() => void addResume(tailor(r, title.trim(), text)).then((id) => { go(`edit/${id}/job`); onClose() }).catch(failed)}>Make the copy</button>}>
    <p className="mb-4 text-soft">Your original stays as it is. In the copy, your best-fitting projects and skills move to the front.</p>
    <div className="grid gap-4"><TextInput label="Which job?" value={title} onChange={setTitle} example="Web Intern at Bright Media" /><label className="text-[15px] font-semibold">Job advert <span className="font-medium text-soft">(recommended)</span><textarea className="field mt-1.5 !max-h-64" rows={7} value={text} maxLength={20000} onChange={(e) => setText(e.target.value)} placeholder="Paste the job description here" /></label></div></Modal>
}

export function ResumeDashboard() {
  const version = useApp((s) => s.version), user = useAccount((s) => s.user)
  const [list, setList] = useState<Saved[]>(), [err, setErr] = useState(false), [dialog, setDialog] = useState<'import' | 'examples' | { rename: Resume } | { job: Resume }>(), [guest, setGuest] = useState(0)
  useEffect(() => { let on = true; void local().list().then((l) => { if (on) { setList(l); setErr(false) } }, () => on && setErr(true)); void guestResumes().then((g) => on && setGuest(g.length), () => {}); return () => { on = false } }, [version, user])
  const close = () => setDialog(undefined)
  return (
    <><Header><a href="#/templates" className="btn btn-small btn-quiet max-sm:!hidden">Templates</a></Header>
      <main className="wrap py-10">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-4xl font-bold">My resumes</h1><p className="mt-1.5 text-soft">{user ? `Saved to ${user.email}` : 'Saved in this browser only. Sign in to open them on other devices.'}</p></div>
          <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => setDialog('examples')}><BookOpen size={17} />Examples</button><button className="btn" onClick={() => setDialog('import')}><FileUp size={17} />Import</button><button className="btn btn-main" onClick={() => go('start')}><FilePlus2 size={17} />New resume</button></div></div>
        {guest > 0 && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-wash px-5 py-4"><span>{guest === 1 ? 'One resume was' : `${guest} resumes were`} made in this browser before you signed in.</span><button className="btn btn-small" onClick={() => void copyGuestResumes().then((n) => { setGuest(0); toast(`${n === 1 ? 'Resume' : `${n} resumes`} copied to your account`) }, failed)}>Copy to my account</button></div>}
        {err ? <div role="alert" className="card mt-8 p-8">This browser would not open its storage. Private browsing can cause this. Try a normal window, then <button className="font-semibold text-green underline" onClick={() => location.reload()}>reload</button>.</div>
          : !list ? <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-96 rounded-2xl" />)}</div>
            : !list.length ? <div className="card mt-8 grid place-items-center gap-4 px-6 py-16 text-center"><h2 className="text-2xl font-bold">No resumes yet</h2><p className="max-w-md text-soft">Answer a few simple questions and your first one will be ready in minutes.</p><button className="btn btn-main btn-big" onClick={() => go('start')}>Create My Resume</button></div>
              : <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><AnimatePresence initial={false}>{list.map(({ id, doc: r }) => {
                const open = () => go(r.step ? `guide/${id}` : `edit/${id}`), pc = completeness(r).percent
                return <motion.li key={id} layout exit={{ opacity: 0, scale: 0.96 }} className="card flex flex-col p-4">
                  <button onClick={open} aria-label={`Open ${r.name}`} className="block rounded-lg bg-mist p-4 transition-shadow hover:shadow-md"><div className="h-64 overflow-hidden"><Thumb resume={r} className="mx-auto max-w-[250px]" /></div></button>
                  <h2 className="mt-4 truncate text-lg font-bold" title={r.name}>{r.name}</h2><p className="text-[14.5px] text-soft">{r.job ? `For ${r.job.title || 'one job'}` : PERSONAS[r.persona]?.label}. Changed {ago(r.updatedAt)}.</p>
                  <div className="mt-3 flex items-center gap-3 text-sm text-soft"><div className="h-1.5 grow overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-green" style={{ width: `${pc}%` }} /></div>{pc}% complete</div>
                  <div className="mt-3 flex items-center border-t border-line pt-3"><button className="btn btn-small mr-auto" onClick={open}><PenLine size={15} />{r.step ? 'Continue' : 'Edit'}</button>
                    <button className="icon" title="Rename" aria-label={`Rename ${r.name}`} onClick={() => setDialog({ rename: r })}><Type size={17} /></button><button className="icon" title="Duplicate" aria-label={`Duplicate ${r.name}`} onClick={() => void addResume(copyResume(r, `${r.name} copy`)).then(() => toast('Copied'), failed)}><Copy size={17} /></button>
                    <button className="icon" title="Version for one job" aria-label={`Make a job version of ${r.name}`} onClick={() => setDialog({ job: r })}><Target size={17} /></button><button className="icon hover:!text-bad" title="Delete" aria-label={`Delete ${r.name}`} onClick={() => void deleteResume(r).catch(failed)}><Trash2 size={17} /></button></div>
                </motion.li>
              })}</AnimatePresence></ul>}
        {!!list?.length && <div className="mt-10 text-[15px] text-soft">Your resumes are private. <DeleteEverything /></div>}
      </main>
      {dialog === 'import' && <ImportDialog onClose={close} />}{dialog === 'examples' && <ExamplesDialog onClose={close} />}{typeof dialog === 'object' && 'rename' in dialog && <NameDialog r={dialog.rename} onClose={close} />}{typeof dialog === 'object' && 'job' in dialog && <JobCopyDialog r={dialog.job} onClose={close} />}</>
  )
}
