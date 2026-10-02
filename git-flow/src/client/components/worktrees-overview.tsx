import { useQuery } from '@tanstack/react-query'
import { ChevronRight, GitBranch, RefreshCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  Button,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useWorkspace,
} from '@moldable-ai/ui'
import { useWorktreeCleanup } from '../lib/use-worktree-cleanup'
import {
  type WorktreeInfo,
  type WorktreesResult,
  worktreeDeleteBlocker,
} from '../../shared/worktrees'
import {
  WorktreeDeleteDialog,
  type WorktreeDeleteTarget,
} from './worktree-delete-dialog'
import { WorktreesDialog } from './worktrees-dialog'
import { formatDistanceToNow } from 'date-fns'

interface Repository {
  path: string
  name: string
  sectionId?: string | null
}
interface Snapshot {
  repo: Repository
  result: WorktreesResult | null
  error: string | null
}

const labels: Record<WorktreeInfo['state'], string> = {
  changes: 'Has changes',
  unpushed: 'Unpushed commits',
  clean: 'Clean',
  'possibly-stale': 'Possibly stale',
  missing: 'Missing checkout',
  unavailable: 'Status unavailable',
  bare: 'Bare repository',
}

export function WorktreesOverview({
  repos,
  sections,
  disabled,
  onOpen,
}: {
  repos: Repository[]
  sections: { id: string; name: string }[]
  disabled: boolean
  onOpen: (path: string) => Promise<unknown>
}) {
  const { workspaceId, fetchWithWorkspace } = useWorkspace()
  const cleanup = useWorktreeCleanup()
  const [expanded, setExpanded] = useState(true)
  const [filter, setFilter] = useState('')
  const [inspecting, setInspecting] = useState<string | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  const [openError, setOpenError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<{
    targets: WorktreeDeleteTarget[]
    excludedCount: number
  } | null>(null)
  // Names and organization are rendered from current props, not cached snapshots.
  const paths = [...new Set(repos.map((repo) => repo.path))].sort()
  const query = useQuery<Snapshot[]>({
    queryKey: ['git-worktrees-overview', workspaceId, paths],
    enabled: expanded && paths.length > 0,
    queryFn: async ({ signal }) => {
      const snapshots: Snapshot[] = []
      let next = 0
      // Each repository inspector already limits its own subprocess concurrency.
      await Promise.all(
        Array.from({ length: Math.min(2, paths.length) }, async () => {
          while (next < paths.length && !signal.aborted) {
            const path = paths[next++]
            const repo = repos.find((item) => item.path === path)!
            try {
              const params = new URLSearchParams({
                worktrees: '1',
                repoPath: path,
              })
              const response = await fetchWithWorkspace(`/api/git?${params}`, {
                signal,
              })
              if (!response.ok)
                throw new Error(
                  'Repository unavailable. Could not read its worktrees.',
                )
              snapshots.push({
                repo,
                result: (await response.json()) as WorktreesResult,
                error: null,
              })
            } catch (error) {
              if (signal.aborted) throw error
              snapshots.push({
                repo,
                result: null,
                error:
                  error instanceof Error
                    ? error.message
                    : 'Could not read worktrees.',
              })
            }
          }
        }),
      )
      return snapshots.sort((a, b) => a.repo.path.localeCompare(b.repo.path))
    },
    staleTime: 60_000,
    refetchInterval: expanded ? 60_000 : false,
    refetchOnWindowFocus: true,
  })
  const seen = new Set<string>()
  const entries = (query.data ?? []).flatMap((snapshot) => {
    const mainPath = snapshot.result?.worktrees.find((tree) => tree.main)?.path
    const repo =
      repos.find((item) => item.path === mainPath) ??
      repos.find((item) => item.path === snapshot.repo.path) ??
      snapshot.repo
    return (snapshot.result?.worktrees ?? [])
      .filter((tree) => {
        if (
          tree.main ||
          seen.has(tree.path) ||
          cleanup.pendingPaths.has(tree.path)
        )
          return false
        seen.add(tree.path)
        return true
      })
      .map((tree) => ({ repo, tree }))
  })
  const search = filter.trim().toLowerCase()
  const visible = entries.filter(({ repo, tree }) =>
    `${repo.name} ${tree.branch ?? ''} ${tree.path} ${labels[tree.state]} ${tree.locked ? 'locked' : ''}`
      .toLowerCase()
      .includes(search),
  )
  const failures = (query.data ?? []).filter((snapshot) => snapshot.error)
  const staleCount = entries.filter(
    ({ tree }) => tree.state === 'possibly-stale',
  ).length
  const groups = [
    ...sections,
    { id: null, name: sections.length ? 'Unorganized' : 'Repositories' },
  ]
  const deleteBlocker = (tree: WorktreeInfo) =>
    repos.some((repo) => repo.path === tree.path)
      ? 'This checkout is tracked as a repository.'
      : worktreeDeleteBlocker(tree, true)
  const requestDelete = (rows: { repo: Repository; tree: WorktreeInfo }[]) => {
    const eligible = rows.filter(({ tree }) => !deleteBlocker(tree))
    if (!eligible.length) return
    setDeleting({
      targets: eligible.map(({ repo, tree }) => ({
        repoPath: repo.path,
        worktreePath: tree.path,
        expectedHead: tree.head,
        changedCount: tree.changedCount ?? 0,
        untrackedCount: tree.untracked,
        label: `${tree.branch ?? `Detached · ${tree.head?.slice(0, 8) ?? 'unknown'}`} · ${repo.name}`,
      })),
      excludedCount: rows.length - eligible.length,
    })
  }
  const renderDeleteButton = (
    rows: { repo: Repository; tree: WorktreeInfo }[],
    label: string,
    hover = false,
  ) => {
    const removable = rows.filter(({ tree }) => !deleteBlocker(tree)).length
    const reason = rows.length === 1 ? deleteBlocker(rows[0].tree) : null
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={removable === 0 ? 0 : undefined}
            className={
              hover
                ? 'opacity-100 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100'
                : ''
            }
          >
            <Button
              type="button"
              size="xs"
              variant="ghost"
              aria-label={label}
              disabled={
                disabled ||
                opening !== null ||
                deleting !== null ||
                removable === 0
              }
              onClick={() => requestDelete(rows)}
              className="text-muted-foreground hover:text-destructive cursor-pointer"
            >
              <Trash2 className="size-3" />
              Delete
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>
          {reason ??
            (removable
              ? `Delete ${removable} removable worktrees in this view`
              : 'No removable worktrees in this view')}
        </TooltipContent>
      </Tooltip>
    )
  }
  const open = async (path: string) => {
    setOpening(path)
    setOpenError(null)
    try {
      await onOpen(path)
    } catch (error) {
      setOpenError(
        error instanceof Error ? error.message : 'Could not open worktree.',
      )
    } finally {
      setOpening(null)
    }
  }

  return (
    <section className="space-y-2 pt-2" aria-label="Worktree overview">
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 py-1 text-left text-xs font-semibold"
          aria-expanded={expanded}
          aria-controls="worktree-overview-list"
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronRight
            className={`size-3.5 shrink-0 transition-transform ${expanded ? 'rotate-90' : ''}`}
          />
          Worktrees
          {query.data ? (
            <span className="font-normal">
              {entries.length}
              {staleCount ? ` · ${staleCount} possibly stale` : ''}
            </span>
          ) : null}
        </button>
        {expanded && visible.length > 0
          ? renderDeleteButton(
              visible,
              'Delete removable worktrees in this view',
            )
          : null}
        {expanded ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            loading={query.isFetching}
            onClick={() => void query.refetch()}
            className="cursor-pointer"
          >
            <RefreshCw className="size-3" />
            Refresh
          </Button>
        ) : null}
      </div>
      {cleanup.pendingPaths.size > 0 ? (
        <p role="status" className="text-muted-foreground px-1 text-xs">
          Deleting {cleanup.pendingPaths.size}{' '}
          {cleanup.pendingPaths.size === 1 ? 'worktree' : 'worktrees'} in the
          background…
        </p>
      ) : null}
      {cleanup.failures.length > 0 ? (
        <div
          role="alert"
          className="border-destructive/30 bg-destructive/5 space-y-2 rounded-lg border p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-destructive text-xs font-medium">
              Some worktrees could not be deleted. They are back in the list for
              retry.
            </p>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={cleanup.dismissFailures}
              className="cursor-pointer"
            >
              Dismiss
            </Button>
          </div>
          {cleanup.failures.map(({ target, message }) => (
            <p
              key={target.worktreePath}
              className="text-destructive break-words text-xs"
            >
              <span className="font-medium">{target.label}</span>: {message}
              <span className="mt-1 block break-all font-mono text-[10px]">
                {target.worktreePath}
              </span>
            </p>
          ))}
        </div>
      ) : null}
      {expanded ? (
        <div id="worktree-overview-list" className="space-y-2">
          {entries.length > 0 || filter ? (
            <Input
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              aria-label="Filter all worktrees"
              placeholder="Filter repos, branches, paths or status"
            />
          ) : null}
          {query.isPending ? (
            <p
              role="status"
              className="text-muted-foreground px-3 py-2 text-xs"
            >
              Reading worktrees…
            </p>
          ) : null}
          {query.error ? (
            <p role="alert" className="text-destructive px-3 text-xs">
              {query.error.message}
            </p>
          ) : null}
          {openError ? (
            <p role="alert" className="text-destructive px-3 text-xs">
              {openError}
            </p>
          ) : null}
          {failures.map(({ repo, error }) => (
            <p
              key={repo.path}
              role="alert"
              className="text-destructive px-3 text-xs"
            >
              {repo.name}: {error}
            </p>
          ))}
          {groups.map((group) => {
            const rows = visible.filter(
              ({ repo }) =>
                (sections.some((section) => section.id === repo.sectionId)
                  ? repo.sectionId
                  : null) === group.id,
            )
            if (!rows.length) return null
            return (
              <div
                key={group.id ?? 'unorganized'}
                className="border-border/60 bg-card overflow-hidden rounded-xl border"
              >
                <div className="text-muted-foreground border-border/60 flex items-center border-b px-3 py-2 text-[11px] font-semibold">
                  {group.name}
                  <span className="ml-2 font-normal">{rows.length}</span>
                  <span className="ml-auto">
                    {renderDeleteButton(
                      rows,
                      `Delete removable worktrees in ${group.name}`,
                    )}
                  </span>
                </div>
                <div className="divide-border/60 divide-y">
                  {rows
                    .sort(
                      (a, b) =>
                        a.repo.name.localeCompare(b.repo.name) ||
                        a.tree.path.localeCompare(b.tree.path),
                    )
                    .map(({ repo, tree }) => (
                      <div
                        key={tree.path}
                        className="hover:bg-accent/40 group flex items-center gap-2 px-3 py-2.5 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => setInspecting(repo.path)}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                          aria-label={`Inspect ${tree.branch ?? 'detached worktree'} in ${repo.name}`}
                        >
                          <span className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-md">
                            <GitBranch className="size-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span
                                className="max-w-full truncate text-[13px] font-medium"
                                title={tree.branch ?? tree.head ?? undefined}
                              >
                                {tree.branch ??
                                  `Detached · ${tree.head?.slice(0, 8) ?? 'unknown'}`}
                              </span>
                              <span className="text-muted-foreground text-[11px]">
                                {repo.name}
                              </span>
                            </span>
                            <span
                              className="text-muted-foreground mt-0.5 block truncate font-mono text-[10px]"
                              title={tree.path}
                            >
                              {tree.path}
                            </span>
                            <span className="text-muted-foreground mt-1 block text-[11px]">
                              {tree.lastActivityAt
                                ? `Git activity ${formatDistanceToNow(new Date(tree.lastActivityAt), { addSuffix: true })}`
                                : 'Git activity unknown'}
                              {tree.locked ? ' · Locked' : ''}
                            </span>
                            <span className="text-muted-foreground mt-1 block text-[11px] sm:hidden">
                              {tree.state === 'changes'
                                ? `${tree.changedCount} changes`
                                : labels[tree.state]}
                            </span>
                          </span>
                          <span
                            className={`hidden shrink-0 text-right text-[11px] sm:block ${['changes', 'unpushed'].includes(tree.state) ? 'text-primary' : 'text-muted-foreground'}`}
                          >
                            {tree.state === 'changes'
                              ? `${tree.changedCount} changes`
                              : labels[tree.state]}
                          </span>
                        </button>
                        {renderDeleteButton(
                          [{ repo, tree }],
                          `Delete ${tree.branch ?? 'detached worktree'} in ${repo.name}`,
                          true,
                        )}
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          disabled={
                            disabled ||
                            deleting !== null ||
                            opening !== null ||
                            ['missing', 'unavailable', 'bare'].includes(
                              tree.state,
                            )
                          }
                          loading={opening === tree.path}
                          onClick={() => void open(tree.path)}
                          className="cursor-pointer"
                        >
                          Open
                        </Button>
                      </div>
                    ))}
                </div>
              </div>
            )
          })}
          {query.data && !visible.length ? (
            <p className="text-muted-foreground px-3 py-3 text-xs">
              {search
                ? 'No worktrees match your filter.'
                : failures.length
                  ? 'No linked worktrees found in the repositories checked.'
                  : 'No linked worktrees in your tracked repositories.'}
            </p>
          ) : null}
          {entries.length > 0 ? (
            <p className="text-muted-foreground px-1 text-[11px] leading-relaxed">
              Linked checkouts only. Possibly stale means clean, no commits
              beyond the main checkout, and no recorded Git activity for 14+
              days.
            </p>
          ) : null}
        </div>
      ) : null}
      {inspecting ? (
        <WorktreesDialog
          repoPath={inspecting}
          onClose={() => setInspecting(null)}
          onOpen={onOpen}
          disabled={disabled || opening !== null}
        />
      ) : null}
      {deleting ? (
        <WorktreeDeleteDialog
          targets={deleting.targets}
          excludedCount={deleting.excludedCount}
          onConfirm={cleanup.remove}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </section>
  )
}
