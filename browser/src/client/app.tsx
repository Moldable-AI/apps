import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Globe, LoaderCircle, Plus, X } from 'lucide-react'
import {
  type FormEvent,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import ReactMarkdown from 'react-markdown'
import {
  type AppCommand,
  Button,
  ConfirmDialog,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  type HostWebSurfaceBounds,
  type HostWebSurfaceNavigationState,
  IconButton,
  Input,
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
  Separator,
  Toolbar,
  sendToMoldable,
  useHostWebSurface,
  useMoldableAppCommands,
  useMoldableCommands,
  useWorkspace,
} from '@moldable-ai/ui'
import {
  BROWSER_WINDOW_SHORTCUTS,
  type BrowserShortcut,
  browserShortcutFromEvent,
} from './browser-shortcuts'
import { BrowserToolbar } from './browser-toolbar'
import {
  hostChatPresentationFromMessage,
  hostSurfaceOcclusionFromMessage,
  isSurfaceOccluded,
  sanitizeSurfaceId,
} from './web-surface'
import type {
  Bookmark,
  BrowserTab,
  ChangedEvent,
  Space,
  StoreName,
  TabsData,
  UiIntent,
} from '@/shared/types'
import { normalizeNavigationInput, titleFromUrl } from '@/shared/url'
import remarkGfm from 'remark-gfm'

const EMOJI_PRESETS = [
  '🧭',
  '💼',
  '🏠',
  '📚',
  '🎨',
  '💡',
  '🌿',
  '✈️',
  '🎵',
  '🛠️',
  '🧪',
  '🗞️',
  '🍳',
  '🎮',
  '🛍️',
  '✨',
]

type ApiErrorBody = {
  ok?: false
  error?: { code?: string; message?: string }
}

class BrowserApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

function useApi() {
  const { fetchWithWorkspace } = useWorkspace()
  return useCallback(
    async function request<T>(path: string, init?: RequestInit) {
      const response = await fetchWithWorkspace(path, {
        ...init,
        headers: {
          ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
          ...init?.headers,
        },
      })
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody
        throw new BrowserApiError(
          body.error?.code ?? 'request_failed',
          body.error?.message ??
            `Request failed with status ${response.status}.`,
        )
      }
      return response.json() as Promise<T>
    },
    [fetchWithWorkspace],
  )
}

function focusLocation() {
  sendToMoldable({ type: 'moldable:toggle-command-menu' })
}

const ALL_STORES: StoreName[] = ['spaces', 'tabs', 'bookmarks', 'ui-intent']

/** Workspace-scoped query keys each RPC method touches; unknown methods invalidate everything. */
const METHOD_STORES: Record<string, StoreName[]> = {
  'browser.spaces.list': [],
  'browser.spaces.create': ['spaces'],
  'browser.spaces.update': ['spaces'],
  'browser.spaces.delete': ['spaces', 'tabs', 'bookmarks'],
  'browser.tabs.list': [],
  'browser.tabs.open': ['tabs'],
  'browser.tabs.close': ['tabs'],
  'browser.tabs.activate': ['tabs'],
  'browser.tabs.refresh': ['tabs'],
  'browser.bookmarks.list': [],
  'browser.bookmarks.save': ['bookmarks'],
  'browser.bookmarks.remove': ['bookmarks'],
  'browser.pages.read': [],
  'browser.ui.describe': [],
  'browser.ui.navigate': ['ui-intent'],
  'browser.ui.read': [],
}

function useBrowserEvents() {
  const { workspaceId, fetchWithWorkspace } = useWorkspace()
  const queryClient = useQueryClient()

  // Drive contract: the Moldable host posts `moldable:app-api-changed` after
  // an agent RPC. Only react to events targeting this app in the active
  // workspace, then refetch the queries the method touches.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as
        | {
            type?: string
            targetAppId?: string
            workspaceId?: string
            method?: string
          }
        | null
        | undefined
      if (data?.type !== 'moldable:app-api-changed') return
      if (data.targetAppId !== 'browser') return
      if (data.workspaceId && data.workspaceId !== workspaceId) return
      // Always refetch the ui-intent slot: any agent call may have queued
      // a navigation for this client to apply.
      const stores = new Set<StoreName>([
        'ui-intent',
        ...((data.method ? METHOD_STORES[data.method] : undefined) ??
          ALL_STORES),
      ])
      for (const store of stores) {
        void queryClient.invalidateQueries({
          queryKey: [store, workspaceId],
        })
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [queryClient, workspaceId])

  useEffect(() => {
    const controller = new AbortController()
    let retry: ReturnType<typeof setTimeout> | undefined

    async function subscribe() {
      try {
        const response = await fetchWithWorkspace('/api/events', {
          signal: controller.signal,
          headers: { Accept: 'text/event-stream' },
        })
        if (!response.ok || !response.body) return
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let buffer = ''
        while (!controller.signal.aborted) {
          const { value, done } = await reader.read()
          if (done) break
          buffer += decoder.decode(value, { stream: true })
          const messages = buffer.split('\n\n')
          buffer = messages.pop() ?? ''
          for (const message of messages) {
            const dataLine = message
              .split('\n')
              .find((line) => line.startsWith('data:'))
            if (!dataLine) continue
            const event = JSON.parse(dataLine.slice(5).trim()) as
              | ChangedEvent
              | Record<string, never>
            if (!('store' in event)) continue
            void queryClient.invalidateQueries({
              queryKey: [event.store, workspaceId],
            })
          }
        }
      } catch {
        if (!controller.signal.aborted) {
          retry = setTimeout(() => void subscribe(), 2_000)
        }
      }
    }

    void subscribe()
    return () => {
      controller.abort()
      if (retry) clearTimeout(retry)
    }
  }, [fetchWithWorkspace, queryClient, workspaceId])
}

function faviconSources(url: string, faviconUrl?: string) {
  try {
    const pageUrl = new URL(url)
    const sources = [
      faviconUrl,
      `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(pageUrl.origin)}&sz=64`,
      new URL('/favicon.ico', pageUrl).toString(),
    ].filter((source): source is string => Boolean(source))
    return [...new Set(sources)].map(
      (source) => `/api/pages/favicon?url=${encodeURIComponent(source)}`,
    )
  } catch {
    return []
  }
}

