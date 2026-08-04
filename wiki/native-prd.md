# Wiki NativeUI product brief

## Product model

Wiki is a workspace Markdown vault. Notes, folders, `.wiki` metadata, and `.trash` are authoritative on disk behind the Wiki API. The iPhone app focuses on browse, search, and capture; it must not attempt to mirror the desktop multi-tab editor or manipulate vault files directly.

## Routes and visual model

| Route                       | Purpose                   | Native treatment                                                                                    |
| --------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------- |
| `home`                      | Vault entry               | Recent notes, top folders, Search and Create note                                                   |
| `folder`                    | Folder contents           | Breadcrumb context and bounded folder/note rows                                                     |
| `search` / `search-results` | Find notes                | Native search and bounded results                                                                   |
| `note`                      | Read, edit, or trash note | Title, path, properties summary, bounded Markdown text, focused editor, confirmed recoverable trash |
| `related`                   | Links/backlinks           | Compact related-note rows                                                                           |
| `create`                    | Capture note              | Title and content fields with explicit Create                                                       |
| `edit`                      | Edit existing note        | Full raw Markdown with explicit Save; path remains stable and read-only                             |

Hierarchy is expressed through route context and breadcrumbs, not a desktop tree squeezed onto the phone.

## Desktop → iPhone parity matrix

| Capability         | Desktop reality                                                | iPhone decision / exact dependency                                                                                                |
| ------------------ | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| IA                 | Vault/tree, folders, tabs, editor, graph/backlinks, settings   | Home → folder/search/note/related; tabs become navigation history rather than a desktop tab bar                                   |
| Objects/details    | Markdown page, properties, headings, links/backlinks           | Bounded Markdown, property summary, folders and related links ship                                                                |
| Search/filter/sort | Full-vault search and tree ordering                            | Bounded search ships; advanced property filters need a typed query API                                                            |
| Create/edit/state  | Create/write/move/template/daily/property changes              | Create and focused Markdown update ship through narrow methods; rename/move/template/property changes remain desktop workflows    |
| Archive/delete     | Trash/restore/purge and vault deletion                         | Confirmed recoverable note trash ships; restore/purge and vault deletion remain desktop workflows                                 |
| Menus/toolbars     | Multi-tab Markdown toolbar, tree/context menus, vault settings | Capture/read navigation ships; formatting toolbar needs Markdown editing commands; vault controls remain settings-level workflows |
| Media              | Embedded local assets/import                                   | Needs verified asset-addressed transport and import API; local file paths cannot cross relay                                      |
| Async/error/empty  | Index/search/write failures and empty vaults                   | Empty/missing/broken-link/truncation states ship; write/index errors need shared inline retry UI                                  |
| Accessibility      | Tree indentation, tabs, editor controls                        | Headings, labeled rows, path text and explicit link direction; hierarchy never depends on indentation alone                       |

## Actions

| Gesture                                  | Authoritative API    | Risk          | Postcondition / confirmation                                            |
| ---------------------------------------- | -------------------- | ------------- | ----------------------------------------------------------------------- |
| Create note                              | `wiki.notes.create`  | `important`   | Explicit Create; refresh home and reveal the new note                   |
| Edit note                                | `wiki.notes.update`  | `important`   | Explicit Save updates one verified existing path and refreshes the note |
| Move note to Trash                       | `wiki.notes.delete`  | `destructive` | Native confirmation identifies recoverable Trash behavior; refresh home |
| Restore/purge, property or vault changes | broader capabilities | `destructive` | Deferred to desktop workflows                                           |

## Safe QA

- In personal data, only browse home/folders, search, open notes/related notes, scroll, and navigate back.
- Verify empty folders, missing notes, broken links, long Markdown, special-character paths, and truncation.
- Verify disconnect/reconnect retains route context without duplicating navigation.
- Do **not** submit Create in personal data. Mutation tests use a temporary vault.

## Deferred / shared needs

- Markdown preview/edit switching, breadcrumb primitives, dirty-dismiss handling, validation errors, and inline success announcement remain shared renderer needs.

## Native implementation checklist

- [x] Home, folder, search, note, and links data comes from workspace-scoped Wiki projections.
- [x] Hierarchical navigation carries normalized authoritative page paths instead of client-selected file access.
- [x] Create, focused Markdown update, and recoverable note-trash mutations use existing Wiki storage APIs.
- [x] Note trash is declared destructive so iOS confirms it; purge, vault deletion, and folder deletion remain deferred.
- [x] The native experience uses semantic SF Symbols; local embedded media remains deferred until verified asset transport exists.
- [x] Empty vault/folder/search, broken-link, missing-note, and bounded-result states are modeled.
- [x] Fields and actions have visible labels, and hierarchy/destructive meaning do not rely on indentation, color, or icons alone.
- [ ] Exercise browse, create, edit, cancel, confirmed trash, links, empty, loading, error, VoiceOver, and Dynamic Type in a live iOS simulator/device session.
