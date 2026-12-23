import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { FONTS, TEMPLATES } from '../data/templates'
import { tint } from '../lib/colour'
import { toPrinted, type Block, type Contact, type Entry, type Printed } from '../lib/model'
import { paginate, type Piece } from '../lib/paginate'
import type { Resume, SectionKey } from '../types'

const MM = 96 / 25.4
export const PAPER = { a4: { w: 210 * MM, h: 297 * MM, label: 'A4' }, letter: { w: 816, h: 1056, label: 'Letter' } }
const SIDE: SectionKey[] = ['skills', 'languages', 'hobbies']

export interface PagesInfo { pages: number; tooTall: boolean }
interface Part extends Omit<Piece, 'height'> { key: string; section?: SectionKey; item?: string; node: ReactNode }
export interface PagesProps {
  resume: Resume
  scale?: number
  firstOnly?: boolean
  /** Shows soft placeholders for a missing name. Never used for downloads. */
  ghost?: boolean
  onInfo?: (i: PagesInfo) => void
  onPick?: (section: string, item?: string) => void
  /** Asked when the clicked words can be typed over where they are. */
  onType?: (spot: string, el: HTMLElement, section: string, item?: string) => void
}

const Links = ({ list }: { list: { text: string; href: string }[] }) => <div className="rs-links">{list.map((l) => <a key={l.href} href={l.href}>{l.text}</a>)}</div>
const contactLine = (c: Contact) => { const spot = c.kind === 'place' ? undefined : `basics.${c.kind}`; return c.href ? <a href={c.href} data-edit={spot}>{c.text}</a> : <span data-edit={spot}>{c.text}</span> }
const Title = ({ e, list, fallback }: { e: Entry; list: string; fallback: string }) => (e.titleParts ? <>{e.titleParts.parts.map((x, i) => <span key={x.field}>{i > 0 && e.titleParts!.by}<span data-edit={`item.${list}.${e.id}.${x.field}`}>{x.text}</span></span>)}</> : <>{e.title || fallback}</>)

function sectionParts(b: Block, gap: number, chips: boolean, caps: boolean, together: boolean, spaced: boolean): Part[] {
  const head: Part = { key: b.key, section: b.key, lead: gap, keep: true, newPage: b.newPage, node: <h2 className="rs-h" data-long={b.title.length > 12 || undefined}><span>{caps || spaced ? b.title.toUpperCase() : b.title}</span></h2> }
  const tags = (items: string[]) => (chips ? <div className="rs-chips">{items.map((s) => <span key={s}>{s}</span>)}</div> : <p>{items.join(', ')}</p>)
  if (b.type === 'text') return [head, ...b.paragraphs.map((p, i): Part => ({ key: `${b.key}-${i}`, section: b.key, lead: i ? 4 : 0, node: <p data-edit={b.key === 'summary' ? `summary.${i}` : undefined}>{p}</p> }))]
  if (b.type === 'tags') return [head, { key: `${b.key}-all`, section: b.key, lead: 0, node: tags(b.items) }]
  if (b.type === 'skills') return [head, ...b.groups.map((g, i): Part => ({ key: `${b.key}-${g.label}`, section: b.key, lead: i ? (chips ? 7 : 2) : 0, node: chips ? <div><div className="rs-strong">{g.label}</div>{tags(g.items)}</div> : <p><b>{g.label}:</b> {g.items.join(', ')}</p> }))]
  return [head, ...b.entries.flatMap((e, n) => {
    const rest: ReactNode[] = [...e.notes.map((t) => <p>{t}</p>), ...e.bullets.map((t, i) => <div className="rs-li"><span>•</span><span data-edit={`bullet.${b.key}.${e.id}.${i}`}>{t}</span></div>), ...(e.links.length ? [<Links list={e.links} />] : [])]
    const second = [e.org, e.place].filter(Boolean).join(' · ')
    const parts: Part[] = [{
      key: e.id, section: b.key, item: e.id, lead: n ? gap * 0.6 : 0, keep: rest.length > 0,
      node: <div><div className="rs-row"><h3><Title e={e} list={b.key} fallback={second} /></h3>{e.dates && <span className="rs-date">{e.dates}</span>}</div>{e.title && second && <div className="rs-org">{e.org && <span data-edit={e.boxes.org && `item.${b.key}.${e.id}.${e.boxes.org}`}>{e.org}</span>}{e.org && e.place && ' · '}{e.place && <span data-edit={e.boxes.place && `item.${b.key}.${e.id}.${e.boxes.place}`}>{e.place}</span>}</div>}</div>,
    }]
    rest.forEach((node, i) => parts.push({ key: `${e.id}-${i}`, section: b.key, item: e.id, lead: 1.5, keep: together ? i < rest.length - 1 : i === rest.length - 2, node }))
    return parts
  })]
}