function Favicon({
  url,
  faviconUrl,
  size = 'sm',
}: {
  url: string
  faviconUrl?: string
  size?: 'sm' | 'lg'
}) {
  const sources = useMemo(
    () => faviconSources(url, faviconUrl),
    [faviconUrl, url],
  )
  const [sourceIndex, setSourceIndex] = useState(0)

  useEffect(() => setSourceIndex(0), [sources])

  const source = sources[sourceIndex]
  if (!source) {
    return (
      <Globe
        className={`text-muted-foreground ${size === 'lg' ? 'size-5' : 'size-4'} shrink-0`}
      />
    )
  }
  return (
    <img
      src={source}
      alt=""
      className={`${size === 'lg' ? 'size-5' : 'size-4'} shrink-0 rounded-sm object-contain`}
      onError={() => setSourceIndex((index) => index + 1)}
    />
  )
}

function SpaceEditorDialog({
  mode,
  space,
  onClose,
  onSave,
}: {
  mode: 'rename' | 'emoji' | null
  space?: Space
  onClose: () => void
  onSave: (value: { name?: string; emoji?: string }) => Promise<void>
}) {
  const [name, setName] = useState(space?.name ?? '')
  const [emoji, setEmoji] = useState(space?.emoji ?? '🧭')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setName(space?.name ?? '')
    setEmoji(space?.emoji ?? '🧭')
  }, [space, mode])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    try {
      await onSave(mode === 'rename' ? { name } : { emoji })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={mode !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sm">
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>
              {mode === 'rename' ? 'Rename space' : 'Change emoji'}
            </DialogTitle>
            <DialogDescription>
              {mode === 'rename'
                ? 'Give this space a short, recognizable name.'
                : 'Pick a symbol for this space.'}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            {mode === 'rename' ? (
              <Input
                aria-label="Space name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoFocus
                required
                maxLength={80}
              />
            ) : (
              <div className="grid gap-3">
                <div className="grid grid-cols-8 gap-1">
                  {EMOJI_PRESETS.map((item) => (
                    <Button
                      key={item}
                      type="button"
                      variant={emoji === item ? 'secondary' : 'ghost'}
                      size="icon-sm"
                      onClick={() => setEmoji(item)}
                    >
                      {item}
                    </Button>
                  ))}
                </div>
                <Input
                  aria-label="Custom emoji"
                  value={emoji}
                  onChange={(event) => setEmoji(event.target.value)}
                  maxLength={8}
                  required
                />
              </div>
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function NewSpacePopover({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (value: { name: string; emoji: string }) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('✨')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    try {
      await onCreate({ name, emoji })
      setName('')
      setEmoji('✨')
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <IconButton label="New space" variant="ghost" size="sm" tooltip>
          <Plus />
        </IconButton>
      </PopoverTrigger>
      <PopoverContent size="sm" align="end">
        <form className="grid gap-3" onSubmit={submit}>
          <PopoverHeader>
            <PopoverTitle>New space</PopoverTitle>
            <PopoverDescription>
              Group saved pages and open tabs around a context.
            </PopoverDescription>
          </PopoverHeader>
          <Input
            aria-label="New space name"
            placeholder="Space name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={80}
          />
          <div className="grid grid-cols-8 gap-1">
            {EMOJI_PRESETS.map((item) => (
              <Button
                key={item}
                type="button"
                variant={emoji === item ? 'secondary' : 'ghost'}
                size="icon-sm"
                onClick={() => setEmoji(item)}
              >
                {item}
              </Button>
            ))}
          </div>
          <Input
            aria-label="Custom space emoji"
            value={emoji}
            onChange={(event) => setEmoji(event.target.value)}
            maxLength={8}
            required
          />
          <Button type="submit" size="sm" loading={saving}>
            Create space
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}

function ReaderView({
  tab,
  activeSpaceId,
  openTab,
}: {
  tab: BrowserTab
  activeSpaceId: string
  openTab: (url: string, spaceId: string) => void
}) {
  const api = useApi()
  const query = useQuery({
    queryKey: ['page', tab.id, tab.reloadToken],
    queryFn: () =>
      api<{
        url: string
        title: string
        markdown: string
        scrapedAt: string
        cached: boolean
      }>(`/api/pages/read?tabId=${encodeURIComponent(tab.id)}`),
    retry: false,
  })

  if (query.isPending) {
    return (
      <div className="text-muted-foreground grid h-full place-items-center">
        <LoaderCircle className="size-5 animate-spin" />
      </div>
    )
  }
  if (query.error instanceof BrowserApiError) {
    const credentialMissing = query.error.code === 'credential_missing'
    return (
      <div className="grid h-full place-items-center p-8">
        <div className="max-w-md text-center">
          <Globe className="text-muted-foreground mx-auto mb-4 size-8" />
          <h2 className="text-base font-medium">
            {credentialMissing
              ? 'Reader view needs Firecrawl'
              : 'Reader view is unavailable'}
          </h2>
          <p className="text-muted-foreground mt-2 text-sm">
            {credentialMissing
              ? 'Add FIRECRAWL_API_KEY in aivault, then refresh this page.'
              : query.error.message}
          </p>
        </div>
      </div>
    )
  }
  if (!query.data) return null

  return (
    <article className="prose prose-neutral dark:prose-invert mx-auto max-w-[65ch] px-8 py-10 text-sm">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          a: ({ href, children, ...props }) => (
            <a
              {...props}
              href={href}
              onClick={(event) => {
                if (!href) return
                event.preventDefault()
                try {
                  openTab(new URL(href, tab.url).toString(), activeSpaceId)
                } catch {
                  // Ignore malformed links from scraped markdown.
                }
              }}
            >
              {children}
            </a>
          ),
        }}
      >
        {query.data.markdown}
      </ReactMarkdown>
    </article>
  )
}

function PageSurface({
  tab,
  activeSpaceId,
  openTab,
  surfaceOccluded,
  focusLocationToken,
  historyCommand,
  onToggleSidebar,
  sidebarVisible,
}: {
  tab: BrowserTab
  activeSpaceId: string
  openTab: (url: string, spaceId: string) => void
  surfaceOccluded: boolean
  focusLocationToken: number
  historyCommand?: {
    id: number
    type: 'back' | 'forward' | 'reload'
  }
  onToggleSidebar: () => void
  sidebarVisible: boolean
}) {
  const api = useApi()
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()
  const {
    available,
    create,
    destroy,
    goBack,
    goForward,
    navigate,
    onNavState,
    reload,
    setBounds,
    setVisible,
  } = useHostWebSurface()
  const surfaceId = useMemo(() => sanitizeSurfaceId(tab.id), [tab.id])
  const initialUrl = useRef(tab.url)
  const contentSlot = useRef<HTMLDivElement>(null)
  const latestBounds = useRef<HostWebSurfaceBounds | null>(null)
  const addressInputRef = useRef<HTMLInputElement>(null)
  const latestVisible = useRef(false)
  const surfaceLifecycle = useRef<Promise<void>>(Promise.resolve())
  const previousReloadToken = useRef(tab.reloadToken)
  const metadataQueue = useRef<Promise<unknown>>(Promise.resolve())
  const lastMetadata = useRef({
    url: tab.url,
    title: tab.title,
    faviconUrl: tab.faviconUrl ?? null,
  })
  const [bounds, updateBounds] = useState<HostWebSurfaceBounds | null>(null)
  const [surfaceReady, setSurfaceReady] = useState(false)
  const [addressValue, setAddressValue] = useState(tab.url)
  const [navigation, setNavigation] =
    useState<HostWebSurfaceNavigationState | null>(null)
  const { data: bookmarks } = useQuery({
    queryKey: ['bookmarks', workspaceId],
    queryFn: () => api<{ bookmarks: Bookmark[] }>('/api/bookmarks'),
  })
  const probe = useQuery({
    queryKey: ['probe', tab.url, tab.reloadToken],
    queryFn: () =>
      api<{
        embeddable: boolean
        finalUrl: string
        title?: string
        faviconUrl?: string
      }>(`/api/pages/probe?url=${encodeURIComponent(tab.url)}`),
    retry: false,
  })
  const effectiveMode =
    tab.mode === 'reader' || (!available && probe.data?.embeddable === false)
      ? 'reader'
      : 'live'
  const surfaceVisible = effectiveMode === 'live' && !surfaceOccluded
  const hasUsableBounds =
    bounds !== null && bounds.width > 0 && bounds.height > 0
  const savedBookmark = bookmarks?.bookmarks.find(
    (bookmark) => bookmark.spaceId === tab.spaceId && bookmark.url === tab.url,
  )

  useLayoutEffect(() => {
    const element = contentSlot.current
    if (!element) return
    const measure = () => {
      const rect = element.getBoundingClientRect()
      const next = {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      }
      latestBounds.current = next
      updateBounds((current) =>
        current &&
        current.x === next.x &&
        current.y === next.y &&
        current.width === next.width &&
        current.height === next.height
          ? current
          : next,
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    latestVisible.current = surfaceVisible
    if (available && surfaceReady) {
      void setVisible(surfaceId, surfaceVisible).catch(() => undefined)
    }
  }, [available, setVisible, surfaceId, surfaceReady, surfaceVisible])

  useEffect(() => {
    if (!available || !hasUsableBounds) return
    const creationBounds = latestBounds.current
    if (!creationBounds) return
    let disposed = false
    let ownsSurface = false

    surfaceLifecycle.current = surfaceLifecycle.current
      .catch(() => undefined)
      .then(async () => {
        if (disposed) return
        await create(surfaceId, initialUrl.current, creationBounds)
        ownsSurface = true
        if (disposed) {
          await destroy(surfaceId).catch(() => undefined)
          ownsSurface = false
          return
        }
        setSurfaceReady(true)
        const currentBounds = latestBounds.current
        if (currentBounds) await setBounds(surfaceId, currentBounds)
        await setVisible(surfaceId, latestVisible.current)
      })
      .catch((error: unknown) => {
        if (!disposed) {
          console.error('Failed to create the browser web surface:', error)
          setSurfaceReady(false)
        }
      })

    return () => {
      disposed = true
      setSurfaceReady(false)
      surfaceLifecycle.current = surfaceLifecycle.current
        .catch(() => undefined)
        .then(async () => {
          if (!ownsSurface) return
          await destroy(surfaceId).catch(() => undefined)
          ownsSurface = false
        })
    }
  }, [
    available,
    create,
    destroy,
    hasUsableBounds,
    setBounds,
    setVisible,
    surfaceId,
  ])

  useEffect(() => {
    if (!available || !surfaceReady || !bounds) return
    void setBounds(surfaceId, bounds).catch(() => undefined)
  }, [available, bounds, setBounds, surfaceId, surfaceReady])

  useEffect(() => {
    if (!available) return
    return onNavState((state) => {
      if (state.surfaceId !== surfaceId) return
      setNavigation(state)
      const metadata = {
        url: state.url,
        title: state.title,
        faviconUrl: state.faviconUrl ?? null,
      }
      if (
        metadata.url === lastMetadata.current.url &&
        metadata.title === lastMetadata.current.title &&
        metadata.faviconUrl === lastMetadata.current.faviconUrl
      ) {
        return
      }
      lastMetadata.current = metadata
      metadataQueue.current = metadataQueue.current
        .then(() =>
          api<BrowserTab>(`/api/tabs/${tab.id}`, {
            method: 'PATCH',
            body: JSON.stringify(metadata),
          }),
        )
        .catch(() => undefined)
    })
  }, [api, available, onNavState, surfaceId, tab.id])

  useEffect(() => {
    if (tab.reloadToken === previousReloadToken.current) return
    previousReloadToken.current = tab.reloadToken
    if (available && surfaceReady) {
      void reload(surfaceId).catch(() => undefined)
    }
  }, [available, reload, surfaceId, surfaceReady, tab.reloadToken])

  const toolbarUrl = available ? (navigation?.url ?? tab.url) : tab.url
  const toolbarTitle = available
    ? navigation?.title || tab.title
    : (probe.data?.title ?? tab.title)

  useEffect(() => {
    setAddressValue(toolbarUrl)
  }, [toolbarUrl])

  useEffect(() => {
    if (focusLocationToken === 0) return
    addressInputRef.current?.focus()
  }, [focusLocationToken])

  const refreshPage = useCallback(async () => {
    if (available && surfaceReady && effectiveMode === 'live') {
      await reload(surfaceId)
      return
    }
    await api(`/api/tabs/${tab.id}/refresh`, { method: 'POST' })
    await queryClient.invalidateQueries({
      queryKey: ['tabs', workspaceId],
    })
  }, [
    api,
    available,
    effectiveMode,
    queryClient,
    reload,
    surfaceId,
    surfaceReady,
    tab.id,
    workspaceId,
  ])

  useEffect(() => {
    if (!historyCommand) return
    if (
      historyCommand.type === 'back' &&
      available &&
      surfaceReady &&
      navigation?.canGoBack
    ) {
      void goBack(surfaceId).catch(() => undefined)
    } else if (
      historyCommand.type === 'forward' &&
      available &&
      surfaceReady &&
      navigation?.canGoForward
    ) {
      void goForward(surfaceId).catch(() => undefined)
    } else if (historyCommand.type === 'reload') {
      void refreshPage().catch(() => undefined)
    }
  }, [
    available,
    goBack,
    goForward,
    historyCommand,
    navigation?.canGoBack,
    navigation?.canGoForward,
    refreshPage,
    surfaceId,
    surfaceReady,
  ])

  const updateMode = (mode: 'live' | 'reader') => {
    const patch = () =>
      api<BrowserTab>(`/api/tabs/${tab.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ mode }),
      })
    if (available) {
      metadataQueue.current = metadataQueue.current
        .then(patch)
        .catch(() => undefined)
    } else {
      void patch()
    }
  }

  async function submitAddress(event: FormEvent) {
    event.preventDefault()
    const url = normalizeNavigationInput(addressValue)
    setAddressValue(url)
    if (available && surfaceReady && effectiveMode === 'live') {
      await navigate(surfaceId, url)
      return
    }
    await api<BrowserTab>(`/api/tabs/${tab.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        url,
        title: titleFromUrl(url),
        faviconUrl: null,
      }),
    })
    await queryClient.invalidateQueries({
      queryKey: ['tabs', workspaceId],
    })
  }

  async function toggleBookmark() {
    if (savedBookmark) {
      await api(`/api/bookmarks/${savedBookmark.id}`, { method: 'DELETE' })
    } else {
      await api('/api/bookmarks', {
        method: 'POST',
        body: JSON.stringify({ tabId: tab.id }),
      })
    }
    await queryClient.invalidateQueries({
      queryKey: ['bookmarks', workspaceId],
    })
  }

  let displayValue = toolbarTitle
  try {
    displayValue = new URL(toolbarUrl).hostname.replace(/^www\./, '')
  } catch {
    // Keep the page title while navigation metadata settles.
  }

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
      <BrowserToolbar
        addressInputRef={addressInputRef}
        addressValue={addressValue}
        canGoBack={
          available && surfaceReady && effectiveMode === 'live'
            ? navigation?.canGoBack
            : false
        }
        canGoForward={
          available && surfaceReady && effectiveMode === 'live'
            ? navigation?.canGoForward
            : false
        }
        displayValue={displayValue}
        favicon={
          <Favicon
            url={toolbarUrl}
            faviconUrl={navigation?.faviconUrl ?? tab.faviconUrl}
          />
        }
        loading={navigation?.loading}
        onAddressChange={setAddressValue}
        onAddressReset={() => setAddressValue(toolbarUrl)}
        onAddressSubmit={(event) => void submitAddress(event)}
        onBack={() => void goBack(surfaceId).catch(() => undefined)}
        onForward={() => void goForward(surfaceId).catch(() => undefined)}
        onOpenExternal={() =>
          sendToMoldable({ type: 'moldable:open-url', url: toolbarUrl })
        }
        onRefresh={() => void refreshPage()}
        onToggleBookmark={() => void toggleBookmark()}
        onToggleReader={() =>
          updateMode(effectiveMode === 'reader' ? 'live' : 'reader')
        }
        onToggleSidebar={onToggleSidebar}
        reader={effectiveMode === 'reader'}
        saved={Boolean(savedBookmark)}
        sidebarVisible={sidebarVisible}
      />
      {!available && probe.data?.embeddable === false ? (
        <div className="border-border bg-muted/40 flex shrink-0 items-center justify-between gap-3 border-b px-3 py-1.5 text-xs">
          <span>This site can&apos;t be embedded — showing reader view</span>
          <Button
            variant="ghost"
            size="xs"
            onClick={() =>
              sendToMoldable({ type: 'moldable:open-url', url: tab.url })
            }
          >
            Open externally
          </Button>
        </div>
      ) : null}
      <div
        ref={contentSlot}
        className={`${surfaceOccluded ? 'bg-background' : 'bg-transparent'} min-h-0 flex-1 overflow-auto`}
      >
        {effectiveMode === 'live' ? (
          available ? null : (
            <iframe
              key={`${tab.id}-${tab.reloadToken}`}
              src={tab.url}
              title={tab.title}
              className="h-full w-full border-0"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
            />
          )
        ) : (
          <ReaderView
            tab={tab}
            activeSpaceId={activeSpaceId}
            openTab={openTab}
          />
        )}
      </div>
    </div>
  )
}

function NewTabView({
  bookmarks,
  focusLocationToken,
  onOpen,
  onToggleSidebar,
  sidebarVisible,
}: {
  bookmarks: Bookmark[]
  focusLocationToken: number
  onOpen: (url: string) => void
  onToggleSidebar: () => void
  sidebarVisible: boolean
}) {
  const [value, setValue] = useState('')
  const addressInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    addressInputRef.current?.focus()
  }, [focusLocationToken])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!value.trim()) return
    onOpen(value)
    setValue('')
  }
  return (
    <div className="bg-background flex h-full min-h-0 flex-col">
      <BrowserToolbar
        addressInputRef={addressInputRef}
        addressValue={value}
        displayValue={value}
        onAddressChange={setValue}
        onAddressReset={() => undefined}
        onAddressSubmit={submit}
        onToggleSidebar={onToggleSidebar}
        sidebarVisible={sidebarVisible}
      />
      <div className="grid min-h-0 flex-1 place-items-center overflow-auto p-8">
        {bookmarks.length > 0 ? (
          <div className="w-full max-w-xl">
            <p className="text-muted-foreground mb-3 text-center text-xs font-medium">
              Favorites
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {bookmarks.map((bookmark) => (
                <button
                  key={bookmark.id}
                  type="button"
                  className="border-border/60 bg-muted/20 hover:bg-accent focus-visible:ring-ring flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-xl border p-3 text-center text-xs transition-colors focus-visible:outline-none focus-visible:ring-2"
                  onClick={() => onOpen(bookmark.url)}
                >
                  <Favicon
                    url={bookmark.url}
                    faviconUrl={bookmark.faviconUrl}
                  />
                  <span className="w-full truncate">{bookmark.title}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-muted-foreground text-center">
            <div className="mb-3 text-3xl">🧭</div>
            <p className="text-sm">Search or enter a URL above</p>
          </div>
        )}
      </div>
    </div>
  )
}

export function App() {
  useBrowserEvents()
  const api = useApi()
  const { workspaceId } = useWorkspace()
  const queryClient = useQueryClient()
  const [activeSpaceId, setActiveSpaceId] = useState<string>()
  const [focusLocationToken, setFocusLocationToken] = useState(0)
  const [historyCommand, setHistoryCommand] = useState<{
    id: number
    type: 'back' | 'forward' | 'reload'
  }>()
  const [newTabOpen, setNewTabOpen] = useState(false)
  const [sidebarVisible, setSidebarVisible] = useState(true)
  const [hostOverlayOpen, setHostOverlayOpen] = useState(false)
  const [hostChatExpanded, setHostChatExpanded] = useState(false)
  const [hostNativeSurfaceLayered, setHostNativeSurfaceLayered] =
    useState(false)
  const [spaceEditor, setSpaceEditor] = useState<'rename' | 'emoji' | null>(
    null,
  )
  const [createSpaceOpen, setCreateSpaceOpen] = useState(false)
  const [deleteSpaceOpen, setDeleteSpaceOpen] = useState(false)
  const closedTabs = useRef<BrowserTab[]>([])
  const surfaceOccluded = isSurfaceOccluded({
    spaceEditorOpen: spaceEditor !== null,
    deleteSpaceOpen,
    createSpaceOpen,
    hostOverlayOpen:
      hostOverlayOpen || (hostChatExpanded && !hostNativeSurfaceLayered),
  })

  useEffect(() => {
    sendToMoldable({
      type: 'moldable:set-window-shortcuts',
      shortcuts: BROWSER_WINDOW_SHORTCUTS,
      defaults: {
        commandMenu: true,
        closeWindow: false,
      },
    })
    return () => {
      sendToMoldable({
        type: 'moldable:set-window-shortcuts',
        shortcuts: [],
        defaults: {
          commandMenu: true,
          closeWindow: true,
        },
      })
    }
  }, [])

  useEffect(() => {
    const handleHostMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return
      const occluded = hostSurfaceOcclusionFromMessage(event.data)
      if (occluded !== null) setHostOverlayOpen(occluded)
      const chat = hostChatPresentationFromMessage(event.data)
      if (chat) {
        setHostChatExpanded(chat.expanded)
        setHostNativeSurfaceLayered(chat.nativeSurfaceLayered)
      }
    }
    window.addEventListener('message', handleHostMessage)
    return () => window.removeEventListener('message', handleHostMessage)
  }, [])

  useEffect(() => {
    if (hostNativeSurfaceLayered) {
      document.documentElement.dataset.browserNativeChat = 'layered'
    } else {
      delete document.documentElement.dataset.browserNativeChat
    }
    return () => {
      delete document.documentElement.dataset.browserNativeChat
    }
  }, [hostNativeSurfaceLayered])

  const spacesQuery = useQuery({
    queryKey: ['spaces', workspaceId],
    queryFn: () => api<{ spaces: Space[] }>('/api/spaces'),
  })
  const tabsQuery = useQuery({
    queryKey: ['tabs', workspaceId],
    queryFn: () => api<TabsData>('/api/tabs'),
  })
  const bookmarksQuery = useQuery({
    queryKey: ['bookmarks', workspaceId],
    queryFn: () => api<{ bookmarks: Bookmark[] }>('/api/bookmarks'),
  })
  // Drive contract: single-slot navigation intent queued by browser.ui.navigate.
  // Refetched via SSE and `moldable:app-api-changed` invalidations.
  const uiIntentQuery = useQuery({
    queryKey: ['ui-intent', workspaceId],
    queryFn: () => api<UiIntent | null>('/api/moldable/ui-intent'),
  })
  const seenIntentIds = useRef<Set<string>>(new Set())

  const spaces = useMemo(
    () => spacesQuery.data?.spaces ?? [],
    [spacesQuery.data?.spaces],
  )
  useEffect(() => {
    if (
      spaces.length > 0 &&
      (!activeSpaceId || !spaces.some((space) => space.id === activeSpaceId))
    ) {
      setActiveSpaceId(spaces[0].id)
    }
  }, [activeSpaceId, spaces])

  const activeSpace =
    spaces.find((space) => space.id === activeSpaceId) ?? spaces[0]
  const allTabs = useMemo(
    () => tabsQuery.data?.tabs ?? [],
    [tabsQuery.data?.tabs],
  )
  const allBookmarks = useMemo(
    () => bookmarksQuery.data?.bookmarks ?? [],
    [bookmarksQuery.data?.bookmarks],
  )
  const tabs = useMemo(
    () => allTabs.filter((tab) => tab.spaceId === activeSpace?.id),
    [activeSpace?.id, allTabs],
  )
  const bookmarks = useMemo(
    () =>
      allBookmarks.filter((bookmark) => bookmark.spaceId === activeSpace?.id),
    [activeSpace?.id, allBookmarks],
  )
  const activeTabId = activeSpace
    ? tabsQuery.data?.activeTabIdBySpace[activeSpace.id]
    : undefined
  const activeTab = tabs.find((tab) => tab.id === activeTabId)
  const browserCommands = useMemo<AppCommand[]>(
    () => [
      {
        id: 'browser.new-tab',
        label: 'Search or Enter URL',
        description: 'Open a blank tab and focus the address bar',
        shortcut: 'T',
        icon: 'search',
        group: 'Browser',
        action: {
          type: 'message',
          command: 'new-tab',
          payload: null,
        },
      },
      ...allTabs.map(
        (tab): AppCommand => ({
          id: `browser.switch-tab:${tab.id}`,
          label: tab.title,
          description: tab.url,
          icon: 'globe',
          group: 'Open Tabs',
          ...(tab.id === activeTab?.id
            ? {
                indicator: {
                  label: 'Current tab',
                  color: 'var(--primary)',
                },
              }
            : {}),
          action: {
            type: 'message',
            command: 'switch-tab',
            payload: { tabId: tab.id },
          },
        }),
      ),
      ...allBookmarks.map(
        (bookmark): AppCommand => ({
          id: `browser.open-favorite:${bookmark.id}`,
          label: bookmark.title,
          description: bookmark.url,
          icon: 'star',
          group: 'Favorites',
          action: {
            type: 'message',
            command: 'open-favorite',
            payload: {
              spaceId: bookmark.spaceId,
              url: bookmark.url,
            },
          },
        }),
      ),
    ],
    [activeTab?.id, allBookmarks, allTabs],
  )
  useMoldableAppCommands('browser', browserCommands)

  const invalidate = useCallback(
    (store: 'spaces' | 'tabs' | 'bookmarks') =>
      queryClient.invalidateQueries({ queryKey: [store, workspaceId] }),
    [queryClient, workspaceId],
  )

  const createSpace = useMutation({
    mutationFn: (value: { name: string; emoji: string }) =>
      api<Space>('/api/spaces', {
        method: 'POST',
        body: JSON.stringify(value),
      }),
    onSuccess: async (space) => {
      await invalidate('spaces')
      setActiveSpaceId(space.id)
    },
  })

  const openTab = useCallback(
    async (url: string, spaceId = activeSpace?.id) => {
      if (!spaceId) return
      await api('/api/tabs', {
        method: 'POST',
        body: JSON.stringify({ url, spaceId, activate: true }),
      })
      setNewTabOpen(false)
      await invalidate('tabs')
    },
    [activeSpace?.id, api, invalidate],
  )

  const activateTab = useCallback(
    async (tabId: string) => {
      await api(`/api/tabs/${tabId}/activate`, { method: 'POST' })
      setNewTabOpen(false)
      await invalidate('tabs')
    },
    [api, invalidate],
  )

  const closeTab = useCallback(
    async (tabId: string) => {
      const tab = allTabs.find((item) => item.id === tabId)
      if (tab) closedTabs.current.unshift(tab)
      await api(`/api/tabs/${tabId}`, { method: 'DELETE' })
      if (tabs.length <= 1) setNewTabOpen(true)
      await invalidate('tabs')
    },
    [allTabs, api, invalidate, tabs.length],
  )

  async function removeBookmark(bookmarkId: string) {
    await api(`/api/bookmarks/${bookmarkId}`, { method: 'DELETE' })
    await invalidate('bookmarks')
  }

  async function moveBookmark(bookmark: Bookmark, spaceId: string) {
    await api('/api/bookmarks', {
      method: 'POST',
      body: JSON.stringify({
        url: bookmark.url,
        title: bookmark.title,
        spaceId,
      }),
    })
    await removeBookmark(bookmark.id)
  }

  async function updateActiveSpace(value: { name?: string; emoji?: string }) {
    if (!activeSpace) return
    await api(`/api/spaces/${activeSpace.id}`, {
      method: 'PATCH',
      body: JSON.stringify(value),
    })
    await invalidate('spaces')
  }

  function startNewTab() {
    setNewTabOpen(true)
    setFocusLocationToken((token) => token + 1)
  }

  const sendHistoryCommand = useCallback(
    (type: 'back' | 'forward' | 'reload') => {
      setHistoryCommand((command) => ({
        id: (command?.id ?? 0) + 1,
        type,
      }))
    },
    [],
  )

  function runBrowserShortcut(shortcut: BrowserShortcut) {
    if (shortcut.type === 'new-tab') {
      startNewTab()
    } else if (shortcut.type === 'focus-location') {
      focusLocation()
    } else if (shortcut.type === 'close-tab') {
      if (newTabOpen) setNewTabOpen(false)
      else if (activeTab) void closeTab(activeTab.id)
    } else if (shortcut.type === 'reload') {
      if (activeTab && !newTabOpen) sendHistoryCommand('reload')
    } else if (shortcut.type === 'go-back') {
      if (activeTab && !newTabOpen) sendHistoryCommand('back')
    } else if (shortcut.type === 'go-forward') {
      if (activeTab && !newTabOpen) sendHistoryCommand('forward')
    } else if (shortcut.type === 'toggle-sidebar') {
      setSidebarVisible((visible) => !visible)
    } else if (shortcut.type === 'reopen-closed-tab') {
      const closed = closedTabs.current.shift()
      if (closed) void openTab(closed.url, closed.spaceId)
    } else if (shortcut.type === 'select-tab') {
      const index = shortcut.index === 8 ? tabs.length - 1 : shortcut.index
      const tab = tabs[index]
      if (tab) void activateTab(tab.id)
    } else {
      const currentIndex = activeTab
        ? tabs.findIndex((tab) => tab.id === activeTab.id)
        : -1
      const offset = shortcut.type === 'next-tab' ? 1 : -1
      const index = (currentIndex + offset + tabs.length) % tabs.length
      const tab = tabs[index]
      if (tab) void activateTab(tab.id)
    }
  }

  useMoldableCommands({
    'new-tab': startNewTab,
    'focus-location': () => runBrowserShortcut({ type: 'focus-location' }),
    'close-tab': () => runBrowserShortcut({ type: 'close-tab' }),
    reload: () => runBrowserShortcut({ type: 'reload' }),
    'go-back': () => runBrowserShortcut({ type: 'go-back' }),
    'go-forward': () => runBrowserShortcut({ type: 'go-forward' }),
    'toggle-sidebar': () => runBrowserShortcut({ type: 'toggle-sidebar' }),
    'reopen-closed-tab': () =>
      runBrowserShortcut({ type: 'reopen-closed-tab' }),
    'next-tab': () => runBrowserShortcut({ type: 'next-tab' }),
    'previous-tab': () => runBrowserShortcut({ type: 'previous-tab' }),
    ...Object.fromEntries(
      Array.from({ length: 9 }, (_, index) => [
        `select-tab-${index + 1}`,
        () => runBrowserShortcut({ type: 'select-tab', index }),
      ]),
    ),
    'open-favorite': (payload) => {
      const value = payload as
        | { spaceId?: unknown; url?: unknown }
        | null
        | undefined
      if (typeof value?.url === 'string' && typeof value.spaceId === 'string') {
        void openTab(value.url, value.spaceId)
      }
    },
    'switch-tab': (payload) => {
      const tabId = (payload as { tabId?: unknown } | null)?.tabId
      if (typeof tabId !== 'string') return
      const tab = allTabs.find((item) => item.id === tabId)
      if (!tab) return
      setActiveSpaceId(tab.spaceId)
      void activateTab(tab.id)
    },
  })

  const onBrowserKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const shortcut = browserShortcutFromEvent(event)
    if (!shortcut) return
    event.preventDefault()
    runBrowserShortcut(shortcut)
  })

  useEffect(() => {
    window.addEventListener('keydown', onBrowserKeyDown)
    return () => window.removeEventListener('keydown', onBrowserKeyDown)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- Effect Events are stable and must be omitted from dependencies.

  useEffect(() => {
    const intent = uiIntentQuery.data
    if (!intent || seenIntentIds.current.has(intent.id)) return
    seenIntentIds.current.add(intent.id)

    if (intent.view === 'space' && intent.entityId) {
      setActiveSpaceId(intent.entityId)
      setNewTabOpen(false)
    } else if (intent.view === 'tab' && intent.entityId) {
      const tab = allTabs.find((item) => item.id === intent.entityId)
      if (tab) {
        setActiveSpaceId(tab.spaceId)
        setNewTabOpen(false)
        void api(`/api/tabs/${tab.id}/activate`, { method: 'POST' }).then(() =>
          invalidate('tabs'),
        )
      }
    }

    void api(`/api/moldable/ui-intent?id=${encodeURIComponent(intent.id)}`, {
      method: 'DELETE',
    })
  }, [allTabs, api, invalidate, uiIntentQuery.data])

  if (
    spacesQuery.isPending ||
    tabsQuery.isPending ||
    bookmarksQuery.isPending
  ) {
    return (
      <div className="bg-background text-muted-foreground grid h-screen place-items-center">
        <LoaderCircle className="size-5 animate-spin" />
      </div>
    )
  }

  return (
    <div
      className={`${hostNativeSurfaceLayered ? 'bg-transparent' : 'bg-muted/45'} text-foreground flex h-screen min-h-0 overflow-hidden`}
    >
      {sidebarVisible ? (
        <aside className="bg-muted/35 relative flex w-[15.5rem] shrink-0 flex-col">
          <Toolbar
            position="top"
            variant="plain"
            material="none"
            aria-label="Window title bar"
            className="absolute inset-x-0 top-0 border-0"
          />
          <div
            className="relative px-3 pb-2"
            style={{
              paddingTop: 'max(0.5rem, var(--window-titlebar-height, 0px))',
              paddingInlineStart:
                'max(0.75rem, var(--window-control-inset-inline-start, 0px))',
            }}
          >
            {bookmarks.length > 0 ? (
              <div className="mb-3 grid grid-cols-4 gap-2">
                {bookmarks.slice(0, 8).map((bookmark) => (
                  <ContextMenu key={bookmark.id}>
                    <ContextMenuTrigger asChild>
                      <button
                        type="button"
                        title={bookmark.title}
                        aria-label={`Open ${bookmark.title}`}
                        className="bg-background/45 hover:bg-background/80 focus-visible:ring-ring shadow-xs grid h-11 cursor-pointer place-items-center rounded-xl transition-[background-color,transform] hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2"
                        onClick={() => void openTab(bookmark.url)}
                      >
                        <Favicon
                          url={bookmark.url}
                          faviconUrl={bookmark.faviconUrl}
                          size="lg"
                        />
                      </button>
                    </ContextMenuTrigger>
                    <ContextMenuContent>
                      <ContextMenuItem
                        onSelect={() => void openTab(bookmark.url)}
                      >
                        Open
                      </ContextMenuItem>
                      <ContextMenuItem
                        onSelect={() => void removeBookmark(bookmark.id)}
                      >
                        Unpin favorite
                      </ContextMenuItem>
                      <ContextMenuSub>
                        <ContextMenuSubTrigger>
                          Move to space
                        </ContextMenuSubTrigger>
                        <ContextMenuSubContent>
                          {spaces
                            .filter((space) => space.id !== bookmark.spaceId)
                            .map((space) => (
                              <ContextMenuItem
                                key={space.id}
                                onSelect={() =>
                                  void moveBookmark(bookmark, space.id)
                                }
                              >
                                {space.emoji} {space.name}
                              </ContextMenuItem>
                            ))}
                        </ContextMenuSubContent>
                      </ContextMenuSub>
                    </ContextMenuContent>
                  </ContextMenu>
                ))}
              </div>
            ) : null}

            {activeSpace ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="hover:bg-background/45 focus-visible:ring-ring flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2"
                  >
                    <span>{activeSpace.emoji}</span>
                    <span className="min-w-0 flex-1 truncate text-left">
                      {activeSpace.name}
                    </span>
                    <ChevronDown className="text-muted-foreground size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem onSelect={() => setSpaceEditor('rename')}>
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setSpaceEditor('emoji')}>
                    Change emoji
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setCreateSpaceOpen(true)}>
                    New space
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={activeSpace.id === spaces[0]?.id}
                    onSelect={() => setDeleteSpaceOpen(true)}
                  >
                    Delete space
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>

          <div className="scrollbar-hide min-h-0 flex-1 overflow-y-auto px-3">
            <button
              type="button"
              className="text-muted-foreground hover:bg-background/45 hover:text-foreground focus-visible:ring-ring mb-1 flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2"
              onClick={startNewTab}
            >
              <Plus className="size-4" />
              <span>New Tab</span>
              <kbd className="ml-auto text-[10px] opacity-60">⌘T</kbd>
            </button>
            <Separator className="mb-2" />
            <div className="grid gap-0.5 pb-3">
              {tabs.map((tab) => (
                <ContextMenu key={tab.id}>
                  <ContextMenuTrigger asChild>
                    <div
                      className={`group flex w-full min-w-0 items-center rounded-lg text-sm transition-colors ${
                        !newTabOpen && tab.id === activeTab?.id
                          ? 'bg-background/80 text-foreground shadow-xs'
                          : 'text-foreground hover:bg-background/50'
                      }`}
                    >
                      <button
                        type="button"
                        title={tab.title}
                        className="focus-visible:ring-ring flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg py-1.5 pl-2 pr-1 text-left focus-visible:outline-none focus-visible:ring-2"
                        onClick={() => void activateTab(tab.id)}
                      >
                        <Favicon url={tab.url} faviconUrl={tab.faviconUrl} />
                        <span className="min-w-0 flex-1 truncate">
                          {tab.title}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Close ${tab.title}`}
                        title="Close tab"
                        className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring mr-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-0 transition-opacity focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 group-hover:opacity-100"
                        onClick={() => void closeTab(tab.id)}
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  </ContextMenuTrigger>
                  <ContextMenuContent>
                    <ContextMenuItem
                      onSelect={() =>
                        void api(`/api/tabs/${tab.id}/refresh`, {
                          method: 'POST',
                        }).then(() => invalidate('tabs'))
                      }
                    >
                      Refresh
                    </ContextMenuItem>
                    <ContextMenuItem
                      onSelect={() =>
                        void api('/api/bookmarks', {
                          method: 'POST',
                          body: JSON.stringify({ tabId: tab.id }),
                        }).then(() => invalidate('bookmarks'))
                      }
                    >
                      Pin favorite
                    </ContextMenuItem>
                    <ContextMenuItem
                      onSelect={() =>
                        void navigator.clipboard.writeText(tab.url)
                      }
                    >
                      Copy URL
                    </ContextMenuItem>
                    <ContextMenuItem
                      onSelect={() =>
                        sendToMoldable({
                          type: 'moldable:open-url',
                          url: tab.url,
                        })
                      }
                    >
                      Open externally
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem
                      variant="destructive"
                      onSelect={() => void closeTab(tab.id)}
                    >
                      Close
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              ))}
            </div>
          </div>

          <div className="border-border/50 flex items-center gap-1 border-t p-2">
            <div className="scrollbar-hide flex min-w-0 flex-1 gap-1 overflow-x-auto">
              {spaces.map((space) => (
                <IconButton
                  key={space.id}
                  label={space.name}
                  tooltip
                  variant={space.id === activeSpace?.id ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => {
                    setActiveSpaceId(space.id)
                    setNewTabOpen(false)
                  }}
                >
                  <span>{space.emoji}</span>
                </IconButton>
              ))}
            </div>
            <NewSpacePopover
              open={createSpaceOpen}
              onOpenChange={setCreateSpaceOpen}
              onCreate={async (value) => {
                await createSpace.mutateAsync(value)
              }}
            />
          </div>
        </aside>
      ) : null}

      <main
        className={`border-border/70 m-2 min-w-0 flex-1 overflow-hidden rounded-xl border shadow-sm ${
          hostNativeSurfaceLayered ? 'bg-transparent' : 'bg-background'
        } ${sidebarVisible ? 'ml-0' : ''}`}
      >
        {activeSpace ? (
          newTabOpen || !activeTab ? (
            <NewTabView
              bookmarks={bookmarks}
              focusLocationToken={focusLocationToken}
              onOpen={(url) => void openTab(url)}
              onToggleSidebar={() => setSidebarVisible((visible) => !visible)}
              sidebarVisible={sidebarVisible}
            />
          ) : (
            <PageSurface
              key={activeTab.id}
              tab={activeTab}
              activeSpaceId={activeSpace.id}
              focusLocationToken={focusLocationToken}
              historyCommand={historyCommand}
              openTab={(url, spaceId) => void openTab(url, spaceId)}
              onToggleSidebar={() => setSidebarVisible((visible) => !visible)}
              sidebarVisible={sidebarVisible}
              surfaceOccluded={surfaceOccluded}
            />
          )
        ) : null}
      </main>

      <SpaceEditorDialog
        mode={spaceEditor}
        space={activeSpace}
        onClose={() => setSpaceEditor(null)}
        onSave={updateActiveSpace}
      />
      <ConfirmDialog
        open={deleteSpaceOpen}
        onOpenChange={setDeleteSpaceOpen}
        title="Delete this space?"
        description="Its open tabs and saved pages will move to your default space."
        confirmLabel="Delete space"
        variant="destructive"
        onConfirm={async () => {
          if (!activeSpace) return
          await api(`/api/spaces/${activeSpace.id}`, { method: 'DELETE' })
          setActiveSpaceId(spaces[0]?.id)
          await Promise.all([
            invalidate('spaces'),
            invalidate('tabs'),
            invalidate('bookmarks'),
          ])
        }}
      />
    </div>
  )
}
