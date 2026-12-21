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

  it('draws the compact task flow in two branded strokes', () => {
    const { body } = brandSymbol(source, 'mono')
    expect(body).toContain('stroke-width="1.6"')
    const [rows, completion] = paths('mono')
    expect(rows.getAttribute('stroke')).toBe('currentColor')
    expect(rows.getAttribute('d')).toContain('M3.8 6.1h10.5')
    expect(completion.getAttribute('d')).toContain('M18.4 13.8a4.2 4.2')
    expect(completion.getAttribute('style')).toContain('#14B8A6')
  })

  it('draws the full colour mark as blue rows flowing into a teal completion mark', () => {
    const { body } = brandSymbol(source, 'colour')
    expect(body).toContain('fill="#E0F2FE"')
    expect(body).toContain('stroke="#0369A1"')
    expect(body).toContain('stroke="#14B8A6"')
    expect(body).toContain('<circle cx="184" cy="190" r="34" fill="#0369A1"/>')
    expect(paths('colour').at(-1)?.getAttribute('stroke')).toBe('#FFFFFF')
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
