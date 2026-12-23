export interface Piece { height: number; lead: number; keep?: boolean; newPage?: boolean }

/**
 * Shares pieces out over pages. `lead` is the space above a piece, dropped at the top of a page.
 * A piece marked `keep` stays with the one after it, so a heading is never left alone at the bottom.
 */
export function paginate(pieces: Piece[], room: (page: number) => number): number[][] {
  const pages: number[][] = [[]]
  let used = 0
  const start = () => { pages.push([]); used = 0 }
  const cost = (i: number, top: boolean) => pieces[i].height + (top ? 0 : pieces[i].lead)
  for (let i = 0; i < pieces.length;) {
    let end = i
    while (pieces[end].keep && end + 1 < pieces.length && !pieces[end + 1].newPage) end++
    const left = () => room(pages.length - 1) - used
    const chain = (top: boolean) => { let h = 0; for (let k = i; k <= end; k++) h += cost(k, top && k === i); return h }
    const top = !pages.at(-1)!.length
    if (!top && pieces[i].newPage) start()
    else if (!top && chain(false) > left() + 0.5) {
      // A group taller than a whole page is allowed to split; anything else moves over complete.
      if (chain(true) <= room(pages.length) || cost(i, false) > left()) start()
    }
    const fits = chain(!pages.at(-1)!.length) <= left() + 0.5
    if (!fits) end = i
    for (let k = i; k <= end; k++) {
      const first = !pages.at(-1)!.length
      if (!first && cost(k, false) > left() + 0.5) start()
      used += cost(k, !pages.at(-1)!.length)
      pages.at(-1)!.push(k)
    }
    i = end + 1
  }
  return pages
}
