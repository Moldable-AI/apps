import type { ChangedEvent, StoreName } from '@/shared/types'

type Listener = (event: ChangedEvent) => void

export class EventHub {
  private readonly revisions = new Map<string, Record<StoreName, number>>()
  private readonly listeners = new Map<string, Set<Listener>>()

  emit(workspaceId: string, store: StoreName): ChangedEvent {
    const revisions = this.revisions.get(workspaceId) ?? {
      spaces: 0,
      tabs: 0,
      bookmarks: 0,
      'ui-intent': 0,
    }
    const event: ChangedEvent = {
      type: 'changed',
      store,
      revision: revisions[store] + 1,
    }
    revisions[store] = event.revision
    this.revisions.set(workspaceId, revisions)
    for (const listener of this.listeners.get(workspaceId) ?? [])
      listener(event)
    return event
  }

  subscribe(workspaceId: string, listener: Listener): () => void {
    const listeners = this.listeners.get(workspaceId) ?? new Set<Listener>()
    listeners.add(listener)
    this.listeners.set(workspaceId, listeners)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) this.listeners.delete(workspaceId)
    }
  }
}

export const eventHub = new EventHub()
