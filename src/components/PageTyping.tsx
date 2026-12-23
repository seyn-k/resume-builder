import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { readSpot, writeSpot, type Spot } from '../lib/inline'
import { edit, useApp } from '../state/app'

export interface Typing { spot: Spot; left: number; top: number; width: number; size: number; font: string; weight: string; line: number; section: string; item?: string }

/** A text box laid over the clicked words. Leaving it keeps the change; Escape drops it. */
export function PageTyping({ at, onClose, onForm }: { at: Typing; onClose: () => void; onForm: () => void }) {
  const [text, setText] = useState(() => readSpot(useApp.getState().open!, at.spot))
  const ref = useRef<HTMLTextAreaElement>(null), latest = useRef(text), done = useRef(false)
  latest.current = text
  const keep = () => {
    if (done.current) return
    done.current = true
    const r = useApp.getState().open
    if (r && latest.current.trim() !== readSpot(r, at.spot).trim()) edit((x) => writeSpot(x, at.spot, latest.current))
  }
  const finish = () => { keep(); onClose() }
  useEffect(() => {
    const t = ref.current!
    t.focus({ preventScroll: true })
    t.setSelectionRange(t.value.length, t.value.length)
    // Runs before the page saves itself, so closing the tab mid-word loses nothing.
    addEventListener('pagehide', keep, true)
    return () => removeEventListener('pagehide', keep, true)
  }, []) // eslint-disable-line
  useLayoutEffect(() => { const t = ref.current!; t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px` }, [text])
  const hold = (e: React.PointerEvent) => e.preventDefault()
  return (
    <div className="absolute z-10 rounded-lg bg-white shadow-xl ring-2 ring-green" style={{ left: at.left, top: at.top, width: at.width }} onClick={(e) => e.stopPropagation()}>
      <textarea ref={ref} rows={1} aria-label="Edit this text" value={text} maxLength={1200} className="block w-full resize-none overflow-hidden bg-transparent px-2 py-1.5 outline-none" style={{ fontFamily: at.font, fontSize: at.size, fontWeight: at.weight, lineHeight: at.line }}
        onChange={(e) => setText(e.target.value)} onBlur={finish}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); finish() } else if (e.key === 'Escape') { e.stopPropagation(); done.current = true; onClose() } }} />
      <div className="flex items-center justify-between border-t border-line px-1.5 py-1 text-[13.5px] font-semibold text-green">
        <button type="button" className="min-h-9 px-2" onPointerDown={hold} onMouseDown={(e) => e.preventDefault()} onClick={() => { finish(); onForm() }}>More options</button>
        <button type="button" className="min-h-9 px-2" onPointerDown={hold} onMouseDown={(e) => e.preventDefault()} onClick={finish}>Done</button>
      </div>
    </div>
  )
}
