# Code NativeUI product brief

## Product role

Code on iPhone is a safe source-reading companion for trusted recent projects. It preserves folder context, supports focused file search, and opens bounded text files. It does not pretend to be a mobile IDE.

## Desktop → iPhone parity matrix

| Capability        | Desktop React                                                                  | iPhone NativeUI                                                           | Decision                                                          |
| ----------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| IA                | Recent project picker → IDE with file tree, tabs, editor, terminal and preview | Recent Projects → Files hierarchy → File; Search is a Files header action | Desktop project/tree structure preserved as focused native routes |
| Projects          | Folder picker, recent projects, active tabs                                    | Opaque recent-project rows with last-opened trailing text                 | Read-only trusted project selection ships                         |
| Files             | Lazy nested file tree with ignore rules                                        | Bounded top-level `DisclosureGroup` sections containing divided file rows | Hierarchy ships without local root paths                          |
| Search            | Command palette file search                                                    | Focused Search form → bounded divided results                             | Search parity for names and relative paths                        |
| Reader            | Monaco text editor and image preview                                           | Bounded copyable `CodeBlock` for text; binary empty state                 | Source reading ships; writes do not                               |
| Media             | Desktop image preview from local files                                         | No image bytes or local paths                                             | Verified asset aliases are required before native image preview   |
| Mutations/runtime | Edit/save/create/rename/delete, terminal and browser preview                   | None                                                                      | Conflict, process, and filesystem ownership remain desktop-only   |

## Routes

- `projects`: one divided list of trusted recent projects, with last-opened dates as trailing text.
- `project` (“Files”): bounded top-level folder disclosures; each file row shows relative directory metadata and navigates to the reader. Search is the header action.
- `search` (“Search”): local draft with required submission.
- `search-results`: bounded divided authoritative file results.
- `file`: relative path, file facts, bounded source `CodeBlock`, and honest binary state.

## Data and safety boundary

- `code-editor.files.search` resolves only opaque ids for current/recent trusted projects, applies project ignore rules, and caps results.
- Native projections group at most 60 files into at most 16 top-level sections; every record contains only an opaque project id and relative path.
- `code-editor.native.file.read` rejects absolute/traversal/symlink escapes and caps text content.
- No NativeUI action mutates files, starts processes, or opens unverified preview media.

## Deferred honestly

- Text editing/save, tabs/dirty state, file creation/rename/delete, diffs, terminal/process panels, and browser preview remain on Mac.
- Binary/image preview needs verified asset aliases; raw local image paths cannot cross Relay.
- Deep lazy folder navigation and pagination remain future refinements beyond the current bounded top-level grouping.

## Native implementation checklist

- [x] Entry route is one divided recent-project list.
- [x] Files route is hierarchical through bounded top-level `DisclosureGroup` sections.
- [x] Search moved to the Files header; the inline project search form/button were removed.
- [x] Project, folder-file, and search-result rows use divider templates and disclosure only when navigable.
- [x] Last-opened dates use trailing text; generic per-file icons are absent.
- [x] Route titles are “Files” and “Search”; image-preview limitation is explicit.
- [x] Hono CORS middleware supports the desktop shell health check.
- [ ] Live VoiceOver, Dynamic Type, very deep trees, symlink fixtures, and iOS reader QA remain to be exercised.
