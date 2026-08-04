import { createBrowserApp } from './app'
import { fakeSpawn } from './test-helpers'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

let moldableHome = ''

beforeEach(async () => {
  moldableHome = await mkdtemp(join(tmpdir(), 'browser-rpc-'))
  process.env.MOLDABLE_HOME = moldableHome
  process.env.MOLDABLE_APP_ID = 'browser'
})

afterEach(async () => {
  delete process.env.MOLDABLE_HOME
  delete process.env.MOLDABLE_APP_ID
  await rm(moldableHome, { recursive: true, force: true })
})

function rpc(
  app: ReturnType<typeof createBrowserApp>,
  method: string,
  params?: unknown,
) {
  return app.request('/api/moldable/rpc', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-moldable-workspace': 'test',
    },
    body: JSON.stringify({ method, params }),
  })
}

describe('browser RPC', () => {
  it('returns ok, invalid_params, and method_not_found envelopes', async () => {
    const app = createBrowserApp()
    const ok = await rpc(app, 'browser.spaces.list')
    expect(ok.status).toBe(200)
    expect(await ok.json()).toMatchObject({
      ok: true,
      result: [{ name: 'Personal', emoji: '🧭' }],
    })

    const invalid = await rpc(app, 'browser.spaces.create', {})
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toMatchObject({
      ok: false,
      error: { code: 'invalid_params' },
    })

    const unknown = await rpc(app, 'browser.nope')
    expect(unknown.status).toBe(404)
    expect(await unknown.json()).toMatchObject({
      ok: false,
      error: { code: 'method_not_found' },
    })
  })

  it('runs a complete space, tab, refresh, bookmark, and delete flow', async () => {
    const app = createBrowserApp()
    const createdSpace = await (
      await rpc(app, 'browser.spaces.create', {
        name: 'Work',
        emoji: '💼',
      })
    ).json()
    const spaceId = createdSpace.result.id as string

    const opened = await (
      await rpc(app, 'browser.tabs.open', {
        url: 'example.com',
        spaceId,
      })
    ).json()
    expect(opened).toMatchObject({
      ok: true,
      result: {
        tab: { url: 'https://example.com/', reloadToken: 0 },
        deduped: false,
      },
    })
    const tabId = opened.result.tab.id as string

    const deduped = await rpc(app, 'browser.tabs.open', {
      url: 'https://example.com',
      spaceId,
    })
    expect(await deduped.json()).toMatchObject({
      result: { tab: { id: tabId }, deduped: true },
    })

    const refreshed = await rpc(app, 'browser.tabs.refresh', { tabId })
    expect(await refreshed.json()).toMatchObject({
      result: { id: tabId, reloadToken: 1 },
    })

    const saved = await (
      await rpc(app, 'browser.bookmarks.save', { tabId })
    ).json()
    const bookmarkId = saved.result.bookmark.id as string
    const listed = await rpc(app, 'browser.bookmarks.list', { spaceId })
    expect(await listed.json()).toMatchObject({
      result: [{ id: bookmarkId, url: 'https://example.com/' }],
    })

    const removed = await rpc(app, 'browser.bookmarks.remove', {
      bookmarkId,
    })
    expect(await removed.json()).toMatchObject({
      result: { deletedBookmarkIds: [bookmarkId] },
    })
    const deleted = await rpc(app, 'browser.spaces.delete', { spaceId })
    expect(await deleted.json()).toMatchObject({
      result: { deletedSpaceId: spaceId },
    })
    const tabs = await rpc(app, 'browser.tabs.list')
    expect(await tabs.json()).toMatchObject({
      result: { tabs: [{ id: tabId }] },
    })
  })

  it('patches tab navigation metadata with server-side validation', async () => {
    const app = createBrowserApp()
    const opened = await (
      await rpc(app, 'browser.tabs.open', { url: 'https://example.com' })
    ).json()
    const tabId = opened.result.tab.id as string
    const headers = {
      'content-type': 'application/json',
      'x-moldable-workspace': 'test',
    }

    const patched = await app.request(`/api/tabs/${tabId}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        title: 'Example Docs',
        url: 'https://example.com/docs',
        faviconUrl: 'https://example.com/favicon.png',
      }),
    })
    expect(patched.status).toBe(200)
    expect(await patched.json()).toMatchObject({
      id: tabId,
      title: 'Example Docs',
      url: 'https://example.com/docs',
      faviconUrl: 'https://example.com/favicon.png',
    })

    const invalid = await app.request(`/api/tabs/${tabId}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ url: 'javascript:alert(1)' }),
    })
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toMatchObject({
      ok: false,
      error: { code: 'invalid_params' },
    })
  })

  it('maps scrape spawn failure to a structured credential_missing error', async () => {
    const app = createBrowserApp({
      spawnAivault: fakeSpawn({
        error: new Error('FIRECRAWL_API_KEY is unavailable'),
      }),
    })
    const response = await rpc(app, 'browser.pages.read', {
      url: 'https://example.com',
    })
    expect(response.status).toBe(500)
    expect(await response.json()).toMatchObject({
      ok: false,
      error: { code: 'credential_missing' },
    })
  })
})
