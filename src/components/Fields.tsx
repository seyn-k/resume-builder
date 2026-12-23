import { ArrowDown, ArrowUp, Check, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { Field } from '../data/sections'
import { aiBuilt, helpWrite, type Help } from '../cloud/ai'
import { useAccount } from '../cloud/account'
import { STRONG, WEAK, weaknesses, type Mode } from '../lib/writer'

export function Labelled({ label, hint, tag, error, children, wide }: { label: string; hint?: string; tag?: string; error?: string; wide?: boolean; children: (id: string, described?: string) => ReactNode }) {
  const id = useId(), below = error ?? hint
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label htmlFor={id} className="mb-1.5 flex items-baseline justify-between gap-2 text-[15px] font-semibold">{label}{tag && <span className="text-[13px] font-medium text-soft">{tag}</span>}</label>
      {children(id, below ? `${id}-h` : undefined)}
      {below && <p id={`${id}-h`} className={`mt-1 text-[13.5px] ${error ? 'text-bad' : 'text-soft'}`}>{below}</p>}
    </div>
  )
}

export function TextInput({ label, value, onChange, example, hint, tag, type = 'text', wide, check, name, auto }: { label: string; value: string; onChange: (v: string) => void; example?: string; hint?: string; tag?: string; type?: string; wide?: boolean; check?: (v: string) => string | undefined; name?: string; auto?: string }) {
  const [left, setLeft] = useState(false)
  const error = left && value.trim() ? check?.(value.trim()) : undefined
  return <Labelled label={label} hint={hint} tag={tag} error={error} wide={wide}>{(id, d) => <input id={id} className="field" type={type} name={name} value={value} autoComplete={auto ?? 'off'} placeholder={example && `e.g. ${example}`} aria-describedby={d} aria-invalid={!!error || undefined} maxLength={300} onBlur={() => setLeft(true)} onChange={(e) => { setLeft(false); onChange(e.target.value) }} />}</Labelled>
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export function DateInput({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [y = '', m = ''] = value.split('-'), now = new Date().getFullYear()
  return (
    <fieldset disabled={disabled} className={disabled ? 'opacity-45' : ''}>
      <legend className="mb-1.5 text-[15px] font-semibold">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        <select className="field" aria-label={`${label}: year`} value={y} onChange={(e) => onChange(e.target.value ? (m ? `${e.target.value}-${m}` : e.target.value) : '')}><option value="">Year</option>{Array.from({ length: 70 }, (_, i) => String(now + 8 - i)).map((n) => <option key={n}>{n}</option>)}</select>
        <select className="field" aria-label={`${label}: month`} value={m} disabled={!y} onChange={(e) => onChange(e.target.value ? `${y}-${e.target.value}` : y)}><option value="">Month</option>{MONTHS.map((n, i) => <option key={n} value={String(i + 1).padStart(2, '0')}>{n}</option>)}</select>
      </div>
    </fieldset>
  )
}

const MODES: { key: Mode; label: string }[] = [{ key: 'improve', label: 'Improve Writing' }, { key: 'professional', label: 'Make It Professional' }, { key: 'concise', label: 'Make It Concise' }, { key: 'alternatives', label: 'Generate Alternatives' }]
/** Suggestions for one piece of text. Nothing changes until the person picks one. */
export function WritingAssistant({ text, onUse, onClose }: { text: string; onUse: (t: string) => void; onClose?: () => void }) {
  const [mode, setMode] = useState<Mode>(), [help, setHelp] = useState<Help>(), [busy, setBusy] = useState(false)
  const turn = useRef(0), user = useAccount((s) => s.user)
  const ask = async (m: Mode) => {
    const mine = ++turn.current
    setMode(m); setBusy(true)
    const h = await helpWrite(text, m)
    if (mine === turn.current) { setHelp(h); setBusy(false) }
  }
  useEffect(() => { void ask('professional'); return () => { turn.current++ } }, []) // eslint-disable-line
  return (
    <div className="rounded-xl border border-[#c4ddd5] bg-wash p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">{MODES.map((m) => <button key={m.key} type="button" className="chip" aria-pressed={mode === m.key} onClick={() => void ask(m.key)}>{m.label}</button>)}</div>
        {onClose && <button type="button" className="icon -mr-1 -mt-1" aria-label="Close suggestions" onClick={onClose}><X size={17} /></button>}
      </div>
      <div className="mt-3 grid gap-2" aria-live="polite">
        {busy ? [0, 1].map((i) => <div key={i} className="skeleton h-12 rounded-lg" />) : !text.trim() ? <p className="text-[15px]">Write a few plain words first, then we can help.</p>
          : help?.list.length ? help.list.map((s) => <button type="button" key={s} className="group flex items-center justify-between gap-3 rounded-lg border border-line bg-white px-3 py-2.5 text-left text-[15px] hover:border-green" onClick={() => onUse(s)}><span>{s}</span><span className="shrink-0 text-sm font-semibold text-green">Use this</span></button>)
            : <p className="text-[15px]">This already reads well. {mode !== 'alternatives' && 'Try "Generate Alternatives" for other wording.'}</p>}
      </div>
      <p className="mt-2.5 text-[13px] text-soft">{help?.note ? `${help.note} ` : ''}{help?.from === 'ai' ? 'Written by AI. ' : aiBuilt && !user ? 'Sign in to use the AI writer. ' : ''}We only reword what you wrote. Check it is true before you use it.</p>
      <details className="mt-1 text-[13px] text-soft"><summary className="font-semibold">Strong first words</summary><p className="mt-1">{STRONG.join(', ')}</p></details>
    </div>
  )
}

function Auto({ value, onChange, onKeyDown, id, label, described, focus }: { value: string; onChange: (v: string) => void; onKeyDown?: (e: KeyboardEvent<HTMLTextAreaElement>) => void; id?: string; label?: string; described?: string; focus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { const t = ref.current!; t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px` }, [value])
  useEffect(() => { if (focus) ref.current?.focus() }, [focus])
  return <textarea ref={ref} id={id} rows={1} className="field !resize-none overflow-hidden" aria-label={label} aria-describedby={described} value={value} maxLength={1200} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} />
}

export function BulletEditor({ label, value, onChange, hint, example }: { label: string; value: string; onChange: (v: string) => void; hint?: string; example?: string }) {
  const rows = value.split('\n'), id = useId()
  const [helping, setHelping] = useState<number>(), [focus, setFocus] = useState<number>()
  const put = (next: string[]) => onChange(next.join('\n'))
  const swap = (i: number, j: number) => { const n = [...rows]; [n[i], n[j]] = [n[j], n[i]]; put(n) }
  return (
    <div className="sm:col-span-2" role="group" aria-labelledby={id}>
      <div id={id} className="text-[15px] font-semibold">{label}</div>
      {hint && <p className="text-[13.5px] text-soft">{hint} {example && <>For example: "{example}"</>}</p>}
      <ul className="mt-2 grid gap-2.5">
        {rows.map((r, i) => {
          const weak = r.trim() ? weaknesses(r)[0] : undefined
          return (
            <li key={i}>
              <div className="flex items-start gap-1">
                <div className="grow"><Auto value={r} label={`${label} ${i + 1}`} described={weak && `${id}-${i}`} focus={focus === i} onChange={(v) => put(rows.flatMap((x, j) => (j === i ? v.split('\n') : [x])))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); const at = e.currentTarget.selectionStart; put([...rows.slice(0, i), r.slice(0, at).trimEnd(), r.slice(at).trimStart(), ...rows.slice(i + 1)]); setFocus(i + 1) }
                    if (e.key === 'Backspace' && !r && rows.length > 1) { e.preventDefault(); put(rows.filter((_, j) => j !== i)); setFocus(Math.max(0, i - 1)) }
                  }} /></div>
                {rows.length > 1 && <div className="flex max-sm:flex-col"><button type="button" className="icon max-sm:!h-7" aria-label={`Move point ${i + 1} up`} disabled={!i} onClick={() => swap(i, i - 1)}><ArrowUp size={16} /></button><button type="button" className="icon max-sm:!h-7" aria-label={`Move point ${i + 1} down`} disabled={i === rows.length - 1} onClick={() => swap(i, i + 1)}><ArrowDown size={16} /></button></div>}
                {(rows.length > 1 || r) && <button type="button" className="icon" aria-label={`Delete point ${i + 1}`} onClick={() => { setHelping(undefined); put(rows.filter((_, j) => j !== i)) }}><Trash2 size={16} /></button>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]">
                {r.trim() && <button type="button" className="inline-flex min-h-8 items-center gap-1.5 font-semibold text-green" aria-expanded={helping === i} onClick={() => setHelping(helping === i ? undefined : i)}><Sparkles size={15} />Help me write this</button>}
                {weak && <span id={`${id}-${i}`} className="text-warn">{WEAK[weak]}</span>}
              </div>
              {helping === i && <div className="mt-1"><WritingAssistant key={r} text={r} onClose={() => setHelping(undefined)} onUse={(t) => { put(rows.map((x, j) => (j === i ? t : x))); setHelping(undefined) }} /></div>}
            </li>)
        })}
      </ul>
      <button type="button" className="btn btn-small mt-2" onClick={() => { put([...rows, '']); setFocus(rows.length) }}><Plus size={16} />Add another point</button>
    </div>
  )
}
export function LongText({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return <Labelled label={label} hint={hint} wide>{(id, d) => <Auto id={id} described={d} value={value} onChange={onChange} />}</Labelled>
}

export function ConfigField({ f, value, onChange, off }: { f: Field; value: string; onChange: (v: string) => void; off?: boolean }) {
  if (f.type === 'date') return <DateInput label={f.label} value={value} onChange={onChange} disabled={off} />
  if (f.type === 'bullets') return <BulletEditor label={f.label} value={value} onChange={onChange} hint={f.hint} example={f.example} />
  if (f.type === 'check') return <button type="button" role="checkbox" aria-checked={!!value} className="flex min-h-10 items-center gap-2.5 text-[15px] font-medium sm:col-span-2" onClick={() => onChange(value ? '' : 'yes')}><span className={`grid h-5 w-5 place-items-center rounded-md border ${value ? 'border-green bg-green text-white' : 'border-[#9aa5a0] bg-white'}`}>{value && <Check size={14} strokeWidth={3} />}</span>{f.label}</button>
  if (f.type === 'select') return <Labelled label={f.label}>{(id) => <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}><option value="">Choose one</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>}</Labelled>
  return <TextInput label={f.label} value={value} onChange={onChange} example={f.example} hint={f.hint} wide={f.wide} type={f.type === 'url' ? 'url' : 'text'} check={f.type === 'url' ? checkLink : undefined} />
}
export const checkLink = (v: string) => (/^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#]\S*)?$/i.test(v) ? undefined : 'This does not look like a web address. Try something like example.com/name.')
export const checkEmail = (v: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? undefined : 'Check this email. It should look like name@example.com.')
export const checkPhone = (v: string) => (v.replace(/\D/g, '').length >= 7 && /^[+\d\s().-]+$/.test(v) ? undefined : 'Check this number. Use digits, with + and the country code.')
