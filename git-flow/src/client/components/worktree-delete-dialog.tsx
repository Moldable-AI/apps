import { useRef, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogBody,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Checkbox,
} from '@moldable-ai/ui'

export interface WorktreeDeleteTarget {
  repoPath: string
  worktreePath: string
  expectedHead: string | null
  changedCount: number
  untrackedCount: number
  label: string
}

export function WorktreeDeleteDialog({
  targets,
  excludedCount,
  onClose,
  onConfirm,
}: {
  targets: WorktreeDeleteTarget[]
  excludedCount: number
  onClose: () => void
  onConfirm: (targets: WorktreeDeleteTarget[], discardChanges: boolean) => void
}) {
  const submitted = useRef(false)
  const [discardConfirmed, setDiscardConfirmed] = useState(false)
  const dirtyCount = targets.filter((target) => target.changedCount > 0).length
  const remove = () => {
    if (submitted.current || (dirtyCount > 0 && !discardConfirmed)) return
    submitted.current = true
    onConfirm(targets, discardConfirmed)
    onClose()
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <AlertDialogContent
        size="lg"
        className="flex max-h-[min(80dvh,100%)] flex-col"
      >
        <AlertDialogHeader className="shrink-0">
          <AlertDialogTitle>
            {targets.length === 1
              ? 'Delete worktree?'
              : `Delete ${targets.length} worktrees?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Checkout folders will be deleted. Missing checkouts will be
            unregistered. Branches are kept.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogBody className="min-h-0 flex-auto space-y-3 overflow-y-auto">
          {dirtyCount > 0 ? (
            <div className="border-destructive/30 bg-destructive/5 space-y-3 rounded-lg border p-3">
              <p className="text-destructive text-sm">
                {dirtyCount}{' '}
                {dirtyCount === 1 ? 'worktree has' : 'worktrees have'}{' '}
                uncommitted changes. Deleting them permanently removes all
                checkout files, including untracked and ignored files.
              </p>
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <Checkbox
                  checked={discardConfirmed}
                  onCheckedChange={(checked) =>
                    setDiscardConfirmed(checked === true)
                  }
                />
                I understand that these uncommitted changes and files will be
                lost.
              </label>
            </div>
          ) : null}
          <ul className="divide-border divide-y rounded-lg border">
            {targets.map((target) => (
              <li key={target.worktreePath} className="px-3 py-2.5">
                <p className="break-words text-sm font-medium">
                  {target.label}
                </p>
                <p className="text-muted-foreground mt-1 break-all font-mono text-xs">
                  {target.worktreePath}
                </p>
                {target.changedCount > 0 ? (
                  <p className="text-destructive mt-1 text-xs">
                    {target.changedCount} changed files ·{' '}
                    {target.untrackedCount} untracked
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          {excludedCount > 0 ? (
            <p className="text-muted-foreground text-xs">
              {excludedCount} protected worktrees excluded. Main, selected,
              locked, unreadable, and saved-repository checkouts are kept, along
              with detached commits that are not preserved on a branch.
            </p>
          ) : null}
        </AlertDialogBody>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            primary
            variant="destructive"
            disabled={dirtyCount > 0 && !discardConfirmed}
            onClick={(event) => {
              event.preventDefault()
              remove()
            }}
          >
            Delete{' '}
            {targets.length === 1 ? 'worktree' : `${targets.length} worktrees`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
