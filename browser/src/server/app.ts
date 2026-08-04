import { getAppDataDir, getWorkspaceFromRequest } from '@moldable-ai/storage'
import type { SpawnAivault } from './aivault'
import { type EventHub, eventHub } from './events'
import { type PageFetcher, fetchFavicon, probePage } from './probe'
import {
  dispatchRpc,
  rpcError,
  rpcOk,
  rpcRequestSchema,
  rpcSchemas,
} from './rpc'
import { CredentialMissingError } from './scrape'
import { BrowserService, RpcFault } from './service'
import { BrowserStores } from './stores'
import { type Context, Hono } from 'hono'
import { cors } from 'hono/cors'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'

type AppDependencies = {
  fetch?: PageFetcher
  spawnAivault?: SpawnAivault
  events?: EventHub
}

type JsonStatus = 400 | 404 | 409 | 500 | 502

const httpUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(4096)
  .refine((value) => {
    try {
      const protocol = new URL(value).protocol
      return protocol === 'http:' || protocol === 'https:'
    } catch {
      return false
    }
  }, 'URL must be an absolute http or https URL.')

const tabPatchSchema = z
  .object({
    mode: z.enum(['auto', 'live', 'reader']).optional(),
    url: httpUrlSchema.optional(),
    title: z.string().trim().max(1024).optional(),
    faviconUrl: z.url().max(4096).nullable().optional(),
  })
  .strict()
  .refine(
    (value) => Object.values(value).some((field) => field !== undefined),
    'Provide at least one tab field to update.',
  )

function workspaceId(c: Context) {
  return getWorkspaceFromRequest(c.req.raw) ?? 'personal'
}

function serviceFor(c: Context, dependencies: AppDependencies) {
  const id = workspaceId(c)
  return new BrowserService(
    id,
    new BrowserStores(getAppDataDir(id)),
    dependencies.events ?? eventHub,
    dependencies.spawnAivault,
  )
}

function errorResponse(c: Context, error: unknown) {
  if (error instanceof z.ZodError) {
    return c.json(
      rpcError(
        'invalid_params',
        error.issues[0]?.message ?? 'Invalid parameters.',
      ),
      400,
    )
  }
  if (error instanceof RpcFault) {
    return c.json(rpcError(error.code, error.message), error.status)
  }
  if (error instanceof CredentialMissingError) {
    return c.json(rpcError(error.code, error.message), 500)
  }
  return c.json(
    rpcError(
      'rpc_failed',
      error instanceof Error ? error.message : 'Browser request failed.',
    ),
    500,
  )
}

async function restResult(
  c: Context,
  operation: () => Promise<unknown>,
  status: JsonStatus | 200 | 201 = 200,
) {
  try {
    return c.json(await operation(), status)
  } catch (error) {
    return errorResponse(c, error)
  }
}

