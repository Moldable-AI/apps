import {
  hostChatPresentationFromMessage,
  hostSurfaceOcclusionFromMessage,
  isSurfaceOccluded,
  sanitizeSurfaceId,
} from './web-surface'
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

describe('hostChatPresentationFromMessage', () => {
  it('reports whether expanded chat has native layering available', () => {
    expect(
      hostChatPresentationFromMessage({
        type: 'moldable:chat-state',
        expanded: true,
        minimized: false,
        nativeSurfaceLayered: true,
      }),
    ).toEqual({ expanded: true, nativeSurfaceLayered: true })
    expect(
      hostChatPresentationFromMessage({
        type: 'moldable:chat-state',
        expanded: false,
        minimized: true,
      }),
    ).toEqual({ expanded: false, nativeSurfaceLayered: false })
  })
})

describe('hostSurfaceOcclusionFromMessage', () => {
  it('preserves command-palette occlusion and ignores unrelated messages', () => {
    expect(
      hostSurfaceOcclusionFromMessage({
        type: 'moldable:host-overlay-changed',
        open: true,
      }),
    ).toBe(true)
    expect(
      hostSurfaceOcclusionFromMessage({
        type: 'moldable:chat-state',
        expanded: true,
      }),
    ).toBeNull()
    expect(hostSurfaceOcclusionFromMessage({ type: 'unrelated' })).toBeNull()
  })
})
