import { readJson, safePath, writeJson } from '@moldable-ai/storage'
import { generateId } from '@moldable-ai/storage'
import type {
  Bookmark,
  BookmarksData,
  BrowserTab,
  EmbedCache,
  Space,
  SpacesData,
  TabsData,
  UiIntent,
} from '@/shared/types'

const EMPTY_TABS: TabsData = { tabs: [], activeTabIdBySpace: {} }
const EMPTY_BOOKMARKS: BookmarksData = { bookmarks: [] }

function nowIso() {
  return new Date().toISOString()
}

function makeDefaultSpace(): Space {
  const timestamp = nowIso()
  return {
    id: generateId(),
    name: 'Personal',
    emoji: '🧭',
    order: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

export class BrowserStores {
  constructor(readonly dataDir: string) {}

  private file(name: string) {
    return safePath(this.dataDir, name)
  }

  async readSpaces(): Promise<SpacesData> {
    const data = await readJson<SpacesData>(this.file('spaces.json'), {
      spaces: [],
    })
    if (data.spaces.length > 0) return data
    const seeded = { spaces: [makeDefaultSpace()] }
    await this.writeSpaces(seeded)
    return seeded
  }

  readTabs(): Promise<TabsData> {
    return readJson(this.file('tabs.json'), EMPTY_TABS)
  }

  readBookmarks(): Promise<BookmarksData> {
    return readJson(this.file('bookmarks.json'), EMPTY_BOOKMARKS)
  }

  readEmbedCache(): Promise<EmbedCache> {
    return readJson(this.file('embed-cache.json'), {})
  }

  readUiIntent(): Promise<UiIntent | null> {
    return readJson<UiIntent | null>(this.file('ui-intent.json'), null)
  }

  writeUiIntent(intent: UiIntent | null) {
    return writeJson(this.file('ui-intent.json'), intent)
  }

  writeSpaces(data: SpacesData) {
    return writeJson(this.file('spaces.json'), data)
  }

  writeTabs(data: TabsData) {
    return writeJson(this.file('tabs.json'), data)
  }

  writeBookmarks(data: BookmarksData) {
    return writeJson(this.file('bookmarks.json'), data)
  }

  writeEmbedCache(data: EmbedCache) {
    return writeJson(this.file('embed-cache.json'), data)
  }

  async writeEmbedCacheEntry(url: string, entry: EmbedCache[string]) {
    const cache = await this.readEmbedCache()
    cache[url] = entry
    const entries = Object.entries(cache)
    if (entries.length > 500) {
      entries
        .sort(
          ([, a], [, b]) =>
            new Date(a.checkedAt).getTime() - new Date(b.checkedAt).getTime(),
        )
        .slice(0, entries.length - 500)
        .forEach(([key]) => delete cache[key])
    }
    await this.writeEmbedCache(cache)
  }

  async snapshot(): Promise<{
    spaces: Space[]
    tabs: BrowserTab[]
    bookmarks: Bookmark[]
  }> {
    const [spaces, tabs, bookmarks] = await Promise.all([
      this.readSpaces(),
      this.readTabs(),
      this.readBookmarks(),
    ])
    return {
      spaces: spaces.spaces,
      tabs: tabs.tabs,
      bookmarks: bookmarks.bookmarks,
    }
  }
}
