import type { AudioPart, CreateEpisode, Speaker } from '../shared/podcast'
import { PodcastError } from './errors'
import { z } from 'zod'

export interface SpeechRequest {
  text: string
  speaker: Speaker
  workspaceId: string
  signal: AbortSignal
}
export interface SpeechAudio {
  bytes: Buffer
  durationSeconds: number
}
export type SynthesizeSpeech = (request: SpeechRequest) => Promise<SpeechAudio>

/** The host owns provider selection, Vault access and audio validation. */
export const synthesizeSpeech: SynthesizeSpeech = async ({
  text,
  speaker,
  workspaceId,
  signal,
}) => {
  const serverUrl = process.env.MOLDABLE_AI_SERVER_URL
  const appId = process.env.MOLDABLE_APP_ID
  const appToken = process.env.MOLDABLE_APP_TOKEN
  if (!serverUrl || !appId || !appToken)
    throw new PodcastError(
      'speech_service_unavailable',
      'Moldable’s speech service is unavailable. Reopen Podcasts in Moldable and try again.',
      503,
    )
  const response = await fetch(`${serverUrl}/api/llm/speech`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-moldable-app-id': appId,
      'x-moldable-app-token': appToken,
    },
    signal: AbortSignal.any([signal, AbortSignal.timeout(130_000)]),
    body: JSON.stringify({
      appId,
      workspaceId,
      text,
      voice: speaker.voice,
      instructions: speaker.instructions,
      format: 'text',
    }),
  })
  if (!response.ok) {
    const result = (await response.json().catch(() => null)) as {
      error?: string
    } | null
    throw new PodcastError(
      'speech_failed',
      result?.error ?? 'Could not generate narration. Please try again.',
      502,
    )
  }
  const durationSeconds = Number(
    response.headers.get('X-Audio-Duration-Seconds'),
  )
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = response.body?.getReader()
  if (!reader)
    throw new PodcastError(
      'invalid_audio',
      'The speech service returned no audio.',
      502,
    )
  try {
    while (true) {
      const next = await reader.read()
      if (next.done) break
      size += next.value.length
      if (size > 8 * 1024 * 1024)
        throw new PodcastError(
          'invalid_audio',
          'The audio response was too large.',
          502,
        )
      chunks.push(next.value)
    }
  } finally {
    await reader.cancel().catch(() => undefined)
  }
  if (
    !size ||
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0 ||
    durationSeconds > 600
  )
    throw new PodcastError(
      'invalid_audio',
      'The speech service returned invalid audio metadata.',
      502,
    )
  return { bytes: Buffer.concat(chunks), durationSeconds }
}

export type PlanSpeech = (
  script: CreateEpisode['script'],
  workspaceId: string,
  signal?: AbortSignal,
) => Promise<AudioPart[]>
export const planSpeech: PlanSpeech = async (script, workspaceId, signal) => {
  const serverUrl = process.env.MOLDABLE_AI_SERVER_URL
  const appId = process.env.MOLDABLE_APP_ID
  const appToken = process.env.MOLDABLE_APP_TOKEN
  if (!serverUrl || !appId || !appToken)
    throw new PodcastError(
      'speech_service_unavailable',
      'Moldable’s speech service is unavailable. Reopen Podcasts in Moldable and try again.',
      503,
    )
  const response = await fetch(`${serverUrl}/api/llm/speech/plan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-moldable-app-id': appId,
      'x-moldable-app-token': appToken,
    },
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15_000)])
      : AbortSignal.timeout(15_000),
    body: JSON.stringify({
      appId,
      workspaceId,
      texts: script.map((turn) => turn.text),
    }),
  })
  if (!response.ok)
    throw new PodcastError(
      'speech_failed',
      'Could not prepare narration. Please try again.',
      502,
    )
  const { parts } = z
    .object({
      parts: z.array(z.array(z.string().min(1).max(4096)).max(128)).max(500),
    })
    .parse(await response.json())
  if (parts.length !== script.length)
    throw new PodcastError('speech_failed', 'Invalid narration plan.', 502)
  return parts
    .flatMap((texts, index) =>
      texts.map((text) => ({ text, speakerId: script[index]!.speakerId })),
    )
    .map((part, index) => ({
      ...part,
      index,
      durationSeconds: null,
      byteLength: null,
    }))
}
