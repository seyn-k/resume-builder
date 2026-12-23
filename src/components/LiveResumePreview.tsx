import { ChevronDown, ChevronUp, Maximize2, Minus, Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Resume } from '../types'
import { PAPER, ResumePages, type PagesInfo } from './ResumePages'

export function LiveResumePreview({ resume, info, onInfo, onPick }: { resume: Resume; info: PagesInfo; onInfo: (i: PagesInfo) => void; onPick: (s: string, item?: string) => void }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(0), [zoom, setZoom] = useState<number | 'fit'>('fit'), [page, setPage] = useState(1)
  useLayoutEffect(() => { const el = box.current!, o = new ResizeObserver(() => setW(el.clientWidth)); o.observe(el); return () => o.disconnect() }, [])
  const paper = PAPER[resume.design.paper], fit = Math.min(1.15, Math.max(0.2, (w - (w < 640 ? 24 : 56)) / paper.w)), scale = zoom === 'fit' ? fit : zoom
  const slots = () => [...box.current!.querySelectorAll<HTMLElement>('.rs-slot')]
  const turn = (n: number) => slots()[n - 1]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  useEffect(() => { if (page > info.pages) setPage(info.pages) }, [info.pages, page])
  const step = (d: number) => setZoom(Math.min(2, Math.max(0.3, Math.round((scale + d) * 10) / 10)))
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#e9edea]">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-line bg-white px-2">
        <div className="flex items-center"><button className="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => turn(page - 1)}><ChevronUp size={18} /></button><button className="icon" aria-label="Next page" disabled={page >= info.pages} onClick={() => turn(page + 1)}><ChevronDown size={18} /></button><span className="ml-1 text-sm" role="status">Page {page} of {info.pages}</span></div>
        <div className="flex items-center"><button className="icon" aria-label="Zoom out" disabled={scale <= 0.3} onClick={() => step(-0.1)}><Minus size={18} /></button><span className="w-12 text-center text-sm tabular-nums">{Math.round(scale * 100)}%</span><button className="icon" aria-label="Zoom in" disabled={scale >= 2} onClick={() => step(0.1)}><Plus size={18} /></button><button className="icon" aria-label="Fit to width" aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}><Maximize2 size={16} /></button></div>
      </div>
      <div ref={box} data-lenis-prevent className="min-h-0 grow overflow-auto" tabIndex={0} aria-label="Resume preview" onScroll={(e) => { const top = e.currentTarget.getBoundingClientRect().top + 120; setPage(Math.max(1, slots().filter((s) => s.getBoundingClientRect().top < top).length)) }}>
        <div className="preview mx-auto w-max px-3 py-5 sm:px-7">{w > 0 && <ResumePages resume={resume} scale={scale} ghost onInfo={onInfo} onPick={onPick} />}</div>
      </div>
    </div>
  )
}
