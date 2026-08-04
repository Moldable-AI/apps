import type { SpawnAivault } from './aivault'
import { type ChildProcessWithoutNullStreams } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'

export function fakeSpawn(
  result:
    | { stdout: unknown; stderr?: string; code?: number }
    | { error: Error },
  onCall?: () => void,
): SpawnAivault {
  return (() => {
    onCall?.()
    const child = new EventEmitter() as ChildProcessWithoutNullStreams
    const stdout = new PassThrough()
    const stderr = new PassThrough()
    Object.assign(child, {
      stdin: new PassThrough(),
      stdout,
      stderr,
    })
    queueMicrotask(() => {
      if ('error' in result) {
        child.emit('error', result.error)
        return
      }
      if (result.stderr) stderr.write(result.stderr)
      stdout.write(JSON.stringify(result.stdout))
      stdout.end()
      stderr.end()
      child.emit('close', result.code ?? 0)
    })
    return child
  }) as SpawnAivault
}
