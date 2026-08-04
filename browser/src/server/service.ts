import { generateId } from '@moldable-ai/storage'
import type { SpawnAivault } from './aivault'
import type { EventHub } from './events'
import { CredentialMissingError, readPage } from './scrape'
import type { BrowserStores } from './stores'
import type {
  Bookmark,
  BrowserTab,
  Space,
  StoreName,
  TabsData,
  UiIntent,
  UiViewId,
} from '@/shared/types'
import {
  normalizeNavigationInput,
  requireHttpUrl,
  titleFromUrl,
} from '@/shared/url'

/** Model-readable catalog of every navigable surface in the Browser client. */
const UI_VIEWS: {
  id: UiViewId
  name: string
  description: string
}[] = [
  {
    id: 'space',
    name: 'Space',
    description:
      'One browser space: the sidebar listing its saved bookmarks and open tabs, with the space active tab (or the new-tab page when the space has no tabs) in the content area. Requires entityId set to a space id from browser.spaces.list. Navigating here switches the visible space.',
  },
  {
    id: 'tab',
    name: 'Tab',
    description:
      'A single open web page in the content area, shown either as the live embedded site or as scraped reader-view markdown. Requires entityId set to a tab id from browser.tabs.list. Navigating here switches to the tab space and makes the tab active.',
  },
]

export class RpcFault extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: 400 | 404 | 409 = 400,
  ) {
    super(message)
  }
}

function rpcUrl(input: string, navigation = false) {
  try {
    return navigation ? normalizeNavigationInput(input) : requireHttpUrl(input)
  } catch (error) {
    throw new RpcFault(
      'invalid_params',
      error instanceof Error ? error.message : 'Invalid URL.',
    )
  }
}

function nowIso() {
  return new Date().toISOString()
}

export class BrowserService {
  constructor(
    readonly workspaceId: string,
    readonly stores: BrowserStores,
    private readonly events: EventHub,
    private readonly spawnAivault?: SpawnAivault,
  ) {}

  private changed(...stores: StoreName[]) {
    for (const store of stores) this.events.emit(this.workspaceId, store)
  }

  async listSpaces() {
    const data = await this.stores.readSpaces()
    return [...data.spaces].sort((a, b) => a.order - b.order)
  }

  async createSpace(input: { name: string; emoji?: string }) {
    const data = await this.stores.readSpaces()
    const timestamp = nowIso()
    const space: Space = {
      id: generateId(),
      name: input.name.trim(),
      emoji: input.emoji?.trim() || '✨',
      order: Math.max(-1, ...data.spaces.map((item) => item.order)) + 1,
      createdAt: timestamp,
      updatedAt: timestamp,
    }
    data.spaces.push(space)
    await this.stores.writeSpaces(data)
    this.changed('spaces')
    return space
  }

  async updateSpace(input: { spaceId: string; name?: string; emoji?: string }) {
    const data = await this.stores.readSpaces()
    const space = data.spaces.find((item) => item.id === input.spaceId)
    if (!space) throw new RpcFault('space_not_found', 'Space not found.', 404)
    if (input.name !== undefined) space.name = input.name.trim()
    if (input.emoji !== undefined) space.emoji = input.emoji.trim()
    space.updatedAt = nowIso()
    await this.stores.writeSpaces(data)
    this.changed('spaces')
    return space
  }

