import { useMemo, useState } from 'react'
import { exampleResume, SHOWN_IN } from '../data/examples'
import { GROUPS, TEMPLATE_LIST, designFor, type Group, type Template } from '../data/templates'
import { toPrinted } from '../lib/model'
import type { Resume, TemplateKey } from '../types'
import { Thumb } from './ui'

function Tile({ t, own, on, onPick, verb }: { t: Template; own?: Resume; on: boolean; onPick: () => void; verb: string }) {
  const shown = useMemo(() => (own ? { ...own, design: designFor(t.key, own.design.paper) } : exampleResume(SHOWN_IN[t.key], t.key)), [own, t.key])
  return (
    <button type="button" aria-pressed={on} onClick={onPick} className={`group flex flex-col rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 hover:border-green ${on ? 'border-green bg-wash' : 'border-line bg-white'}`}>
      <Thumb resume={shown} />
      <span className="mt-3 text-[16px] font-bold">{t.name}</span><span className="text-[14px] text-soft">{t.note}</span><span className="mt-1 text-[13.5px]"><b className="font-semibold">Best for:</b> {t.best}</span>
      <span className="mt-2 text-sm font-semibold text-green">{on ? 'Selected' : verb}</span>
    </button>)
}
export function TemplateGallery({ resume, current, onPick, limit, verb = 'Use this template' }: { resume?: Resume; current?: TemplateKey; onPick: (k: TemplateKey) => void; limit?: number; verb?: string }) {
  const [g, setG] = useState<Group | 'all'>('all')
  // Someone with nothing written yet sees a finished example, not twelve empty pages.
  const own = resume && toPrinted(resume).blocks.length > 1 ? resume : undefined
  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Kind of template">{(['all', ...Object.keys(GROUPS)] as (Group | 'all')[]).map((k) => <button key={k} type="button" className="chip" aria-pressed={g === k} onClick={() => setG(k)}>{k === 'all' ? 'All' : GROUPS[k]}</button>)}</div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">{TEMPLATE_LIST.filter((t) => g === 'all' || t.group === g).slice(0, limit).map((t) => <Tile key={t.key} t={t} own={own} on={current === t.key} onPick={() => onPick(t.key)} verb={verb} />)}</div>
    </div>
  )
}
