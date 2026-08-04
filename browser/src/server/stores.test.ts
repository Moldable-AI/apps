import { BrowserStores } from './stores'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const tempDirs: string[] = []

async function stores() {
  const directory = await mkdtemp(join(tmpdir(), 'browser-stores-'))
  tempDirs.push(directory)
  return new BrowserStores(directory)
}

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('BrowserStores', () => {
  it('seeds the default space and round-trips every JSON store', async () => {
    const store = await stores()
    const spaces = await store.readSpaces()
    expect(spaces.spaces).toMatchObject([
      { name: 'Personal', emoji: '🧭', order: 0 },
    ])

    const timestamp = new Date().toISOString()
    const tab = {
      id: 'tab-1',
      spaceId: spaces.spaces[0].id,
      url: 'https://example.com/',
      title: 'Example',
      mode: 'auto' as const,
      reloadToken: 0,
      order: 0,
      createdAt: timestamp,
      lastActiveAt: timestamp,
    }
    const bookmark = {
      id: 'bookmark-1',
      spaceId: spaces.spaces[0].id,
      url: tab.url,
      title: tab.title,
      order: 0,
      createdAt: timestamp,
    }
    await store.writeTabs({
      tabs: [tab],
      activeTabIdBySpace: { [tab.spaceId]: tab.id },
    })
    await store.writeBookmarks({ bookmarks: [bookmark] })
    await store.writeEmbedCache({
      [tab.url]: {
        embeddable: true,
        finalUrl: tab.url,
        checkedAt: timestamp,
      },
    })

    await expect(store.readTabs()).resolves.toEqual({
      tabs: [tab],
      activeTabIdBySpace: { [tab.spaceId]: tab.id },
    })
    await expect(store.readBookmarks()).resolves.toEqual({
      bookmarks: [bookmark],
    })
    await expect(store.readEmbedCache()).resolves.toHaveProperty(tab.url)
  })

  it('caps the embed cache at 500 oldest-evicted entries', async () => {
    const store = await stores()
    for (let index = 0; index < 501; index += 1) {
      await store.writeEmbedCacheEntry(`https://example.com/${index}`, {
        embeddable: true,
        finalUrl: `https://example.com/${index}`,
        checkedAt: new Date(index * 1_000).toISOString(),
      })
    }
    const cache = await store.readEmbedCache()
    expect(Object.keys(cache)).toHaveLength(500)
    expect(cache['https://example.com/0']).toBeUndefined()
  }, 10_000)
})