  async deleteSpace(input: { spaceId: string }) {
    const spacesData = await this.stores.readSpaces()
    const ordered = [...spacesData.spaces].sort((a, b) => a.order - b.order)
    const defaultSpace = ordered[0]
    const target = spacesData.spaces.find((item) => item.id === input.spaceId)
    if (!target) throw new RpcFault('space_not_found', 'Space not found.', 404)
    if (spacesData.spaces.length === 1 || target.id === defaultSpace.id) {
      throw new RpcFault(
        'invalid_params',
        'The default or last space cannot be deleted.',
      )
    }

    const [tabsData, bookmarksData] = await Promise.all([
      this.stores.readTabs(),
      this.stores.readBookmarks(),
    ])
    for (const tab of tabsData.tabs) {
      if (tab.spaceId === target.id) tab.spaceId = defaultSpace.id
    }
    for (const bookmark of bookmarksData.bookmarks) {
      if (bookmark.spaceId === target.id) bookmark.spaceId = defaultSpace.id
    }
    const movedActive = tabsData.activeTabIdBySpace[target.id]
    if (movedActive) tabsData.activeTabIdBySpace[defaultSpace.id] = movedActive
    delete tabsData.activeTabIdBySpace[target.id]
    spacesData.spaces = spacesData.spaces.filter(
      (item) => item.id !== target.id,
    )
    await Promise.all([
      this.stores.writeSpaces(spacesData),
      this.stores.writeTabs(tabsData),
      this.stores.writeBookmarks(bookmarksData),
    ])
    this.changed('spaces', 'tabs', 'bookmarks')
    return { deletedSpaceId: target.id, movedToSpaceId: defaultSpace.id }
  }

  async listTabs(input: { spaceId?: string }) {
    const data = await this.stores.readTabs()
    return {
      tabs: data.tabs
        .filter((tab) => !input.spaceId || tab.spaceId === input.spaceId)
        .sort((a, b) => a.order - b.order),
      activeTabIdBySpace: data.activeTabIdBySpace,
    }
  }

  private async resolveSpace(spaceId?: string) {
    const spaces = await this.listSpaces()
    const space = spaceId
      ? spaces.find((item) => item.id === spaceId)
      : spaces[0]
    if (!space) throw new RpcFault('space_not_found', 'Space not found.', 404)
    return space
  }

  async openTab(input: { url: string; spaceId?: string; activate?: boolean }) {
    const url = rpcUrl(input.url, true)
    const space = await this.resolveSpace(input.spaceId)
    const data = await this.stores.readTabs()
    const existing = data.tabs.find(
      (tab) => tab.spaceId === space.id && tab.url === url,
    )
    if (existing) {
      existing.lastActiveAt = nowIso()
      data.activeTabIdBySpace[space.id] = existing.id
      await this.stores.writeTabs(data)
      this.changed('tabs')
      return { tab: existing, deduped: true }
    }

    const timestamp = nowIso()
    const tab: BrowserTab = {
      id: generateId(),
      spaceId: space.id,
      url,
      title: titleFromUrl(url),
      mode: 'auto',
      reloadToken: 0,
      order:
        Math.max(
          -1,
          ...data.tabs
            .filter((item) => item.spaceId === space.id)
            .map((item) => item.order),
        ) + 1,
      createdAt: timestamp,
      lastActiveAt: timestamp,
    }
    data.tabs.push(tab)
    if (input.activate !== false) data.activeTabIdBySpace[space.id] = tab.id
    await this.stores.writeTabs(data)
    this.changed('tabs')
    return { tab, deduped: false }
  }

