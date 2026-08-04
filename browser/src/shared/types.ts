export type Space = {
  id: string
  name: string
  emoji: string
  order: number
  createdAt: string
  updatedAt: string
}

export type BrowserTab = {
  id: string
  spaceId: string
  url: string
  title: string
  faviconUrl?: string
  mode: 'auto' | 'live' | 'reader'
  reloadToken: number
  order: number
  createdAt: string
  lastActiveAt: string
}

export type Bookmark = {
  id: string
  spaceId: string
  url: string
  title: string
  faviconUrl?: string
  order: number
  createdAt: string
}

export type SpacesData = { spaces: Space[] }

export type TabsData = {
  tabs: BrowserTab[]
  activeTabIdBySpace: Record<string, string>
}

export type BookmarksData = { bookmarks: Bookmark[] }

export type EmbedCacheEntry = {
  embeddable: boolean
  finalUrl: string
  title?: string
  faviconUrl?: string
  checkedAt: string
}

export type EmbedCache = Record<string, EmbedCacheEntry>

export type ScrapeRecord = {
  url: string
  title: string
  markdown: string
  scrapedAt: string
}

export type UiViewId = 'space' | 'tab'

export type UiIntent = {
  id: string
  view: UiViewId
  entityId?: string
  params?: Record<string, unknown>
  createdAt: string
}

export type StoreName = 'spaces' | 'tabs' | 'bookmarks' | 'ui-intent'

export type ChangedEvent = {
  type: 'changed'
  store: StoreName
  revision: number
}