function Header({ p, kind, caps, compact, ghost }: { p: Printed; kind: string; caps: boolean; compact: boolean; ghost?: boolean }) {
  const name = p.name || (ghost ? 'Your Name' : '')
  return (
    <header className="rs-head" data-kind={kind} data-section="basics">
      {p.photo && !compact && <img className="rs-photo" src={p.photo} alt="" />}
      <div className="rs-who">
        {name && <h1 data-ghost={!p.name || undefined} data-edit="basics.name">{caps ? name.toUpperCase() : name}</h1>}
        {p.headline && <div className="rs-headline" data-edit="basics.headline">{p.headline}</div>}
        {!compact && p.contacts.length > 0 && <div className="rs-contacts">{p.contacts.map((c, i) => <span key={c.kind} className="rs-contact">{contactLine(c)}{i < p.contacts.length - 1 && <span className="rs-sep">{' | '}</span>}</span>)}</div>}
      </div>
    </header>
  )
}

/** Real pages at real size. The PDF is traced from exactly these, so what you see is what you download. */
export function ResumePages({ resume, scale = 1, firstOnly, ghost, onInfo, onPick, onType }: PagesProps) {
  const { design: d } = resume
  const t = TEMPLATES[d.template]
  const paper = PAPER[d.paper]
  const m = d.margin * MM
  const sided = d.layout !== 'single'
  const bleed = !sided && (t.header === 'band' || t.header === 'tint')
  const p = useMemo(() => toPrinted(resume), [resume])

  const sideW = paper.w * 0.33
  const box = sided
    ? { side: { x: d.layout === 'left' ? m : paper.w - sideW + m * 0.7, w: sideW - m * 1.7 }, main: { x: d.layout === 'left' ? sideW + m * 0.8 : m, w: paper.w - sideW - m * 1.8 } }
    : { side: { x: 0, w: 0 }, main: { x: m, w: paper.w - 2 * m } }

  const { main, side } = useMemo(() => {
    const parts = (b: Block) => sectionParts(b, d.gap, t.chips, t.caps, d.together, !!t.small)
    if (!sided) return { main: p.blocks.flatMap(parts), side: [] as Part[] }
    const about: Part[] = []
    if (p.photo) about.push({ key: 'photo', section: undefined, lead: 0, node: <img className="rs-photo rs-photo-side" src={p.photo} alt="" /> })
    if (p.contacts.length) about.push({ key: 'contact', lead: d.gap, keep: true, node: <h2 className="rs-h"><span>{t.caps || t.small ? 'CONTACT' : 'Contact'}</span></h2> }, { key: 'contacts', lead: 0, node: <div className="rs-stack">{p.contacts.map((c) => <div key={c.kind}>{contactLine(c)}</div>)}</div> })
    return { main: p.blocks.filter((b) => !SIDE.includes(b.key)).flatMap(parts), side: [...about, ...p.blocks.filter((b) => SIDE.includes(b.key)).flatMap(parts)] }
  }, [p, d.gap, d.together, t, sided])

  const measure = useRef<HTMLDivElement>(null)
  const [split, setSplit] = useState<{ main: number[][]; side: number[][]; head: number; tooTall: boolean; for: unknown } | null>(null)
  const [fonts, setFonts] = useState(0)
  const info = useRef(onInfo)
  info.current = onInfo

  useLayoutEffect(() => {
    // Measured again once the letters arrive, since they change every line.
    let live = true
    const css = FONTS[d.font].css
    void Promise.all([document.fonts.load(`400 14px ${css}`), document.fonts.load(`700 14px ${css}`), document.fonts.load(`400 14px ${css}`, '₹')]).then(() => live && setFonts((n) => n + 1), () => {})
    return () => { live = false }
  }, [d.font])

  useLayoutEffect(() => {
    const host = measure.current!
    const zoom = host.getBoundingClientRect().width / host.offsetWidth || 1
    const tall = (el: Element) => el.getBoundingClientRect().height / zoom
    const heights = (col: string) => [...host.querySelectorAll(`[data-col="${col}"] > div`)].map(tall)
    const head = tall(host.querySelector('.rs-head')!) + d.gap * (bleed ? 1.1 : 0.65)
    const mh = heights('main'), sh = heights('side')
    const full = paper.h - 2 * m
    const room = (page: number) => (page ? full : bleed ? paper.h - m - head : full - head)
    const next = { main: paginate(main.map((x, i) => ({ ...x, height: mh[i] })), room), side: paginate(side.map((x, i) => ({ ...x, height: sh[i] })), () => full), head, tooTall: [...mh, ...sh].some((h) => h > full), for: p }
    setSplit(next)
    info.current?.({ pages: Math.max(next.main.length, next.side.length), tooTall: next.tooTall })
  }, [main, side, d, fonts, p, paper, m, bleed, sided])

  const style = {
    '--rs-font': `${FONTS[d.font].css}, 'Segoe UI', sans-serif`, '--rs-accent': d.accent, '--rs-wash': tint(d.accent, 0.09), '--rs-rule': tint(d.accent, 0.35),
    fontSize: `${(d.size * 4) / 3}px`, lineHeight: d.line,
  } as CSSProperties
  const header = <Header p={p} kind={sided ? 'left' : t.header} caps={t.caps} compact={sided} ghost={ghost} />
  const count = split ? Math.max(split.main.length, split.side.length) : 1
  const draw = (parts: Part[], ids: number[] = []) => ids.filter((i) => parts[i]).map((i, n) => <div key={parts[i].key} data-section={parts[i].section ?? 'basics'} data-item={parts[i].item} data-in={parts[i].item && ''} style={{ paddingTop: n ? parts[i].lead : 0 }}>{parts[i].node}</div>)
  const pick = onPick && ((e: React.MouseEvent) => {
    e.preventDefault()
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-section]')
    const words = (e.target as HTMLElement).closest<HTMLElement>('[data-edit]')
    if (el && words && onType) onType(words.dataset.edit!, words, el.dataset.section!, el.dataset.item)
    else if (el) onPick(el.dataset.section!, el.dataset.item)
  })

  return (
    <div className="rs" style={style} data-heading={d.heading} data-small={t.small || undefined} data-margin={sided ? undefined : t.margin} data-ready={split?.for === p && fonts > 0 ? 'yes' : undefined} data-pick={onPick ? '' : undefined}>
      <div className="rs-measure" ref={measure} aria-hidden="true" style={{ width: paper.w }}>
        <div style={{ width: bleed ? paper.w : box.main.w, padding: 0 }}><BleedPad on={bleed} m={m}>{header}</BleedPad></div>
        <div data-col="main" style={{ width: box.main.w }}>{main.map((x) => <div key={x.key} data-in={x.item && ''}>{x.node}</div>)}</div>
        <div data-col="side" style={{ width: box.side.w }}>{side.map((x) => <div key={x.key}>{x.node}</div>)}</div>
      </div>
      {Array.from({ length: firstOnly ? 1 : count }, (_, n) => (
        <div key={n} className="rs-slot" style={{ width: paper.w * scale, height: paper.h * scale }}>
          <article className="rs-page" aria-label={`Page ${n + 1}`} style={{ width: paper.w, height: paper.h, transform: scale === 1 ? undefined : `scale(${scale})` }} onClick={pick}>
            {sided && <div className="rs-side" style={{ left: d.layout === 'left' ? 0 : paper.w - sideW, width: sideW }} />}
            {n === 0 && <div className="rs-col" style={{ left: bleed ? 0 : box.main.x, top: bleed ? 0 : m, width: bleed ? paper.w : box.main.w }}><BleedPad on={bleed} m={m}>{header}</BleedPad></div>}
            {sided && <div className="rs-col" style={{ left: box.side.x, top: m, width: box.side.w }}>{draw(side, split?.side[n])}</div>}
            <div className="rs-col" style={{ left: box.main.x, top: n ? m : (bleed ? 0 : m) + (split?.head ?? 0), width: box.main.w }}>{draw(main, split?.main[n])}</div>
          </article>
        </div>
      ))}
    </div>
  )
}
const BleedPad = ({ on, m, children }: { on: boolean; m: number; children: ReactNode }) => <div style={on ? ({ '--rs-pad': `${m}px` } as CSSProperties) : undefined}>{children}</div>
