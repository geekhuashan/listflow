// @vitest-environment happy-dom
// The brand source and its components (OpenSpec change listflow-brand, design D2, D3).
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
    expect(brandSymbol(source, 'colour').viewBox).toBe('0 0 256 256')
  })

  const paths = (id: 'mono' | 'colour') => {
    const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${brandSymbol(source, id).body}</svg>`, 'image/svg+xml')
    return [...doc.querySelectorAll('path')]
  }

  it('draws the compact flow chevrons in two branded strokes', () => {
    const { body } = brandSymbol(source, 'mono')
    expect(body).toContain('stroke-width="2.05"')
    const [check, flow] = paths('mono')
    expect(check.getAttribute('stroke')).toBe('currentColor')
    expect(check.getAttribute('d')).toContain('M4.8 11.1')
    expect(flow.getAttribute('d')).toContain('M9.9 19.1')
    expect(flow.getAttribute('style')).toContain('#DC4C3E')
  })

  it('draws the full colour mark as white flow chevrons on the coral red squircle', () => {
    const { body } = brandSymbol(source, 'colour')
    expect(body).toContain('stop-color="#E65546"')
    expect(body).toContain('stop-color="#CF3E30"')
    expect(body).toContain('stroke="#FFFFFF"')
    expect(paths('colour').at(0)?.getAttribute('d')).toContain('M60 117')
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
    const { container } = await render(<BrandMark title="Listflow" variant="colour" size={32} />)
    const svg = container.querySelector('svg[role="img"]')!
    expect(svg.getAttribute('aria-label')).toBe('Listflow')
    expect(svg.getAttribute('data-brand-mark')).toBe('colour')
  })
})

describe('BrandWordmark', () => {
  it('is the text Listflow in the strong tone', async () => {
    const { container } = await render(<BrandWordmark />)
    expect(container.textContent).toBe('Listflow')
    expect(container.firstElementChild!.className).toContain('text-strong')
  })
})
