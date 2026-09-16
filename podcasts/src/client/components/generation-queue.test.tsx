// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type ComponentProps, type ReactNode, act } from 'react'
import { createRoot } from 'react-dom/client'
import type { EpisodeSummary } from '../../shared/podcast'
import { GenerationQueueControl } from './generation-queue'
import { expect, it, vi } from 'vitest'

const fixture = vi.hoisted(() => ({ mobile: false, call: vi.fn() }))
vi.mock('../lib/api', () => ({
  usePodcastApi: () => ({ call: fixture.call }),
}))
vi.mock('./episode-cover', () => ({ EpisodeCover: () => null }))
vi.mock('@moldable-ai/ui', () => {
  const Container = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  )
  return {
    Button: ({
      children,
      onClick,
      disabled,
      'aria-label': label,
    }: ComponentProps<'button'>) => (
      <button onClick={onClick} disabled={disabled} aria-label={label}>
        {children}
      </button>
    ),
    Dialog: Container,
    DialogContent: Container,
    DialogHeader: Container,
    DialogTitle: Container,
    Popover: Container,
    PopoverContent: Container,
    PopoverTrigger: Container,
    useIsMoldableMobileWeb: () => fixture.mobile,
  }
})

it.each([
  [false, false],
  [true, false],
  [false, true],
  [true, true],
])(
  'preserves chat cards and confines approval to the app (mobile=%s, compact=%s)',
  async (mobile, compact) => {
    fixture.mobile = mobile
    fixture.call.mockClear()
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    const post = vi.spyOn(window, 'postMessage').mockImplementation(() => {})
    const rect = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({
        x: 20,
        y: 100,
        width: 340,
        height: 224,
        top: 100,
        left: 20,
        right: 360,
        bottom: 324,
        toJSON: () => ({}),
      })
    const episode: EpisodeSummary = {
      id: 'episode-1',
      title: 'Research topic',
      description: '',
      accent: 'blue',
      status: 'generating',
      archived: false,
      revision: 2,
      createdAt: '',
      updatedAt: '',
      speakers: [],
      playback: { positionSeconds: 0, speed: 1, updatedAt: null },
      error: null,
      durationSeconds: 0,
      completedParts: 0,
      totalParts: 0,
      creation: {
        topic: 'Research topic',
        minutes: 5,
        scriptReady: false,
        research: {
          requestId: 'research-1',
          state: 'waiting',
          review: {
            requestId: 'research-1',
          },
        },
      },
    }
    const container = document.createElement('div')
    const root = createRoot(container)
    const client = new QueryClient()
    try {
      await act(async () =>
        root.render(
          <QueryClientProvider client={client}>
            <GenerationQueueControl
              open
              compact={compact}
              onOpenChange={() => {}}
              snapshot={{ items: [episode], activeCount: 1 }}
            />
          </QueryClientProvider>,
        ),
      )
      expect(container.textContent).toContain('Writing your episode')
      expect(container.textContent).not.toContain('Researching')
      expect(container.textContent).not.toContain('pending review')
      const review = [...container.querySelectorAll('button')].filter(
        (button) => button.textContent === 'Review access',
      )
      if (compact) {
        expect(review).toHaveLength(0)
        expect(container.querySelector('[data-pending-review]')).toBeNull()
        expect(container.querySelector('progress')).toBeNull()
        expect(post).not.toHaveBeenCalled()
        return
      }
      expect(review).toHaveLength(0)
      expect(container.textContent).toContain('Waiting for your permission')
      expect(post).toHaveBeenCalledWith(
        {
          type: 'moldable:review-agent-access',
          requestId: 'research-1',
          ...(mobile
            ? {}
            : { anchor: { x: 20, y: 100, width: 340, height: 224 } }),
        },
        '*',
      )
      expect(fixture.call).not.toHaveBeenCalled()
      expect(container.querySelector('progress')).toBeNull()
    } finally {
      await act(async () => root.unmount())
      client.clear()
      if (!compact && !mobile)
        expect(post).toHaveBeenLastCalledWith(
          {
            type: 'moldable:review-agent-access',
            requestId: 'research-1',
            anchor: null,
          },
          '*',
        )
      post.mockRestore()
      rect.mockRestore()
    }
  },
)
