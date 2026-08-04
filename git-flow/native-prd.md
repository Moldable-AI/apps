# Git NativeUI product brief

## Product role

Git on iPhone is for checking tracked repository health, reviewing bounded working-tree and historical text diffs, reading history, and making one deliberate local commit after reviewing both scope and message. Filesystem discovery and broader Git operations remain on Mac.

## Desktop → iPhone parity matrix

| Capability     | Desktop React                                                  | iPhone NativeUI                                                                                          | Decision                                                     |
| -------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| IA             | Repository dashboard → Changes/History tabs → file/commit diff | Repository list → Repository, with History header action and focused Commit Review                       | Desktop grouping translated into focused native routes       |
| Status         | Branch, tracking, ahead/behind, dirty files                    | Same bounded facts with server-owned success/warning badge                                               | Read parity for core health                                  |
| Changes        | Filter/select files, full diff, actions                        | Divided changed-file rows → bounded text diff                                                            | Text review ships; image/full/semantic review remains on Mac |
| Commit         | Select scope, generated/custom summary/body, commit/push/PR    | Commit Review shows bounded scope and editable generated complete message, then important toolbar action | Deliberate local commit ships; push/PR stays desktop-only    |
| History        | Paged history and commit/file inspection                       | 25 bounded commits → bounded commit diff                                                                 | Core read parity                                             |
| Branch/actions | Checkout/create/delete, discard, ignore, undo, push            | Read-only branch rows                                                                                    | Mutating operations need dedicated review contracts          |
| Truncation     | Desktop large-diff paging                                      | Conditional server-projected notices only when clipping occurs                                           | Honest bounded state                                         |

## Routes

- `repositories`: one divided list of tracked repositories.
- `repository`: projected clean/dirty tone, branch facts, prominent Commit Review toolbar link, divided changed files and non-navigable branch rows; History is a header action.
- `commit-review`: divided reviewed file scope, conditional truncation record, editable generated `TextArea`, and `ActionToolbar` dispatch labeled with the exact count.
- `diff`: bounded current text diff with a zero-or-one truncation notice.
- `history` → `commit`: bounded history and commit text diff with conditional truncation.

## Commit contract

- `git-flow.native.commitReview` resolves only an opaque tracked repository id, caps scope at 40 current changed paths, and uses the existing generated-message pipeline.
- The reviewed complete message uses its first line as the summary and remaining lines as the optional body.
- `git-flow.commit` receives the exact reviewed relative paths plus the edited message. It is `important`, never pushes, and refreshes `repository`.
- An empty or invalid message is rejected server-side; stale/untracked paths are rejected by the shared commit pipeline.

## Deferred honestly

- Selective staging UI, push, pull requests, checkout/create/delete branch, discard, ignore, undo, repository discovery, Finder/editor actions, and code-review findings remain on Mac.
- Bounded plain-text diffs ship. Complete large diffs, image diffs, and line-semantic review remain desktop-only.

## Native implementation checklist

- [x] Repository entry is one clean divided list.
- [x] History is a Repository header action; one-tap Commit All is removed.
- [x] Commit Review projects changed-file summary rows, an editable generated message, and count-specific toolbar dispatch.
- [x] Changed-file and branch templates include dividers; disclosure appears only on navigable file rows.
- [x] Repository status tone is success when clean and warning when dirty.
- [x] Working-tree and commit truncation notices are conditional server records.
- [x] Every action declares risk, refresh route, success message, bounded context, and display label.
- [ ] Live VoiceOver, Dynamic Type, stale-scope, generated-message failure, hook failure, and disposable commit QA remain to be exercised.
