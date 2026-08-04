import type { BrowserService } from './service'
import { z } from 'zod'

export const rpcRequestSchema = z.object({
  method: z.string().trim().min(1),
  params: z.unknown().optional(),
})

const emptySchema = z.object({}).optional()
const id = z.string().trim().min(1)
const name = z.string().trim().min(1).max(80)
const emoji = z.string().trim().min(1).max(8)
const url = z.string().trim().min(1).max(8_192)
const uiView = z.enum(['space', 'tab'])

export const rpcSchemas = {
  'browser.spaces.list': emptySchema,
  'browser.spaces.create': z.object({ name, emoji: emoji.optional() }),
  'browser.spaces.update': z
    .object({
      spaceId: id,
      name: name.optional(),
      emoji: emoji.optional(),
    })
    .refine((value) => value.name !== undefined || value.emoji !== undefined, {
      message: 'Provide name or emoji.',
    }),
  'browser.spaces.delete': z.object({ spaceId: id }),
  'browser.tabs.list': z.object({ spaceId: id.optional() }).optional(),
  'browser.tabs.open': z.object({
    url,
    spaceId: id.optional(),
    activate: z.boolean().default(true),
  }),
  'browser.tabs.close': z.object({ tabId: id }),
  'browser.tabs.activate': z.object({ tabId: id }),
  'browser.tabs.refresh': z.object({ tabId: id }),
  'browser.bookmarks.list': z.object({ spaceId: id.optional() }).optional(),
  'browser.bookmarks.save': z
    .object({
      tabId: id.optional(),
      url: url.optional(),
      spaceId: id.optional(),
      title: z.string().trim().min(1).max(500).optional(),
    })
    .refine((value) => value.tabId !== undefined || value.url !== undefined, {
      message: 'Provide tabId or url.',
    }),
  'browser.bookmarks.remove': z
    .object({ bookmarkId: id.optional(), url: url.optional() })
    .refine(
      (value) => value.bookmarkId !== undefined || value.url !== undefined,
      { message: 'Provide bookmarkId or url.' },
    ),
  'browser.pages.read': z
    .object({
      tabId: id.optional(),
      url: url.optional(),
      fresh: z.boolean().default(false),
    })
    .refine((value) => value.tabId !== undefined || value.url !== undefined, {
      message: 'Provide tabId or url.',
    }),
  'browser.ui.describe': emptySchema,
  'browser.ui.navigate': z.object({
    view: uiView,
    entityId: id,
    params: z.record(z.string(), z.unknown()).optional(),
  }),
  'browser.ui.read': z
    .object({ view: uiView.optional(), entityId: id.optional() })
    .optional(),
} as const

export type RpcMethod = keyof typeof rpcSchemas

export async function dispatchRpc(
  service: BrowserService,
  method: string,
  params: unknown,
) {
  if (!(method in rpcSchemas)) return undefined
  switch (method as RpcMethod) {
    case 'browser.spaces.list':
      rpcSchemas['browser.spaces.list'].parse(params)
      return service.listSpaces()
    case 'browser.spaces.create':
      return service.createSpace(
        rpcSchemas['browser.spaces.create'].parse(params),
      )
    case 'browser.spaces.update':
      return service.updateSpace(
        rpcSchemas['browser.spaces.update'].parse(params),
      )
    case 'browser.spaces.delete':
      return service.deleteSpace(
        rpcSchemas['browser.spaces.delete'].parse(params),
      )
    case 'browser.tabs.list':
      return service.listTabs(
        rpcSchemas['browser.tabs.list'].parse(params) ?? {},
      )
    case 'browser.tabs.open':
      return service.openTab(rpcSchemas['browser.tabs.open'].parse(params))
    case 'browser.tabs.close':
      return service.closeTab(rpcSchemas['browser.tabs.close'].parse(params))
    case 'browser.tabs.activate':
      return service.activateTab(
        rpcSchemas['browser.tabs.activate'].parse(params),
      )
    case 'browser.tabs.refresh':
      return service.refreshTab(
        rpcSchemas['browser.tabs.refresh'].parse(params),
      )
    case 'browser.bookmarks.list':
      return service.listBookmarks(
        rpcSchemas['browser.bookmarks.list'].parse(params) ?? {},
      )
    case 'browser.bookmarks.save':
      return service.saveBookmark(
        rpcSchemas['browser.bookmarks.save'].parse(params),
      )
    case 'browser.bookmarks.remove':
      return service.removeBookmark(
        rpcSchemas['browser.bookmarks.remove'].parse(params),
      )
    case 'browser.pages.read':
      return service.readPage(rpcSchemas['browser.pages.read'].parse(params))
    case 'browser.ui.describe':
      rpcSchemas['browser.ui.describe'].parse(params)
      return service.describeUi()
    case 'browser.ui.navigate':
      return service.navigateUi(rpcSchemas['browser.ui.navigate'].parse(params))
    case 'browser.ui.read':
      return service.readUi(rpcSchemas['browser.ui.read'].parse(params) ?? {})
  }
}

export function rpcOk(result: unknown) {
  return { ok: true as const, result }
}

export function rpcError(code: string, message: string) {
  return { ok: false as const, error: { code, message } }
}
