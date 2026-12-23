import { ChevronDown, ChevronUp, Maximize2, Minus, Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Resume } from '../types'
import { PageTyping, type Typing } from './PageTyping'
import { PAPER, ResumePages, type PagesInfo } from './ResumePages'

export function LiveResumePreview({ resume, info, onInfo, onPick }: { resume: Resume; info: PagesInfo; onInfo: (i: PagesInfo) => void; onPick: (s: string, item?: string) => void }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(0), [zoom, setZoom] = useState<number | 'fit'>('fit'), [page, setPage] = useState(1)
  useLayoutEffect(() => { const el = box.current!, o = new ResizeObserver(() => setW(el.clientWidth)); o.observe(el); return () => o.disconnect() }, [])
  const paper = PAPER[resume.design.paper], fit = Math.min(1.15, Math.max(0.2, (w - (innerWidth < 640 ? 24 : 56)) / paper.w)), scale = zoom === 'fit' ? fit : zoom
  const slots = () => [...box.current!.querySelectorAll<HTMLElement>('.rs-slot')]
  const turn = (n: number) => slots()[n - 1]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  useEffect(() => { if (page > info.pages) setPage(info.pages) }, [info.pages, page])
  const step = (d: number) => setZoom(Math.min(2, Math.max(0.3, Math.round((scale + d) * 10) / 10)))
  const [typing, setTyping] = useState<Typing>()
  const type = (spot: string, el: HTMLElement, section: string, item?: string) => {
    const host = box.current!, at = el.getBoundingClientRect(), home = host.getBoundingClientRect(), css = getComputedStyle(el)
    // Text on a shrunken page is too small to type in, so the box never goes below 16 pixels.
    const size = Math.max(16, parseFloat(css.fontSize) * scale), pageEnd = el.closest('.rs-page')!.getBoundingClientRect().right
    const width = Math.min(host.clientWidth - 16, Math.max(280, Math.min(at.width + 40, pageEnd - at.left)))
    const left = Math.max(8, Math.min(at.left - home.left - 9, host.clientWidth - width - 8))
    setTyping({ spot, section, item, left: left + host.scrollLeft, top: at.top - home.top + host.scrollTop - 7, width, size, font: css.fontFamily, weight: css.fontWeight, line: 1.35 })
  }
  useEffect(() => setTyping(undefined), [scale, resume.id])
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#e9edea]">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-line bg-white px-2">
        <div className="flex items-center"><button className="icon" aria-label="Previous page" disabled={page <= 1} onClick={() => turn(page - 1)}><ChevronUp size={18} /></button><button className="icon" aria-label="Next page" disabled={page >= info.pages} onClick={() => turn(page + 1)}><ChevronDown size={18} /></button><span className="ml-1 text-sm" role="status">Page {page} of {info.pages}</span></div>
        <div className="flex items-center"><button className="icon" aria-label="Zoom out" disabled={scale <= 0.3} onClick={() => step(-0.1)}><Minus size={18} /></button><span className="w-12 text-center text-sm tabular-nums">{Math.round(scale * 100)}%</span><button className="icon" aria-label="Zoom in" disabled={scale >= 2} onClick={() => step(0.1)}><Plus size={18} /></button><button className="icon" aria-label="Fit to width" aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}><Maximize2 size={16} /></button></div>
      </div>
      <div ref={box} data-lenis-prevent className="relative min-h-0 grow overflow-auto [scrollbar-gutter:stable]" tabIndex={0} aria-label="Resume preview" onScroll={(e) => { const top = e.currentTarget.getBoundingClientRect().top + 120; setPage(Math.max(1, slots().filter((s) => s.getBoundingClientRect().top < top).length)) }}>
        <p className="pt-3 text-center text-[13.5px] text-[#4b5551]">Click or tap any text on the page to change it</p>
        <div className="preview mx-auto w-max px-3 pb-5 pt-3 sm:px-7">{w > 0 && <ResumePages resume={resume} scale={scale} ghost onInfo={onInfo} onPick={onPick} onType={type} />}</div>
        {typing && <PageTyping key={typing.spot} at={typing} onClose={() => setTyping(undefined)} onForm={() => onPick(typing.section, typing.item)} />}
      </div>
    </div>
  )
}
