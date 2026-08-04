import { normalizeNavigationInput, requireHttpUrl } from './url'
import { describe, expect, it } from 'vitest'

describe('URL hygiene', () => {
  it('normalizes absolute URLs and removes fragments', () => {
    expect(requireHttpUrl(' https://Example.com/path#section ')).toBe(
      'https://example.com/path',
    )
  })

  it('adds https to bare domains', () => {
    expect(normalizeNavigationInput('example.com/docs')).toBe(
      'https://example.com/docs',
    )
  })

  it('turns non-URL text into a Google search', () => {
    expect(normalizeNavigationInput('calm browser design')).toBe(
      'https://www.google.com/search?q=calm%20browser%20design',
    )
  })

  it.each([
    'javascript:alert(1)',
    'file:///etc/passwd',
    'data:text/plain,hello',
    'chrome://settings',
  ])('rejects unsafe schemes: %s', (value) => {
    expect(() => normalizeNavigationInput(value)).toThrow(
      'Only http and https URLs are supported.',
    )
  })
})
