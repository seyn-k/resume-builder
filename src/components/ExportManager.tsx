import { FileText, FileType2, Printer } from 'lucide-react'
import { useState } from 'react'
import { download, fileName, makePdf, printResume } from '../lib/pdf'
import { tighter } from '../lib/tailor'
import { edit, toast } from '../state/app'
import type { Resume } from '../types'
import { PAPER, ResumePages, type PagesInfo } from './ResumePages'
import { Modal } from './ui'

const SCALE = 0.62
export function ExportManager({ resume, onClose }: { resume: Resume; onClose: () => void }) {
  const [busy, setBusy] = useState<string>(), [err, setErr] = useState(''), [info, setInfo] = useState<PagesInfo>({ pages: 1, tooTall: false }), [tried, setTried] = useState(false), [missing, setMissing] = useState<string[]>([])
  const run = (what: string, job: () => Promise<unknown>) => async () => {
    setBusy(what); setErr('')
    try { await job() } catch (e) { console.error(e); setErr((e as Error).message || 'That did not work. Please try again.') } finally { setBusy(undefined) }
  }
  const pdf = (anyway = false) => run('pdf', async () => {
    const r = await makePdf(resume)
    if (r.missing.length && !anyway) { setMissing(r.missing); return }
    download(new Blob([r.bytes as BlobPart], { type: 'application/pdf' }), `${fileName(resume)}.pdf`)
    toast('Your PDF is in your downloads')
  })
  const word = run('word', async () => { const { makeWord } = await import('../lib/word'); download(await makeWord(resume), `${fileName(resume)}.docx`); toast('Your Word file is in your downloads') })
  const print = run('print', () => printResume(resume))
  const paper = PAPER[resume.design.paper]
  return (
    <Modal title="Download your resume" width={980} onClose={onClose}>
      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <div className="max-h-[66dvh] overflow-auto rounded-xl bg-[#e9edea] p-4 max-md:order-2" tabIndex={0} aria-label="What you will download"><div className="preview mx-auto" style={{ width: paper.w * SCALE }}><ResumePages resume={resume} scale={SCALE} onInfo={setInfo} /></div></div>
        <div className="grid content-start gap-3">
          <button className="btn btn-main btn-big" disabled={!!busy} onClick={pdf()}><FileText size={19} />{busy === 'pdf' ? 'Making your PDF...' : 'Download PDF'}</button><p className="-mt-1 text-sm text-soft">Best for sending. Looks exactly like this preview.</p>
          <button className="btn" disabled={!!busy} onClick={word}><FileType2 size={18} />{busy === 'word' ? 'Making your file...' : 'Download Word'}</button><p className="-mt-1 text-sm text-soft">Easy to edit. Uses one plain column, so it looks simpler.</p>
          <button className="btn" disabled={!!busy} onClick={print}><Printer size={18} />Print</button>
          {missing.length > 0 && <div role="alert" className="rounded-xl bg-[#fdf3dc] p-3 text-[15px]">The PDF fonts cannot draw: <b>{missing.slice(0, 12).join(' ')}</b>. Use <b>Print</b>, then "Save as PDF", to keep them.<button className="mt-2 block font-semibold text-green underline" onClick={pdf(true)}>Download without them</button></div>}
          {err && <p role="alert" className="text-bad">{err}</p>}
          <fieldset className="mt-2"><legend className="mb-1.5 text-[15px] font-semibold">Paper size</legend><div className="flex gap-2">{(['a4', 'letter'] as const).map((p) => <button key={p} className="chip" aria-pressed={resume.design.paper === p} onClick={() => edit((r) => { r.design.paper = p })}>{PAPER[p].label}{p === 'letter' && ' (US, Canada)'}</button>)}</div></fieldset>
          <div className="mt-1 rounded-xl bg-mist p-4 text-[15px]"><b>{info.pages === 1 ? 'Fits on one page' : `${info.pages} pages`}</b>
            {info.pages > 1 && !tried && <><p className="mt-1 text-soft">We can use less empty space. Your letters stay the same size.</p><button className="btn btn-small mt-2" onClick={() => { edit((r) => { r.design = tighter(r.design) }); setTried(true) }}>Try for one page</button></>}
            {tried && info.pages > 1 && <p className="mt-1 text-soft">Still {info.pages} pages. That is fine if every line is useful. Otherwise, remove older or weaker points.</p>}</div>
        </div>
      </div>
    </Modal>
  )
}
