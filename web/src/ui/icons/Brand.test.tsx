// @vitest-environment happy-dom
// The brand source and its components (OpenSpec change sidebar-v2, design D2, D3).
import { describe, expect, it } from 'vitest'
import source from './brand.svg?raw'
import { BrandMark, BrandWordmark, brandSymbol } from './Brand'
import { render } from '../test-utils'

describe('brand.svg', () => {
  it('stays under 2 KB with the licence note', () => {
    expect(new TextEncoder().encode(source).length).toBeLessThan(2048)
    expect(source).toContain('AGPL-3.0')
  })

  it('holds the mono and colour symbols and no text', () => {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml')
    expect([...doc.querySelectorAll('symbol')].map((s) => s.id)).toEqual(['mono', 'colour'])
    expect(doc.querySelector('text')).toBeNull()
    expect(brandSymbol(source, 'mono').viewBox).toBe('0 0 24 24')
    expect(brandSymbol(source, 'colour').viewBox).toBe('0 0 64 64')
  })

  // The task-list mark (OpenSpec change todogarden-todoist-1-1, design D5).
  const LIST = 'M6 3.5h12a2.5 2.5 0 0 1 2.5 2.5v12a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5ZM6.2 5.9H9v2.8H6.2zM10.7 7.3h6.7M6.5 10.6h2.6v2.6H6.5zM10.5 11.9h6.9M6.5 15h2.6v2.6H6.5zM10.5 16.3h6.9'
  const CHECK = 'm6.75 7.3 .8 .8 2 -2.2'
  const paths = (id: 'mono' | 'colour') => {
    const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${brandSymbol(source, id).body}</svg>`, 'image/svg+xml')
    return [...doc.querySelectorAll('path')]
  }

  it('draws the mono task list in the text colour and the check in the accent', () => {
    const { body } = brandSymbol(source, 'mono')
    expect(body).toContain('stroke-width="1.8"')
    const [tray, tick] = paths('mono')
    expect(tray.getAttribute('d')).toBe(LIST)
    expect(tray.getAttribute('stroke')).toBe('currentColor')
    expect(tick.getAttribute('d')).toBe(CHECK)
    expect(tick.getAttribute('style')).toContain('var(--ot-accent-text')
  })

  it('draws the colour mark as a white task list and a coral check, centred on the slate square', () => {
    const { body } = brandSymbol(source, 'colour')
    expect(body).toContain('fill="#111827"')
    expect(body).toContain('transform="translate(8 8) scale(2)"')
    const [tray, tick] = paths('colour')
    expect([tray.getAttribute('d'), tray.getAttribute('stroke')]).toEqual([LIST, '#ffffff'])
    expect([tick.getAttribute('d'), tick.getAttribute('stroke')]).toEqual([CHECK, '#e76750'])
  })
})

describe('BrandMark', () => {
  it('inherits the parent colour and is hidden when decorative', async () => {
    const { container } = await render(<span className="text-muted"><BrandMark size={16} /></span>)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('width')).toBe('16')
    expect(svg.querySelector('[stroke="currentColor"]')).not.toBeNull()
  })

  it('is named by its title', async () => {
    const { container } = await render(<BrandMark title="TodoGarden" variant="colour" size={32} />)
    const svg = container.querySelector('svg[role="img"]')!
    expect(svg.getAttribute('aria-label')).toBe('TodoGarden')
    expect(svg.getAttribute('data-brand-mark')).toBe('colour')
  })
})

describe('BrandWordmark', () => {
  it('is the text TodoGarden in the strong tone', async () => {
    const { container } = await render(<BrandWordmark />)
    expect(container.textContent).toBe('TodoGarden')
    expect(container.firstElementChild!.className).toContain('text-strong')
  })
})
