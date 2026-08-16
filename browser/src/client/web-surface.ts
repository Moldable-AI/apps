export type SurfaceOcclusionState = {
  spaceEditorOpen: boolean
  deleteSpaceOpen: boolean
  createSpaceOpen: boolean
  hostOverlayOpen: boolean
}

/** Native child webviews must still hide for host overlays that cannot layer. */
export function hostSurfaceOcclusionFromMessage(data: unknown): boolean | null {
  if (typeof data !== 'object' || data === null) return null
  const message = data as { type?: unknown; open?: unknown }
  if (message.type === 'moldable:host-overlay-changed') {
    return message.open === true
  }
  return null
}

export type HostChatPresentation = {
  expanded: boolean
  nativeSurfaceLayered: boolean
}

/** Chat keeps a hide-the-page fallback until native sibling reordering succeeds. */
export function hostChatPresentationFromMessage(
  data: unknown,
): HostChatPresentation | null {
  if (typeof data !== 'object' || data === null) return null
  const message = data as {
    type?: unknown
    expanded?: unknown
    nativeSurfaceLayered?: unknown
  }
  if (message.type === 'moldable:chat-state') {
    return {
      expanded: message.expanded === true,
      nativeSurfaceLayered: message.nativeSurfaceLayered === true,
    }
  }
  return null
}

export function isSurfaceOccluded(state: SurfaceOcclusionState) {
  return (
    state.spaceEditorOpen ||
    state.deleteSpaceOpen ||
    state.createSpaceOpen ||
    state.hostOverlayOpen
  )
}

export function sanitizeSurfaceId(tabId: string) {
  const sanitized = tabId.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 64)
  return sanitized || 'tab'
}
