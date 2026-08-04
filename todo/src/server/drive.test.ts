import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

let moldableHome: string
let app: (typeof import('./app'))['app']
const HEADERS = { 'x-moldable-workspace': 'drive-test' }

function rpc(method: string, params?: unknown) {
  return app.request('/api/moldable/rpc', {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({ method, params }),
  })
}

beforeAll(async () => {
  moldableHome = await mkdtemp(path.join(tmpdir(), 'todo-drive-'))
  process.env.MOLDABLE_HOME = moldableHome
  process.env.MOLDABLE_APP_ID = 'todo'
  app = (await import('./app')).app
})

afterAll(async () => {
  await rm(moldableHome, { recursive: true, force: true })
})

describe('Todo drive contract', () => {
  it('describes, navigates, reads, shows, and acknowledges intents', async () => {
    const described = (await (await rpc('todo.ui.describe')).json()) as {
      result: { views: Array<{ id: string; description: string }> }
    }
    expect(described.result.views.map((view) => view.id)).toEqual([
      'all',
      'active',
      'completed',
    ])
    expect(
      described.result.views.every((view) => view.description.length > 20),
    ).toBe(true)

    const todo = (await (
      await rpc('todo.create', { title: 'Prove Todo drive' })
    ).json()) as { result: { id: string } }
    const navigation = (await (
      await rpc('todo.ui.navigate', {
        view: 'active',
        entityId: todo.result.id,
      })
    ).json()) as { result: { intentId: string } }
    const intentResponse = await app.request('/api/moldable/ui-intent', {
      headers: HEADERS,
    })
    expect(await intentResponse.json()).toMatchObject({
      id: navigation.result.intentId,
      view: 'active',
      entityId: todo.result.id,
    })

    const read = (await (
      await rpc('todo.ui.read', { view: 'active' })
    ).json()) as {
      result: {
        summary: { activeLabel: string }
        todos: Array<{
          id: string
          completedLabel: string
          dueDateLabel: string
          leadingIcon: string
        }>
      }
    }
    expect(read.result.todos.map((item) => item.id)).toContain(todo.result.id)
    expect(read.result.summary.activeLabel).toBe('1')
    expect(read.result.todos[0]).toMatchObject({
      completedLabel: 'No',
      dueDateLabel: 'No due date',
      leadingIcon: 'circle',
    })

    const nativeRead = (await (
      await rpc('todo.native.read', { view: 'active', limit: 1 })
    ).json()) as {
      result: { todos: Array<{ id: string }>; truncationNotice: string }
    }
    expect(nativeRead.result.todos).toHaveLength(1)
    expect(nativeRead.result.todos[0]?.id).toBe(todo.result.id)
    expect(nativeRead.result.truncationNotice).toBe('')

    const before = (await (
      await rpc('todo.get', { id: todo.result.id })
    ).json()) as {
      result: { statusActions: Array<{ label: string; completed: boolean }> }
    }
    expect(before.result.statusActions).toEqual([
      expect.objectContaining({ label: 'Mark complete', completed: true }),
    ])
    await rpc('todo.complete', { id: todo.result.id, completed: true })
    const after = (await (
      await rpc('todo.get', { id: todo.result.id })
    ).json()) as {
      result: {
        completedLabel: string
        statusActions: Array<{ label: string }>
      }
    }
    expect(after.result.completedLabel).toBe('Yes')
    expect(after.result.statusActions[0]?.label).toBe('Reopen')

    const shown = await rpc('todo.ui.show')
    expect(shown.status).toBe(200)
    const showIntent = (await (
      await app.request('/api/moldable/ui-intent', { headers: HEADERS })
    ).json()) as { id: string; view: string }
    expect(showIntent.view).toBe('all')
    expect(
      await (
        await app.request(`/api/moldable/ui-intent?id=${showIntent.id}`, {
          method: 'DELETE',
          headers: HEADERS,
        })
      ).json(),
    ).toEqual({ ok: true, deleted: true })

    expect((await rpc('todo.ui.navigate', { view: 'missing' })).status).toBe(
      400,
    )
  })
})