export function createBrowserApp(dependencies: AppDependencies = {}) {
  const app = new Hono()
  app.use('/api/*', cors())

  app.get('/api/moldable/health', (c) =>
    c.json({ appId: 'browser', status: 'ok' }),
  )

  app.get('/api/moldable/today', (c) =>
    c.json({
      items: [],
      resume: null,
      generatedAt: new Date().toISOString(),
    }),
  )

  app.get('/api/moldable/commands', (c) =>
    c.json({
      commands: [
        {
          id: 'browser.new-tab',
          label: 'New Tab',
          description: 'Open a new browser tab',
          icon: 'plus',
          group: 'Browser',
          action: { type: 'message', command: 'new-tab' },
        },
      ],
    }),
  )

  app.post('/api/moldable/rpc', async (c) => {
    try {
      const body = rpcRequestSchema.parse(await c.req.json())
      const result = await dispatchRpc(
        serviceFor(c, dependencies),
        body.method,
        body.params,
      )
      if (result === undefined) {
        return c.json(
          rpcError(
            'method_not_found',
            `Browser does not expose ${body.method}.`,
          ),
          404,
        )
      }
      return c.json(rpcOk(result))
    } catch (error) {
      return errorResponse(c, error)
    }
  })

  app.get('/api/moldable/ui-intent', (c) =>
    restResult(c, () => serviceFor(c, dependencies).readUiIntentSlot()),
  )
  app.delete('/api/moldable/ui-intent', (c) =>
    restResult(c, async () => {
      const id = z.string().trim().min(1).parse(c.req.query('id'))
      return serviceFor(c, dependencies).ackUiIntent(id)
    }),
  )

  app.get('/api/spaces', (c) =>
    restResult(c, async () => ({
      spaces: await serviceFor(c, dependencies).listSpaces(),
    })),
  )
  app.post('/api/spaces', async (c) =>
    restResult(
      c,
      async () =>
        serviceFor(c, dependencies).createSpace(
          rpcSchemas['browser.spaces.create'].parse(await c.req.json()),
        ),
      201,
    ),
  )
  app.patch('/api/spaces/:spaceId', async (c) =>
    restResult(c, async () =>
      serviceFor(c, dependencies).updateSpace(
        rpcSchemas['browser.spaces.update'].parse({
          ...(await c.req.json()),
          spaceId: c.req.param('spaceId'),
        }),
      ),
    ),
  )
  app.delete('/api/spaces/:spaceId', (c) =>
    restResult(c, () =>
      serviceFor(c, dependencies).deleteSpace({
        spaceId: c.req.param('spaceId'),
      }),
    ),
  )

  app.get('/api/tabs', (c) =>
    restResult(c, () =>
      serviceFor(c, dependencies).listTabs({
        spaceId: c.req.query('spaceId'),
      }),
    ),
  )
  app.post('/api/tabs', async (c) =>
    restResult(
      c,
      async () =>
        serviceFor(c, dependencies).openTab(
          rpcSchemas['browser.tabs.open'].parse(await c.req.json()),
        ),
      201,
    ),
  )
  app.delete('/api/tabs/:tabId', (c) =>
    restResult(c, () =>
      serviceFor(c, dependencies).closeTab({
        tabId: c.req.param('tabId'),
      }),
    ),
  )
  app.post('/api/tabs/:tabId/activate', (c) =>
    restResult(c, () =>
      serviceFor(c, dependencies).activateTab({
        tabId: c.req.param('tabId'),
      }),
    ),
  )
  app.post('/api/tabs/:tabId/refresh', (c) =>
    restResult(c, () =>
      serviceFor(c, dependencies).refreshTab({
        tabId: c.req.param('tabId'),
      }),
    ),
  )
  app.patch('/api/tabs/:tabId', async (c) =>
    restResult(c, async () => {
      const body = tabPatchSchema.parse(await c.req.json())
      return serviceFor(c, dependencies).updateTab({
        tabId: c.req.param('tabId'),
        ...body,
      })
    }),
  )

  app.get('/api/bookmarks', (c) =>
    restResult(c, async () => ({
      bookmarks: await serviceFor(c, dependencies).listBookmarks({
        spaceId: c.req.query('spaceId'),
      }),
    })),
  )
  app.post('/api/bookmarks', async (c) =>
    restResult(
      c,
      async () =>
        serviceFor(c, dependencies).saveBookmark(
          rpcSchemas['browser.bookmarks.save'].parse(await c.req.json()),
        ),
      201,
    ),
  )
  app.delete('/api/bookmarks/:bookmarkId', (c) =>
    restResult(c, () =>
      serviceFor(c, dependencies).removeBookmark({
        bookmarkId: c.req.param('bookmarkId'),
      }),
    ),
  )

  app.get('/api/pages/probe', (c) =>
    restResult(c, async () => {
      const url = z.string().min(1).parse(c.req.query('url'))
      const stores = serviceFor(c, dependencies).stores
      return probePage(url, stores, dependencies.fetch)
    }),
  )
  app.get('/api/pages/favicon', async (c) => {
    try {
      const url = z.string().min(1).parse(c.req.query('url'))
      const favicon = await fetchFavicon(url, dependencies.fetch)
      const body = favicon.bytes.buffer.slice(
        favicon.bytes.byteOffset,
        favicon.bytes.byteOffset + favicon.bytes.byteLength,
      ) as ArrayBuffer
      return new Response(body, {
        headers: {
          'Content-Type': favicon.contentType,
          'Cache-Control': 'public, max-age=86400',
        },
      })
    } catch {
      return c.body(null, 404)
    }
  })

  app.get('/api/pages/read', (c) =>
    restResult(c, () =>
      serviceFor(c, dependencies).readPage({
        tabId: c.req.query('tabId'),
        url: c.req.query('url'),
        fresh: c.req.query('fresh') === 'true',
      }),
    ),
  )

  app.get('/api/events', (c) => {
    const id = workspaceId(c)
    const events = dependencies.events ?? eventHub
    return streamSSE(c, async (stream) => {
      const unsubscribe = events.subscribe(id, (event) => {
        void stream.writeSSE({
          event: 'changed',
          data: JSON.stringify(event),
        })
      })
      const heartbeat = setInterval(() => {
        void stream.writeSSE({ event: 'ping', data: '{}' })
      }, 15_000)
      await new Promise<void>((resolve) => {
        c.req.raw.signal.addEventListener('abort', () => resolve(), {
          once: true,
        })
      })
      clearInterval(heartbeat)
      unsubscribe()
    })
  })

  return app
}

export const app = createBrowserApp()
