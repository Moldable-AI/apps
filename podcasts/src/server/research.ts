import {
  type EpisodeResearch,
  type ResearchBrief,
  researchBriefSchema,
} from '../shared/podcast'
import { PodcastError } from './errors'
import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'

function service() {
  const base = process.env.MOLDABLE_AI_SERVER_URL
  const appId = process.env.MOLDABLE_APP_ID
  const token = process.env.MOLDABLE_APP_TOKEN
  if (!base || !appId || !token)
    throw new PodcastError(
      'research_unavailable',
      'Reopen Podcasts in Moldable to create this episode.',
      503,
    )
  return {
    base,
    appId,
    headers: {
      'content-type': 'application/json',
      'x-moldable-app-id': appId,
      'x-moldable-app-token': token,
    },
  }
}

const jobSchema = z.object({
  job: z.object({
    state: z.enum([
      'queued',
      'running',
      'waiting',
      'completed',
      'failed',
      'cancelled',
    ]),
    review: z.object({ requestId: z.string().max(128) }).optional(),
    json: researchBriefSchema.optional(),
  }),
})

async function readJob(response: Response) {
  if (!response.ok)
    throw new PodcastError(
      'research_unavailable',
      'Episode creation is unavailable. Update Moldable or try again.',
      503,
    )
  const reader = response.body?.getReader()
  if (!reader) throw new Error('Research response was empty')
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const next = await reader.read()
      if (next.done) break
      size += next.value.length
      if (size > 256 * 1024) throw new Error('Research response was too large')
      chunks.push(next.value)
    }
  } finally {
    await reader.cancel()
  }
  return jobSchema.parse(JSON.parse(Buffer.concat(chunks).toString('utf8'))).job
}

/** Reconnect to the same durable job during a host restart. POST is idempotent by requestId. */
async function fetchResearch(
  url: string,
  options: RequestInit & { signal: AbortSignal },
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    options.signal.throwIfAborted()
    try {
      const response = await fetch(url, options)
      if (response.status < 500 || attempt >= 14) return response
      await response.body?.cancel()
    } catch (error) {
      options.signal.throwIfAborted()
      if (attempt >= 14) throw error
    }
    await delay(1500, undefined, { signal: options.signal })
  }
}

export async function researchTopic(input: {
  topic: string
  workspaceId: string
  research: EpisodeResearch
  signal: AbortSignal
  checkpoint?: (research: EpisodeResearch) => void
}): Promise<ResearchBrief> {
  if (input.research.brief?.sufficient)
    return researchBriefSchema.parse(input.research.brief)
  const { base, appId, headers } = service()
  const url = `${base}/api/llm/jobs/${encodeURIComponent(input.research.requestId)}?workspaceId=${encodeURIComponent(input.workspaceId)}`
  const signal = AbortSignal.any([
    input.signal,
    AbortSignal.timeout(30 * 60_000),
  ])
  let response = await fetchResearch(url, { headers, signal })
  if (response.status === 404) {
    await response.body?.cancel()
    response = await fetchResearch(`${base}/api/llm/generate-json`, {
      method: 'POST',
      headers,
      signal,
      body: JSON.stringify({
        mode: 'agent',
        appId,
        workspaceId: input.workspaceId,
        purpose: 'podcasts.research',
        title: input.topic.slice(0, 180),
        schemaName: 'podcast_research',
        schema: z.toJSONSchema(researchBriefSchema),
        reasoningEffort: 'medium',
        prompt: `Research this podcast topic using relevant sources: ${input.topic}\nUse web search for current or factual claims. If the topic names local files, app data or a connected service, read those sources through the available tools. Return a concise evidence brief for a narrator, with source titles and the exact URLs or stable file/app references actually consulted. Never invent sources. Set sufficient=false if a required source cannot be accessed. Do not write the episode yet.`,
        agent: {
          requestId: input.research.requestId,
          tools: ['web', 'apps', 'files', 'plugins'],
          maxSteps: 30,
          timeoutMs: 300_000,
        },
      }),
    })
  }
  let previousStatus: string | undefined
  while (true) {
    const job = await readJob(response).catch((error: unknown) => {
      if (error instanceof z.ZodError) {
        input.checkpoint?.({
          requestId: input.research.requestId,
          state: 'failed',
        })
        throw new PodcastError(
          'research_incomplete',
          'Could not verify the source material. Please retry.',
          503,
        )
      }
      throw error
    })
    signal.throwIfAborted()
    const status = JSON.stringify({ state: job.state, review: job.review })
    if (status !== previousStatus) {
      input.checkpoint?.({
        requestId: input.research.requestId,
        state:
          job.state === 'completed' && !job.json?.sufficient
            ? 'failed'
            : job.state,
        ...(job.review ? { review: job.review } : {}),
        ...(job.json?.sufficient ? { brief: job.json } : {}),
      })
      previousStatus = status
    }
    if (job.state === 'completed') {
      if (!job.json?.sufficient)
        throw new PodcastError(
          'research_incomplete',
          'Could not access enough source material. Check your connections or edit the topic.',
          503,
        )
      return job.json
    }
    if (job.state === 'failed' || job.state === 'cancelled')
      throw new PodcastError(
        'research_failed',
        job.state === 'cancelled'
          ? 'Episode creation stopped. Retry when you’re ready.'
          : 'Could not finish this episode. Please retry.',
        503,
      )
    await delay(1500, undefined, { signal })
    response = await fetchResearch(url, { headers, signal })
  }
}

export async function cancelResearch(
  workspaceId: string,
  requestId: string,
): Promise<void> {
  const { base, headers } = service()
  const response = await fetch(
    `${base}/api/llm/jobs/${encodeURIComponent(requestId)}?workspaceId=${encodeURIComponent(workspaceId)}`,
    { method: 'DELETE', headers, signal: AbortSignal.timeout(10_000) },
  )
  await response.body?.cancel()
  if (!response.ok && response.status !== 404)
    throw new PodcastError(
      'research_cancel_failed',
      'Episode creation could not be stopped. Please try again.',
      503,
    )
}
