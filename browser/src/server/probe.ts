import type { BrowserStores } from './stores'
import type { EmbedCacheEntry } from '@/shared/types'
import { requireHttpUrl } from '@/shared/url'

const PROBE_TTL_MS = 24 * 60 * 60 * 1000
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'

export type PageFetcher = (
  input: string,
  init?: RequestInit,
) => Promise<Response>

export function hasRestrictiveFrameHeaders(headers: Headers): boolean {
  const xFrameOptions = headers.get('x-frame-options') ?? ''
  if (/(?:^|[,\s])(?:deny|sameorigin)(?:$|[,\s])/i.test(xFrameOptions)) {
    return true
  }

  for (const name of [
    'content-security-policy',
    'content-security-policy-report-only',
  ]) {
    const policy = headers.get(name)
    if (!policy) continue
    for (const directive of policy.split(';')) {
      const match = directive.trim().match(/^frame-ancestors(?:\s+(.+))?$/i)
      if (!match) continue
      const sources = (match[1] ?? '').trim().split(/\s+/)
      const permissive = sources.includes('*') || sources.includes('https:')
      if (!permissive) return true
    }
  }
  return false
}

function pageMetadata(html: string, finalUrl: string) {
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)
  const iconMatch = html.match(
    /<link\b(?=[^>]*\brel=["'][^"']*\bicon\b[^"']*["'])(?=[^>]*\bhref=["']([^"']+)["'])[^>]*>/i,
  )
  const title = titleMatch?.[1]
    ?.replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  let faviconUrl: string | undefined
  try {
    faviconUrl = requireHttpUrl(
      new URL(iconMatch?.[1] ?? '/favicon.ico', finalUrl).toString(),
    )
  } catch {
    try {
      faviconUrl = requireHttpUrl(new URL('/favicon.ico', finalUrl).toString())
    } catch {
      faviconUrl = undefined
    }
  }
  return { title: title || undefined, faviconUrl }
}

async function fetchWithRedirectLimit(
  input: string,
  init: RequestInit,
  fetcher: PageFetcher,
  maxRedirects: number,
) {
  let url = requireHttpUrl(input)
  for (let redirects = 0; ; redirects += 1) {
    const response = await fetcher(url, { ...init, redirect: 'manual' })
    if (response.status < 300 || response.status >= 400) {
      return { response, finalUrl: url }
    }
    if (redirects >= maxRedirects) throw new Error('Too many redirects.')
    const location = response.headers.get('location')
    if (!location) return { response, finalUrl: url }
    url = requireHttpUrl(new URL(location, url).toString())
  }
}

export const fetchPage: PageFetcher = (input, init = {}) => fetch(input, init)

export async function probePage(
  input: string,
  stores: BrowserStores,
  fetcher: PageFetcher = fetchPage,
): Promise<EmbedCacheEntry> {
  const url = requireHttpUrl(input)
  const cache = await stores.readEmbedCache()
  const cached = cache[url]
  if (
    cached &&
    Date.now() - new Date(cached.checkedAt).getTime() < PROBE_TTL_MS
  ) {
    return cached
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 6_000)
  let entry: EmbedCacheEntry
  try {
    const { response, finalUrl } = await fetchWithRedirectLimit(
      url,
      {
        method: 'GET',
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
        credentials: 'omit',
      },
      fetcher,
      5,
    )
    const html = (await response.text()).slice(0, 1_000_000)
    const metadata = pageMetadata(html, finalUrl)
    entry = {
      embeddable: response.ok && !hasRestrictiveFrameHeaders(response.headers),
      finalUrl,
      ...metadata,
      checkedAt: nowIso(),
    }
  } catch {
    entry = {
      embeddable: false,
      finalUrl: url,
      checkedAt: nowIso(),
    }
  } finally {
    clearTimeout(timeout)
  }
  await stores.writeEmbedCacheEntry(url, entry)
  return entry
}

function nowIso() {
  return new Date().toISOString()
}

export async function fetchFavicon(
  input: string,
  fetcher: PageFetcher = fetchPage,
): Promise<{ bytes: Uint8Array; contentType: string }> {
  const url = requireHttpUrl(input)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5_000)
  try {
    const { response } = await fetchWithRedirectLimit(
      url,
      {
        method: 'GET',
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
        credentials: 'omit',
      },
      fetcher,
      5,
    )
    if (!response.ok) throw new Error(`Favicon returned ${response.status}.`)
    const contentType = response.headers.get('content-type') ?? ''
    if (!contentType.toLowerCase().startsWith('image/')) {
      throw new Error('Favicon response was not an image.')
    }
    const declaredLength = Number(response.headers.get('content-length') ?? 0)
    if (declaredLength > 256 * 1024) throw new Error('Favicon is too large.')
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (bytes.byteLength > 256 * 1024) throw new Error('Favicon is too large.')
    return { bytes, contentType }
  } finally {
    clearTimeout(timeout)
  }
}
