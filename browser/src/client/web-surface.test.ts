import { isSurfaceOccluded, sanitizeSurfaceId } from './web-surface'
import { describe, expect, it } from 'vitest'

describe('sanitizeSurfaceId', () => {
  it('preserves valid ids and replaces unsupported characters', () => {
    expect(sanitizeSurfaceId('tab-ABC_123')).toBe('tab-ABC_123')
    expect(sanitizeSurfaceId('tab:news/today')).toBe('tab_news_today')
  })

  it('always returns a valid id no longer than 64 characters', () => {
    expect(sanitizeSurfaceId('')).toBe('tab')
    expect(sanitizeSurfaceId('x'.repeat(80))).toBe('x'.repeat(64))
  })
})

describe('isSurfaceOccluded', () => {
  it('is true while any content-overlapping overlay is open', () => {
    expect(
      isSurfaceOccluded({
        spaceEditorOpen: false,
        deleteSpaceOpen: false,
        createSpaceOpen: false,
        hostOverlayOpen: false,
      }),
    ).toBe(false)
    expect(
      isSurfaceOccluded({
        spaceEditorOpen: true,
        deleteSpaceOpen: false,
        createSpaceOpen: false,
        hostOverlayOpen: false,
      }),
    ).toBe(true)
    expect(
      isSurfaceOccluded({
        spaceEditorOpen: false,
        deleteSpaceOpen: true,
        createSpaceOpen: true,
        hostOverlayOpen: false,
      }),
    ).toBe(true)
    expect(
      isSurfaceOccluded({
        spaceEditorOpen: false,
        deleteSpaceOpen: false,
        createSpaceOpen: false,
        hostOverlayOpen: true,
      }),
    ).toBe(true)
  })
})
