export type SurfaceOcclusionState = {
  spaceEditorOpen: boolean
  deleteSpaceOpen: boolean
  createSpaceOpen: boolean
  hostOverlayOpen: boolean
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
