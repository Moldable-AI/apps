import { CredentialMissingError, readPage } from './scrape'
import { BrowserStores } from './stores'
import { fakeSpawn } from './test-helpers'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

const tempDirs: string[] = []

async function stores() {
  const directory = await mkdtemp(join(tmpdir(), 'browser-scrape-'))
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

describe('Firecrawl scrape cache', () => {
  it('caches Firecrawl v2 data.markdown and bypasses spawn on a cache hit', async () => {
    const store = await stores()
    let calls = 0
    const spawn = fakeSpawn(
      {
        stdout: {
          response: {
            status: 200,
            json: {
              success: true,
              data: {
                markdown: '# Cached page',
                metadata: { title: 'Cached title' },
              },
            },
          },
        },
      },
      () => {
        calls += 1
      },
    )

    const first = await readPage(
      'proof',
      store,
      { url: 'https://example.com' },
      spawn,
    )
    const second = await readPage(
      'proof',
      store,
      { url: 'https://example.com' },
      fakeSpawn({ error: new Error('should not spawn') }, () => {
        calls += 1
      }),
    )

    expect(first).toMatchObject({
      title: 'Cached title',
      markdown: '# Cached page',
      cached: false,
    })
    expect(second).toMatchObject({
      title: 'Cached title',
      markdown: '# Cached page',
      cached: true,
    })
    expect(calls).toBe(1)
  })

  it('maps an unavailable credential or capability to credential_missing', async () => {
    const store = await stores()
    await expect(
      readPage(
        'proof',
        store,
        { url: 'https://example.com' },
        fakeSpawn({ error: new Error('capability unavailable') }),
      ),
    ).rejects.toBeInstanceOf(CredentialMissingError)
  })
})