  async closeTab(input: { tabId: string }) {
    const data = await this.stores.readTabs()
    const tab = data.tabs.find((item) => item.id === input.tabId)
    if (!tab) throw new RpcFault('tab_not_found', 'Tab not found.', 404)
    data.tabs = data.tabs.filter((item) => item.id !== tab.id)
    if (data.activeTabIdBySpace[tab.spaceId] === tab.id) {
      const replacement = data.tabs
        .filter((item) => item.spaceId === tab.spaceId)
        .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))[0]
      if (replacement) data.activeTabIdBySpace[tab.spaceId] = replacement.id
      else delete data.activeTabIdBySpace[tab.spaceId]
    }
    await this.stores.writeTabs(data)
    this.changed('tabs')
    return { deletedTabId: tab.id }
  }

  async activateTab(input: { tabId: string }) {
    const data = await this.stores.readTabs()
    const tab = data.tabs.find((item) => item.id === input.tabId)
    if (!tab) throw new RpcFault('tab_not_found', 'Tab not found.', 404)
    tab.lastActiveAt = nowIso()
    data.activeTabIdBySpace[tab.spaceId] = tab.id
    await this.stores.writeTabs(data)
    this.changed('tabs')
    return tab
  }

  async refreshTab(input: { tabId: string }) {
    const data = await this.stores.readTabs()
    const tab = data.tabs.find((item) => item.id === input.tabId)
    if (!tab) throw new RpcFault('tab_not_found', 'Tab not found.', 404)
    tab.reloadToken += 1
    await this.stores.writeTabs(data)
    this.changed('tabs')
    return tab
  }

  async updateTab(input: {
    tabId: string
    mode?: BrowserTab['mode']
    url?: string
    title?: string
    faviconUrl?: string | null
  }) {
    const data = await this.stores.readTabs()
    const tab = data.tabs.find((item) => item.id === input.tabId)
    if (!tab) throw new RpcFault('tab_not_found', 'Tab not found.', 404)
    if (input.mode !== undefined) tab.mode = input.mode
    if (input.url !== undefined) tab.url = input.url
    if (input.title !== undefined) tab.title = input.title
    if (input.faviconUrl === null) delete tab.faviconUrl
    else if (input.faviconUrl !== undefined) tab.faviconUrl = input.faviconUrl
    await this.stores.writeTabs(data)
    this.changed('tabs')
    return tab
  }

  async listBookmarks(input: { spaceId?: string }) {
    const data = await this.stores.readBookmarks()
    return data.bookmarks
      .filter(
        (bookmark) => !input.spaceId || bookmark.spaceId === input.spaceId,
      )
      .sort((a, b) => a.order - b.order)
  }

  async saveBookmark(input: {
    tabId?: string
    url?: string
    spaceId?: string
    title?: string
  }) {
    const tabsData = await this.stores.readTabs()
    const tab = input.tabId
      ? tabsData.tabs.find((item) => item.id === input.tabId)
      : undefined
    if (input.tabId && !tab) {
      throw new RpcFault('tab_not_found', 'Tab not found.', 404)
    }
    const url = rpcUrl(input.url ?? tab?.url ?? '')
    const space = await this.resolveSpace(input.spaceId ?? tab?.spaceId)
    const data = await this.stores.readBookmarks()
    const existing = data.bookmarks.find(
      (item) => item.spaceId === space.id && item.url === url,
    )
    if (existing) return { bookmark: existing, deduped: true }
    const bookmark: Bookmark = {
      id: generateId(),
      spaceId: space.id,
      url,
      title: input.title?.trim() || tab?.title || titleFromUrl(url),
      ...(tab?.faviconUrl ? { faviconUrl: tab.faviconUrl } : {}),
      order:
        Math.max(
          -1,
          ...data.bookmarks
            .filter((item) => item.spaceId === space.id)
            .map((item) => item.order),
        ) + 1,
      createdAt: nowIso(),
    }
    data.bookmarks.push(bookmark)
    await this.stores.writeBookmarks(data)
    this.changed('bookmarks')
    return { bookmark, deduped: false }
  }

  async removeBookmark(input: { bookmarkId?: string; url?: string }) {
    const data = await this.stores.readBookmarks()
    const normalizedUrl = input.url ? rpcUrl(input.url) : undefined
    const removed = data.bookmarks.filter(
      (item) =>
        (input.bookmarkId && item.id === input.bookmarkId) ||
        (normalizedUrl && item.url === normalizedUrl),
    )
    if (removed.length === 0) {
      throw new RpcFault('bookmark_not_found', 'Bookmark not found.', 404)
    }
    const removedIds = new Set(removed.map((item) => item.id))
    data.bookmarks = data.bookmarks.filter((item) => !removedIds.has(item.id))
    await this.stores.writeBookmarks(data)
    this.changed('bookmarks')
    return { deletedBookmarkIds: [...removedIds] }
  }

  describeUi() {
    return { views: UI_VIEWS }
  }

  async navigateUi(input: {
    view: UiViewId
    entityId: string
    params?: Record<string, unknown>
  }) {
    if (input.view === 'space') {
      const spaces = await this.listSpaces()
      if (!spaces.some((space) => space.id === input.entityId)) {
        throw new RpcFault('space_not_found', 'Space not found.', 404)
      }
    } else {
      const data = await this.stores.readTabs()
      if (!data.tabs.some((tab) => tab.id === input.entityId)) {
        throw new RpcFault('tab_not_found', 'Tab not found.', 404)
      }
    }
    const intent: UiIntent = {
      id: generateId(),
      view: input.view,
      entityId: input.entityId,
      ...(input.params && Object.keys(input.params).length > 0
        ? { params: input.params }
        : {}),
      createdAt: nowIso(),
    }
    await this.stores.writeUiIntent(intent)
    this.changed('ui-intent')
    return { ok: true as const, intentId: intent.id }
  }

  readUiIntentSlot() {
    return this.stores.readUiIntent()
  }

  async ackUiIntent(id: string) {
    const intent = await this.stores.readUiIntent()
    const deleted = intent?.id === id
    if (deleted) await this.stores.writeUiIntent(null)
    return { deleted }
  }

  private mostRecentActiveTab(data: TabsData) {
    const activeIds = new Set(Object.values(data.activeTabIdBySpace))
    const active = data.tabs.filter((tab) => activeIds.has(tab.id))
    const pool = active.length > 0 ? active : data.tabs
    return [...pool].sort((a, b) =>
      b.lastActiveAt.localeCompare(a.lastActiveAt),
    )[0]
  }

  private async readSpaceUi(spaceId?: string) {
    const space = await this.resolveSpace(spaceId)
    const [tabsData, bookmarks] = await Promise.all([
      this.stores.readTabs(),
      this.listBookmarks({ spaceId: space.id }),
    ])
    return {
      view: 'space' as const,
      space,
      tabs: tabsData.tabs
        .filter((tab) => tab.spaceId === space.id)
        .sort((a, b) => a.order - b.order),
      bookmarks,
      activeTabId: tabsData.activeTabIdBySpace[space.id] ?? null,
    }
  }

  async readUi(input: { view?: UiViewId; entityId?: string }) {
    if (input.view === 'space') return this.readSpaceUi(input.entityId)

    const data = await this.stores.readTabs()
    const tab = input.entityId
      ? data.tabs.find((item) => item.id === input.entityId)
      : this.mostRecentActiveTab(data)
    if (input.entityId && !tab) {
      throw new RpcFault('tab_not_found', 'Tab not found.', 404)
    }
    if (!tab) {
      if (input.view === 'tab') {
        throw new RpcFault('tab_not_found', 'No open tabs to read.', 404)
      }
      // No tabs anywhere: the visible view is the new-tab page of the
      // default space, so return that space's contents instead.
      return this.readSpaceUi()
    }

    try {
      const page = await readPage(
        this.workspaceId,
        this.stores,
        { url: tab.url },
        this.spawnAivault,
      )
      return { view: 'tab' as const, tab, page }
    } catch (error) {
      // Stay faithful when the page body is unreadable (no Firecrawl key,
      // scrape failure): the tab metadata still describes what is on screen.
      return {
        view: 'tab' as const,
        tab,
        page: null,
        pageError: {
          code:
            error instanceof CredentialMissingError
              ? error.code
              : 'page_read_failed',
          message:
            error instanceof Error
              ? error.message
              : 'Failed to read page content.',
        },
      }
    }
  }

  async readPage(input: { tabId?: string; url?: string; fresh?: boolean }) {
    const tabs = await this.stores.readTabs()
    const tab = input.tabId
      ? tabs.tabs.find((item) => item.id === input.tabId)
      : undefined
    if (input.tabId && !tab) {
      throw new RpcFault('tab_not_found', 'Tab not found.', 404)
    }
    const url = input.url ?? tab?.url
    if (!url) throw new RpcFault('invalid_params', 'Provide tabId or url.')
    return readPage(
      this.workspaceId,
      this.stores,
      { url: rpcUrl(url), fresh: input.fresh },
      this.spawnAivault,
    )
  }
}
