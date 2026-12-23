import { AnimatePresence, motion } from 'motion/react'
import { HelpCircle, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { closeToast, useApp } from '../state/app'
import type { Resume } from '../types'
import { PAPER, ResumePages } from './ResumePages'

export const go = (path: string) => { location.hash = `#/${path}` }

export function Modal({ title, onClose, children, width = 520, foot }: { title: string; onClose: () => void; children: ReactNode; width?: number; foot?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId()
  useEffect(() => {
    const d = ref.current!, before = document.activeElement as HTMLElement | null
    d.showModal()
    document.body.style.overflow = 'hidden'
    return () => { d.close(); document.body.style.overflow = ''; before?.focus?.() }
  }, [])
  return (
    <dialog ref={ref} className="modal" aria-labelledby={id} style={{ '--w': `${width}px` } as never} onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => e.target === ref.current && onClose()}>
      <header className="flex items-center justify-between gap-3 pl-6 pr-3 pt-4 pb-2"><h2 id={id} className="text-xl font-bold">{title}</h2><button className="icon" aria-label="Close" onClick={onClose}><X size={20} /></button></header>
      <div className="overflow-y-auto px-6 pb-6 pt-1 grow">{children}</div>
      {foot && <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">{foot}</footer>}
    </dialog>
  )
}

export function Toasts() {
  const toasts = useApp((s) => s.toasts)
  return (
    <div className="fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 pointer-events-none md:bottom-6" role="status" aria-live="polite">
      <AnimatePresence>{toasts.map((t) => (
        <motion.div key={t.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} className={`pointer-events-auto flex max-w-lg items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-medium text-white shadow-xl ${t.bad ? 'bg-bad' : 'bg-ink'}`}>
          <span>{t.text}</span>
          {t.action && <button className="font-bold underline underline-offset-4" onClick={() => { t.action!.run(); closeToast(t.id) }}>{t.action.label}</button>}
          <button aria-label="Dismiss" className="-mr-1 p-1 opacity-80" onClick={() => closeToast(t.id)}><X size={16} /></button>
        </motion.div>))}
      </AnimatePresence>
    </div>
  )
}

export function Explain({ q, a, sample }: { q: string; a: string; sample: string }) {
  return (
    <details className="rounded-xl bg-wash px-4 py-3 text-[15px]">
      <summary className="flex items-center gap-2 font-semibold text-deep"><HelpCircle size={17} />{q}</summary>
      <p className="mt-2">{a}</p><p className="mt-2 text-soft"><b className="text-ink">Example:</b> {sample}</p>
    </details>
  )
}

/** A live, scaled-down first page. Drawn only once it scrolls into view. */
export function Thumb({ resume, className = '' }: { resume: Resume; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0), [seen, setSeen] = useState(false)
  const paper = PAPER[resume.design.paper]
  useLayoutEffect(() => {
    const el = ref.current!, size = new ResizeObserver(() => setW(el.clientWidth))
    size.observe(el)
    const eye = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), eye.disconnect()), { rootMargin: '300px' })
    eye.observe(el)
    return () => { size.disconnect(); eye.disconnect() }
  }, [])
  return <div ref={ref} className={`sheet ${className}`} style={{ aspectRatio: `${paper.w} / ${paper.h}` }} aria-hidden="true" inert>{seen && w > 0 ? <ResumePages resume={resume} scale={w / paper.w} firstOnly ghost /> : <div className="skeleton h-full" />}</div>
}

export function Confirm({ title, children, yes, onYes, onClose }: { title: string; children: ReactNode; yes: string; onYes: () => Promise<void> | void; onClose: () => void }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const run = async () => { setBusy(true); setErr(''); try { await onYes() } catch (e) { console.error(e); setErr('That did not work. Check your connection and try again.'); setBusy(false) } }
  return <Modal title={title} onClose={onClose} foot={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn border-bad bg-bad text-white hover:!bg-[#8b2720]" disabled={busy} onClick={run}>{busy ? 'Working...' : yes}</button></>}><div className="text-soft">{children}</div>{err && <p role="alert" className="mt-3 text-bad">{err}</p>}</Modal>
}
