import { readJson, safePath, writeJson } from '@moldable-ai/storage'
import { type SpawnAivault, invokeFirecrawl } from './aivault'
import type { BrowserStores } from './stores'
import type { ScrapeRecord } from '@/shared/types'
import { requireHttpUrl, titleFromUrl } from '@/shared/url'
import { createHash } from 'node:crypto'

const MAX_MARKDOWN_BYTES = Math.floor(1.5 * 1024 * 1024)

export class CredentialMissingError extends Error {
  readonly code = 'credential_missing'

  constructor() {
    super(
      'Add FIRECRAWL_API_KEY in aivault to enable reader view and page summaries.',
    )
  }
}

function cachePath(stores: BrowserStores, url: string) {
  const digest = createHash('sha256').update(url).digest('hex')
  return safePath(stores.dataDir, 'scrapes', `${digest}.json`)
}

function limitedMarkdown(markdown: string) {
  const bytes = Buffer.from(markdown)
  if (bytes.byteLength <= MAX_MARKDOWN_BYTES) return markdown
  return bytes.subarray(0, MAX_MARKDOWN_BYTES).toString('utf8')
}

function parseFirecrawlResponse(response: unknown, url: string) {
  const body = response as
    | {
        markdown?: unknown
        title?: unknown
        data?: {
          markdown?: unknown
          title?: unknown
          metadata?: { title?: unknown }
        }
        metadata?: { title?: unknown }
      }
    | undefined
  const markdown =
    typeof body?.data?.markdown === 'string'
      ? body.data.markdown
      : typeof body?.markdown === 'string'
        ? body.markdown
        : null
  if (markdown === null) throw new Error('Firecrawl returned no markdown.')
  const titleCandidate =
    body?.data?.metadata?.title ??
    body?.data?.title ??
    body?.metadata?.title ??
    body?.title
  return {
    title:
      typeof titleCandidate === 'string' && titleCandidate.trim()
        ? titleCandidate.trim()
        : titleFromUrl(url),
    markdown: limitedMarkdown(markdown),
  }
}

export async function readPage(
  workspaceId: string,
  stores: BrowserStores,
  input: { url: string; fresh?: boolean },
  spawnImpl?: SpawnAivault,
): Promise<ScrapeRecord & { cached: boolean }> {
  const url = requireHttpUrl(input.url)
  const path = cachePath(stores, url)
  if (!input.fresh) {
    const cached = await readJson<ScrapeRecord | null>(path, null)
    if (cached) return { ...cached, cached: true }
  }

  let response: unknown
  try {
    response = await invokeFirecrawl(workspaceId, url, spawnImpl)
  } catch {
    throw new CredentialMissingError()
  }
  const parsed = parseFirecrawlResponse(response, url)
  const record: ScrapeRecord = {
    url,
    ...parsed,
    scrapedAt: new Date().toISOString(),
  }
  await writeJson(path, record)
  return { ...record, cached: false }
}
