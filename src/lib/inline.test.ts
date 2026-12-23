import { describe, expect, it } from 'vitest'
import { readSpot, writeSpot } from './inline'
import { newItem, newResume } from './make'
import { toEntry } from './model'

describe('typing on the page', () => {
  const make = () => {
    const r = newResume('college')
    r.data.basics.name = 'Asha'
    r.data.summary = 'One\n\nTwo'
    r.data.lists.projects = [newItem({ title: 'App', bullets: '- First\n\nSecond\nThird' })]
    return { r, id: r.data.lists.projects[0].id }
  }
  it('reads the same line the page shows', () => {
    const { r, id } = make(), shown = toEntry('projects', r.data.lists.projects![0]).bullets
    expect(shown.map((_, n) => readSpot(r, `bullet.projects.${id}.${n}`))).toEqual(shown)
    expect(readSpot(r, 'summary.1')).toBe('Two')
  })
  it('changes only the chosen text', () => {
    const { r, id } = make()
    writeSpot(r, `bullet.projects.${id}.1`, 'Changed\nhere ')
    writeSpot(r, `item.projects.${id}.title`, 'New app')
    writeSpot(r, 'basics.name', ' Meena ')
    writeSpot(r, 'summary.0', 'Uno')
    expect(toEntry('projects', r.data.lists.projects![0])).toMatchObject({ title: 'New app', bullets: ['First', 'Changed here', 'Third'] })
    expect([r.data.basics.name, r.data.summary]).toEqual(['Meena', 'Uno\n\nTwo'])
  })
  it('removes an emptied point and ignores one that is gone', () => {
    const { r, id } = make()
    writeSpot(r, `bullet.projects.${id}.0`, '')
    expect(toEntry('projects', r.data.lists.projects![0]).bullets).toEqual(['Second', 'Third'])
    writeSpot(r, `bullet.projects.${id}.9`, 'x')
    writeSpot(r, 'item.projects.nobody.title', 'x')
    expect(toEntry('projects', r.data.lists.projects![0]).bullets).toEqual(['Second', 'Third'])
  })
})
