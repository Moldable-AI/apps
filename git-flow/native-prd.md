# Git NativeUI PRD

## Product intent

Git on iPhone is a path-safe repository status and history app with one deliberate mutation: committing all current changes using the Git app's authoritative generated message pipeline.

## Audited authority

- Desktop: repository discovery, changed-file selection, diff/review, commit-message generation, commit/push/PR, branches, editors, discard, gitignore, undo, and confirmations.
- API: Git server helpers own repository validation and all Git subprocess behavior. Native routes use opaque `git-repo-*` ids.
- Storage: workspace settings and UI intent are app-owned; repositories themselves remain authoritative Git worktrees outside app data.

## Native routes and visual model

- `repositories`: compact tracked repositories with branch and clean/changed status.
- `repository`: branch/tracking facts, relative changed paths, conditional commit-all control, and bounded branch list.
- `history`: bounded commit rows without avatar URLs or local paths.

## Actions

- Implemented: Commit all current changes through `git-flow.commit`; the server resolves the opaque repository id before using the shared staging/hooks/message/commit pipeline.
- Commit is `important`; an explicit “Commit all N changes” tap confirms scope. It never pushes or opens a PR.
- Deferred: selective staging, custom message editing, push, PR, checkout, discard, ignore, undo, repository removal, and repository discovery.
- Destructive discard/undo controls require a separate confirmation contract.

## Safe simulator QA

- Render clean, dirty, detached, no-history, many-files, and many-branches fixtures.
- Assert no `/Users/`, `file:`, or repository path appears in snapshots or action context.
- Verify commit control is absent when clean and names the full changed-file count when dirty; do not invoke in read-only automation.
- Verify history remains bounded and compact.

## Honest limitations and shared needs

- NativeUI displays bounded plain-text diffs; it does not yet expose line-level additions/deletions semantics.
- Shared need: confirmation sheet for destructive Git operations.
- Shared need: richer action result feedback to expose the new commit hash without another route field.

## Desktop → iPhone parity matrix

| Capability               | Desktop React                                          | iPhone NativeUI                                        | Status / dependency                                                  |
| ------------------------ | ------------------------------------------------------ | ------------------------------------------------------ | -------------------------------------------------------------------- |
| Information architecture | Repository list → changes/history → file/commit detail | Repository list → status/history → bounded diff/commit | Core review parity                                                   |
| Primary objects          | Repositories, files, commits, branches                 | Same objects with opaque repository IDs                | Parity for exposed objects                                           |
| Detail views             | Text/image diff, history and commit detail             | Bounded text diff and commit patch                     | Image diff needs verified binary preview metadata                    |
| Search/filter/sort       | File filters, selection and branch/repo switchers      | Bounded changed files/history                          | Cursor/filter APIs required for large repositories                   |
| Create                   | Commit, branch, PR                                     | Commit all                                             | Branch/PR flows require explicit transport-neutral actions and forms |
| Edit                     | Message edit, staging selection, gitignore             | Generated commit-all pipeline                          | Multi-select staging/diff review controls required                   |
| State/archive/delete     | Push, discard, ignore, undo, repo remove               | No destructive Git state operations                    | Missing scoped APIs plus destructive review/confirmation             |
| Menus/toolbars           | Quick ship, ship all, branch/repo/file menus           | Commit-all and navigation buttons                      | Push/PR remain intentionally absent                                  |
| Media                    | Image file preview                                     | Text diff only                                         | Verified repository image preview contract required                  |
| Async/error/empty        | Review/commit/push progress and clean state            | Clean/dirty/no-history/truncation and action feedback  | Covered for available workflows                                      |
| Accessibility            | Keyboard navigation and diff semantics                 | Native list labels, headings and code block            | Diff line semantics need catalog support                             |

## Native implementation checklist

- [x] The entry route loads bounded repository status, changed-file, diff, and history projections.
- [x] Repository, changes, file diff, and commit-history navigation is declared.
- [x] Commit-all is implemented as an important-risk authoritative action.
- [x] Destructive confirmation is not applicable because discard, remove, and other destructive Git actions are not exposed.
- [x] Native repository/file icons and text diffs avoid unverified binary previews.
- [x] Clean, dirty, no-history, truncation, loading-frame, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, code/diff semantics, and focus-order verification.
- [ ] Live simulator QA of repository navigation and isolated commit-all has not been exercised in this audit.
- [ ] Selective staging, custom messages, push/PR, checkout, discard, ignore, undo, and repository removal remain deferred on scoped APIs and review controls.
