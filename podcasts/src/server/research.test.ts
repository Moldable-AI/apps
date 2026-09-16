import { cancelResearch, researchTopic } from './research'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('node:timers/promises', () => ({ setTimeout: async () => {} }))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})
function host() {
  vi.stubEnv('MOLDABLE_AI_SERVER_URL', 'http://localhost:39200')
  vi.stubEnv('MOLDABLE_APP_ID', 'podcasts')
  vi.stubEnv('MOLDABLE_APP_TOKEN', 'app-token')
}
const brief = {
  sufficient: true,
  findings: 'Evidence from the source',
  sources: [
    { title: 'Source', url: 'https://example.com/research', reference: null },
  ],
}
const input = () => ({
  topic: 'My research',
  workspaceId: 'personal',
  research: { requestId: 'research-1', state: 'queued' as const },
  signal: new AbortController().signal,
})

it('starts once, exposes an approval destination, and polls the same saved job to completion', async () => {
  host()
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(
      Response.json({ job: { state: 'queued' } }, { status: 202 }),
    )
    .mockResolvedValueOnce(
      Response.json({
        job: {
          state: 'waiting',
          review: {
            requestId: 'research-1',
          },
        },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ job: { state: 'completed', json: brief } }),
    )
  vi.stubGlobal('fetch', fetcher)
  const checkpoint = vi.fn()
  expect(await researchTopic({ ...input(), checkpoint })).toEqual(brief)
  expect(
    fetcher.mock.calls.filter(([, options]) => options?.method === 'POST'),
  ).toHaveLength(1)
  const body = JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))
  expect(body).toMatchObject({
    mode: 'agent',
    workspaceId: 'personal',
    appId: 'podcasts',
    agent: { requestId: 'research-1' },
  })
  expect(checkpoint.mock.calls[1]?.[0]).toMatchObject({
    state: 'waiting',
    review: { requestId: 'research-1' },
  })
  expect(checkpoint.mock.calls.at(-1)?.[0]).toMatchObject({
    state: 'completed',
    brief,
  })
})

it('reuses an approved brief without contacting the host again', async () => {
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  expect(
    await researchTopic({
      ...input(),
      research: { ...input().research, state: 'completed', brief },
    }),
  ).toEqual(brief)
  expect(fetcher).not.toHaveBeenCalled()
})

it('does not cache an insufficient brief as a successful research result', async () => {
  host()
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        job: { state: 'completed', json: { ...brief, sufficient: false } },
      }),
    ),
  )
  const checkpoint = vi.fn()
  await expect(researchTopic({ ...input(), checkpoint })).rejects.toMatchObject(
    { code: 'research_incomplete' },
  )
  expect(checkpoint).toHaveBeenLastCalledWith({
    requestId: 'research-1',
    state: 'failed',
  })
})

it('surfaces a declined or expired job without starting replacement research', async () => {
  host()
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ job: { state: 'cancelled' } }))
  vi.stubGlobal('fetch', fetcher)
  await expect(researchTopic(input())).rejects.toMatchObject({
    code: 'research_failed',
  })
  expect(fetcher).toHaveBeenCalledTimes(1)
})

it('cancels only the identified workspace job and surfaces failed cancellation', async () => {
  host()
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ job: { state: 'cancelled' } }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
  vi.stubGlobal('fetch', fetcher)
  await cancelResearch('work', 'research-1')
  expect(fetcher).toHaveBeenCalledWith(
    'http://localhost:39200/api/llm/jobs/research-1?workspaceId=work',
    expect.objectContaining({
      method: 'DELETE',
      headers: expect.objectContaining({ 'x-moldable-app-token': 'app-token' }),
    }),
  )
  await expect(cancelResearch('work', 'research-1')).rejects.toMatchObject({
    code: 'research_cancel_failed',
  })
})

it.each([
  { sources: [] },
  { sources: [{ title: 'No source', url: null, reference: null }] },
  { sources: [{ title: 'Blank source', url: null, reference: ' ' }] },
])(
  'rejects successful research without usable sources: %j',
  async ({ sources }) => {
    host()
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(
        Response.json({
          job: { state: 'completed', json: { ...brief, sources } },
        }),
      ),
    )
    const checkpoint = vi.fn()
    await expect(
      researchTopic({ ...input(), checkpoint }),
    ).rejects.toBeDefined()
    expect(checkpoint.mock.calls.some(([value]) => value.brief)).toBe(false)
    expect(checkpoint).toHaveBeenLastCalledWith({
      requestId: 'research-1',
      state: 'failed',
    })
  },
)

it('reconnects to the same job after a network interruption without restarting research', async () => {
  host()
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ job: { state: 'running' } }))
    .mockRejectedValueOnce(new TypeError('fetch failed'))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({ job: { state: 'completed', json: brief } }),
    )
  vi.stubGlobal('fetch', fetcher)
  expect(await researchTopic(input())).toEqual(brief)
  expect(fetcher).toHaveBeenCalledTimes(4)
  expect(new Set(fetcher.mock.calls.map(([url]) => url)).size).toBe(1)
  expect(fetcher.mock.calls.every(([, options]) => !options?.method)).toBe(true)
})
