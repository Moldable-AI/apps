// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { TooltipProvider, WorkspaceProvider } from '@moldable-ai/ui'
import { parseWorktrees } from '../../lib/git/worktrees'
import { WorktreesOverview } from './worktrees-overview'
import { expect, it, vi } from 'vitest'

it('hides confirmed targets immediately, keeps cleanup running across navigation and restores only failures in their workspace', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const worktrees = parseWorktrees(
    'worktree /qa/repo\0HEAD abc\0branch refs/heads/main\0\0worktree /qa/dirty\0HEAD abc\0branch refs/heads/dirty\0\0worktree /qa/clean\0HEAD abc\0branch refs/heads/clean\0\0',
  ).map((tree) => ({
    ...tree,
    state: 'clean' as const,
    changedCount: tree.path === '/qa/dirty' ? 1 : 0,
    untracked: tree.path === '/qa/dirty' ? 1 : 0,
    commitsPreserved: true,
  }))
  const requests: {
    workspace: string | null
    body: { worktreePath: string; discardChanges: boolean }
    finish: (response: Response) => void
  }[] = []
  const otherWorktrees = [...worktrees]
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return new Promise<Response>((finish) =>
          requests.push({
            workspace: new Headers(init.headers).get('x-moldable-workspace'),
            body: JSON.parse(init.body as string),
            finish,
          }),
        )
      }
      return Response.json({
        worktrees:
          new Headers(init?.headers).get('x-moldable-workspace') ===
          'cleanup-qa'
            ? worktrees
            : otherWorktrees,
        checkedAt: new Date().toISOString(),
        staleDays: 14,
      })
    }),
  )
  const render = async (home: boolean) => {
    await act(async () =>
      root.render(
        <WorkspaceProvider>
          <QueryClientProvider client={queryClient}>
            <TooltipProvider>
              {home ? (
                <WorktreesOverview
                  repos={[{ path: '/qa/repo', name: 'QA' }]}
                  sections={[]}
                  disabled={false}
                  onOpen={async () => {}}
                />
              ) : (
                <p>Repository details</p>
              )}
            </TooltipProvider>
          </QueryClientProvider>
        </WorkspaceProvider>,
      ),
    )
  }
  const waitFor = async (assert: () => void) => {
    await vi.waitFor(async () => {
      await act(async () => {})
      assert()
    })
  }
  const button = (label: string) => {
    const found = Array.from(document.querySelectorAll('button')).find(
      (element) =>
        element.getAttribute('aria-label') === label ||
        element.textContent?.trim() === label,
    )
    expect(found, label).toBeDefined()
    return found!
  }
  const click = async (element: HTMLElement) => {
    await act(async () => element.click())
  }
  const switchWorkspace = async (workspace: string) => {
    await act(async () => {
      window.history.replaceState(null, '', `/?workspace=${workspace}`)
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
  }
  try {
    window.history.replaceState(null, '', '/?workspace=cleanup-qa')
    await render(true)
    await waitFor(() => expect(container.textContent).toContain('/qa/dirty'))
    await click(button('Delete removable worktrees in this view'))
    const confirm = button('Delete 2 worktrees')
    expect(confirm.disabled).toBe(true)
    await click(document.querySelector<HTMLButtonElement>('[role="checkbox"]')!)
    await act(async () => {
      confirm.click()
      confirm.click()
    })
    await waitFor(() => {
      expect(document.querySelector('[role="alertdialog"]')).toBeNull()
      expect(container.textContent).toContain(
        'Deleting 2 worktrees in the background',
      )
      expect(container.textContent).not.toContain('/qa/dirty')
      expect(container.textContent).not.toContain('/qa/clean')
      expect(requests).toHaveLength(1)
    })
    // A fresh inspection still reporting both paths cannot bring pending rows back.
    await click(button('Refresh'))
    await waitFor(() =>
      expect(container.textContent).not.toContain('/qa/dirty'),
    )
    await render(false)
    worktrees.splice(
      worktrees.findIndex((tree) => tree.path === '/qa/dirty'),
      1,
    )
    await act(async () =>
      requests[0].finish(Response.json({ removedPath: '/qa/dirty' })),
    )
    await waitFor(() => expect(requests).toHaveLength(2))
    await render(true)
    await switchWorkspace('other-qa')
    await waitFor(() => {
      expect(container.textContent).toContain('/qa/dirty')
      expect(container.textContent).not.toContain('Deleting 2 worktrees')
    })
    await act(async () =>
      requests[1].finish(
        Response.json({ error: 'Worktree became locked.' }, { status: 409 }),
      ),
    )
    await waitFor(() => expect(queryClient.isMutating()).toBe(0))
    expect(container.textContent).not.toContain('Worktree became locked.')
    await switchWorkspace('cleanup-qa')
    await waitFor(() => {
      expect(container.textContent).toContain('Worktree became locked.')
      expect(container.textContent).toContain('/qa/clean')
      expect(container.textContent).not.toContain('/qa/dirty')
      expect(container.textContent).not.toContain('Deleting 2 worktrees')
    })
    expect(requests.map((request) => request.workspace)).toEqual([
      'cleanup-qa',
      'cleanup-qa',
    ])
    expect(requests.map((request) => request.body.discardChanges)).toEqual([
      true,
      false,
    ])
    await click(button('Delete clean in QA'))
    await click(button('Cancel'))
    expect(requests).toHaveLength(2)
  } finally {
    await act(async () => root.unmount())
    queryClient.clear()
    container.remove()
    vi.unstubAllGlobals()
  }
})
