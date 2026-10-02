import { useQuery } from '@tanstack/react-query'
import { FolderGit, GitBranch, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import {
  Badge,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  useWorkspace,
} from '@moldable-ai/ui'
import type { WorktreeInfo, WorktreesResult } from '../../shared/worktrees'
import { formatDistanceToNow } from 'date-fns'

const labels: Record<WorktreeInfo['state'], string> = {
  changes: 'Has changes',
  unpushed: 'Unpushed commits',
  clean: 'Clean',
  'possibly-stale': 'Possibly stale',
  missing: 'Missing checkout',
  unavailable: 'Status unavailable',
  bare: 'Bare repository',
}
const priority: Record<WorktreeInfo['state'], number> = {
  changes: 0,
  unpushed: 1,
  unavailable: 2,
  clean: 3,
  'possibly-stale': 4,
  missing: 5,
  bare: 6,
}

export function WorktreesDialog({
  repoPath,
  onClose,
  onOpen,
  disabled,
}: {
  repoPath: string
  onClose: () => void
  onOpen: (path: string) => Promise<unknown>
  disabled: boolean
}) {
  const { workspaceId, fetchWithWorkspace } = useWorkspace()
  const [filter, setFilter] = useState('')
  const [opening, setOpening] = useState<string | null>(null)
  const [openError, setOpenError] = useState<string | null>(null)
  const query = useQuery<WorktreesResult>({
    queryKey: ['git-worktrees', workspaceId, repoPath],
    queryFn: async () => {
      const params = new URLSearchParams({ worktrees: '1', repoPath })
      const response = await fetchWithWorkspace(`/api/git?${params}`)
      const result = await response.json()
      if (!response.ok)
        throw new Error(result.error || 'Could not load worktrees.')
      return result
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  })
  const trees = query.data?.worktrees ?? []
  const visible = trees
    .filter((tree) =>
      `${tree.branch ?? ''} ${tree.path} ${labels[tree.state]}`
        .toLowerCase()
        .includes(filter.toLowerCase()),
    )
    .sort(
      (a, b) =>
        priority[a.state] - priority[b.state] ||
        Number(b.current) - Number(a.current) ||
        a.path.localeCompare(b.path),
    )
  const open = async (tree: WorktreeInfo) => {
    setOpenError(null)
    setOpening(tree.path)
    try {
      await onOpen(tree.path)
      onClose()
    } catch (error) {
      setOpenError(
        error instanceof Error ? error.message : 'Could not open worktree.',
      )
    } finally {
      setOpening(null)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value) onClose()
      }}
    >
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderGit className="size-4" />
            Worktrees
          </DialogTitle>
          <DialogDescription>
            All checkouts of this repository. Git activity is not proof an agent
            is running.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 border-b px-5 pb-3">
          <Input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter by branch, path or status"
            aria-label="Filter worktrees"
            className="min-w-0 flex-1"
          />
          <Button
            size="sm"
            variant="outline"
            loading={query.isFetching}
            onClick={() => void query.refetch()}
            className="cursor-pointer"
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </Button>
        </div>
        <DialogBody className="space-y-3">
          {query.isPending ? (
            <p role="status" className="text-muted-foreground text-sm">
              Reading worktrees…
            </p>
          ) : null}
          {query.error ? (
            <p role="alert" className="text-destructive text-sm">
              {query.error.message}
              {query.data ? ' Showing the last successful snapshot.' : ''}
            </p>
          ) : null}
          {openError ? (
            <p role="alert" className="text-destructive text-sm">
              {openError}
            </p>
          ) : null}
          {query.data ? (
            <p className="text-muted-foreground text-xs">
              {trees.length} checkouts ·{' '}
              {trees.filter((tree) => tree.state === 'changes').length} with
              changes ·{' '}
              {trees.filter((tree) => tree.state === 'possibly-stale').length}{' '}
              possibly stale
            </p>
          ) : null}
          {visible.map((tree) => (
            <article
              key={tree.path}
              className="border-border rounded-lg border p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                  <GitBranch className="size-3.5 shrink-0" />
                  <span className="break-all">
                    {tree.branch ||
                      (tree.bare
                        ? 'Bare repository'
                        : `Detached HEAD · ${tree.head?.slice(0, 8) ?? 'unknown'}`)}
                  </span>
                </h3>
                <Badge
                  variant={
                    tree.state === 'changes' || tree.state === 'unpushed'
                      ? 'secondary'
                      : 'outline'
                  }
                >
                  {labels[tree.state]}
                </Badge>
              </div>
              <p className="text-muted-foreground mt-1 select-text break-all font-mono text-xs">
                {tree.path}
              </p>
              <div className="text-muted-foreground mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                {tree.main ? <span>Main checkout</span> : null}
                {tree.current ? (
                  <span className="text-foreground font-medium">
                    Selected in Git
                  </span>
                ) : null}
                {tree.locked ? (
                  <span title={tree.locked}>Locked: {tree.locked}</span>
                ) : null}
                {tree.prunable ? (
                  <span>Prunable registration: {tree.prunable}</span>
                ) : null}
              </div>
              {tree.changedCount !== null ? (
                <div className="mt-2 text-xs">
                  {tree.changedCount > 0
                    ? `${tree.changedCount} changed files · ${tree.staged} staged · ${tree.unstaged} unstaged · ${tree.untracked} untracked${tree.conflicts ? ` · ${tree.conflicts} conflicts` : ''}`
                    : 'No uncommitted changes'}
                </div>
              ) : null}
              {!tree.error && !tree.bare ? (
                <p className="text-muted-foreground mt-1 text-xs">
                  {tree.upstream
                    ? `${tree.upstream} · ${tree.ahead ?? '?'} ahead / ${tree.behind ?? '?'} behind`
                    : 'No upstream configured — push status unknown'}
                  {!tree.main && tree.aheadOfMain !== null
                    ? ` · ${tree.aheadOfMain} commits not in main checkout`
                    : ''}
                </p>
              ) : null}
              {tree.error ? (
                <p className="text-destructive mt-2 text-xs">{tree.error}</p>
              ) : null}
              {tree.state === 'possibly-stale' ? (
                <p className="text-muted-foreground mt-2 text-xs">
                  Clean, no commits beyond the main checkout, and no recorded
                  Git activity for {query.data?.staleDays ?? 14}+ days. Review
                  before removing; this is not a safety check.
                </p>
              ) : null}
              <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                <div className="text-muted-foreground min-w-0 flex-1 text-xs">
                  <p title={tree.lastActivityAt ?? undefined}>
                    {tree.lastActivityAt
                      ? `Last Git activity ${formatDistanceToNow(new Date(tree.lastActivityAt), { addSuffix: true })}`
                      : 'Last Git activity unknown'}
                  </p>
                  {tree.lastCommitAt ? (
                    <p className="mt-1 break-words" title={tree.lastCommitAt}>
                      Commit{' '}
                      {formatDistanceToNow(new Date(tree.lastCommitAt), {
                        addSuffix: true,
                      })}{' '}
                      · {tree.lastCommitSubject}
                    </p>
                  ) : null}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="cursor-pointer"
                  disabled={
                    disabled ||
                    opening !== null ||
                    ['missing', 'unavailable', 'bare'].includes(tree.state)
                  }
                  loading={opening === tree.path}
                  onClick={() => void open(tree)}
                >
                  {tree.current ? 'View changes' : 'Open worktree'}
                </Button>
              </div>
            </article>
          ))}
          {query.data && !visible.length ? (
            <p className="text-muted-foreground py-4 text-center text-sm">
              {filter
                ? 'No worktrees match your filter.'
                : 'No worktrees found.'}
            </p>
          ) : null}
          <p className="text-muted-foreground text-xs leading-relaxed">
            Read-only overview; nothing is pruned or deleted. Activity comes
            from each checkout’s HEAD reflog, not file reads or running
            processes. Ahead/behind uses local refs, without fetching.
            {query.data
              ? ` Checked ${new Date(query.data.checkedAt).toLocaleTimeString()}.`
              : ''}
          </p>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
