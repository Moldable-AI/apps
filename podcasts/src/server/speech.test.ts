import { synthesizeSpeech } from './speech'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('uses the authenticated host speech service and retains narration settings', async () => {
  vi.stubEnv('MOLDABLE_AI_SERVER_URL', 'http://127.0.0.1:39200')
  vi.stubEnv('MOLDABLE_APP_ID', 'podcasts')
  vi.stubEnv('MOLDABLE_APP_TOKEN', 'synthetic-app-token')
  const request = vi.fn(
    async () =>
      new Response('ID3audio', {
        headers: { 'X-Audio-Duration-Seconds': '2.5' },
      }),
  )
  vi.stubGlobal('fetch', request)
  const result = await synthesizeSpeech({
    text: 'Read this exactly.',
    speaker: {
      id: 'host',
      name: 'Host',
      voice: 'cedar',
      instructions: 'Calm narration.',
    },
    workspaceId: 'qa',
    signal: new AbortController().signal,
  })
  expect(result.durationSeconds).toBe(2.5)
  const [url, options] = request.mock.calls[0] as unknown as [
    string,
    RequestInit,
  ]
  expect(url).toBe('http://127.0.0.1:39200/api/llm/speech')
  expect(options.headers).toMatchObject({
    'x-moldable-app-id': 'podcasts',
    'x-moldable-app-token': 'synthetic-app-token',
  })
  expect(JSON.parse(options.body as string)).toMatchObject({
    workspaceId: 'qa',
    text: 'Read this exactly.',
    voice: 'cedar',
    instructions: 'Calm narration.',
    format: 'text',
  })
  expect(options.body).not.toContain('gpt-')
})

it('fails clearly when the host connection is unavailable', async () => {
  vi.stubEnv('MOLDABLE_AI_SERVER_URL', '')
  await expect(
    synthesizeSpeech({
      text: 'Hi',
      speaker: { id: 'host', name: 'Host', voice: 'marin', instructions: '' },
      workspaceId: 'qa',
      signal: new AbortController().signal,
    }),
  ).rejects.toMatchObject({ code: 'speech_service_unavailable' })
})

it('uses host-planned sections without changing speaker order or player part shape', async () => {
  const { planSpeech } = await import('./speech')
  vi.stubEnv('MOLDABLE_AI_SERVER_URL', 'http://127.0.0.1:39200')
  vi.stubEnv('MOLDABLE_APP_ID', 'podcasts')
  vi.stubEnv('MOLDABLE_APP_TOKEN', 'synthetic-app-token')
  const request = vi.fn(async () =>
    Response.json({ parts: [['First.', 'Second.'], ['Third.']] }),
  )
  vi.stubGlobal('fetch', request)
  const parts = await planSpeech(
    [
      { speakerId: 'host', text: 'First. Second.' },
      { speakerId: 'guest', text: 'Third.' },
    ],
    'qa',
  )
  expect(parts).toEqual([
    {
      index: 0,
      speakerId: 'host',
      text: 'First.',
      durationSeconds: null,
      byteLength: null,
    },
    {
      index: 1,
      speakerId: 'host',
      text: 'Second.',
      durationSeconds: null,
      byteLength: null,
    },
    {
      index: 2,
      speakerId: 'guest',
      text: 'Third.',
      durationSeconds: null,
      byteLength: null,
    },
  ])
  const [url, init] = request.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toContain('/api/llm/speech/plan')
  expect(JSON.parse(init.body as string)).toEqual({
    appId: 'podcasts',
    workspaceId: 'qa',
    texts: ['First. Second.', 'Third.'],
  })
})
