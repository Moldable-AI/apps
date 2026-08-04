# Notes NativeUI product brief

## Product model

Notes is a workspace-scoped Markdown notebook. Each note is an authoritative JSON record under workspace `notes/`; archive/trash state is part of that record. NativeUI uses only the Notes app API.

## Routes and visual model

| Route                | Purpose              | Native treatment                                                      |
| -------------------- | -------------------- | --------------------------------------------------------------------- |
| `home`               | Recent active notes  | Search, Create, status-aware note rows                                |
| `search` / `results` | Find notes           | Native search over title/content/labels                               |
| `note`               | Read or trash a note | Title, metadata, labels, bounded Markdown text, confirmed soft delete |
| `create`             | New note             | Title and content fields with explicit Create                         |
| `edit`               | Edit note            | Prefilled title/content and explicit Save                             |

The phone model is a focused notebook: readable typography, native form controls, and no desktop-style split panes.

## Desktop → iPhone parity matrix

| Capability         | Desktop reality                                    | iPhone decision / exact dependency                                                                                                            |
| ------------------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                 | Active/archive/trash sidebar plus editor           | Active home, search, read, create, edit ship; archive/trash lists need route-specific `notes.native.read` projections                         |
| Objects/details    | Markdown, labels, pin/archive/trash metadata       | Markdown and status tags ship; label editing needs a native token-entry contract                                                              |
| Search/filter/sort | Title/content/label search; recent ordering        | Search and recent ordering ship; archive/trash filters await the projections above                                                            |
| Create/edit/state  | Create, edit, pin, archive, trash, restore         | Create/edit title/content and confirmed move-to-Trash ship; pin/archive/restore remain deferred until focused native routes and actions exist |
| Archive/delete     | Soft trash, restore, permanent delete, empty trash | Confirmed soft trash ships and remains recoverable on Mac; permanent operations and empty Trash remain desktop-only                           |
| Menus/toolbars     | Editor toolbar and list actions                    | Focused Create/Edit buttons replace desktop toolbar; Markdown formatting toolbar needs renderer editing commands                              |
| Media              | No first-class typed attachment API                | Omitted until Notes exposes asset-addressed attachment RPCs                                                                                   |
| Async/error/empty  | Save errors, empty folders/lists                   | Empty/missing/truncated states ship; dirty-dismiss and save errors need shared form state/error UI                                            |
| Accessibility      | Editor/list labels and pin icons                   | Labeled native fields, headings, status text; pin/archive/trash never rely on icon alone                                                      |

## Actions

| Gesture                          | Authoritative API   | Risk          | Postcondition / confirmation                                                 |
| -------------------------------- | ------------------- | ------------- | ---------------------------------------------------------------------------- |
| Create note                      | `notes.create`      | `important`   | Explicit Create; refresh home and reveal the created note                    |
| Save title/content edits         | `notes.update`      | `important`   | Explicit Save; refresh note with authoritative values                        |
| Move to trash                    | `notes.delete`      | `destructive` | Native confirmation names the note's recoverable move to Trash; refresh home |
| Permanently delete / empty trash | destructive methods | `destructive` | Requires a separate destructive confirmation sheet; deferred                 |

## Safe QA

- In personal data, only browse, search, open notes, scroll long content, and navigate back.
- Verify empty notes, untitled fallback, labels, pinned state, archived/trash badges, and truncation.
- Verify missing/deleted notes and reconnect produce stable terminal states.
- Do **not** submit Create or Save in personal data. Mutation tests use a temporary workspace.

## Deferred / shared needs

- Markdown editing is plain text on iPhone for now; preview/edit switching is deferred.
- Dirty-form dismissal, validation errors, and inline success announcements remain shared renderer needs.

## Native implementation checklist

- [x] Home/search/note entry data comes from workspace-scoped `notes.native.read` projections.
- [x] List, search, detail, create, and edit navigation use stable route IDs and note IDs.
- [x] Create, save, and recoverable move-to-Trash mutations call the existing Notes RPC store.
- [x] Move-to-Trash is declared destructive so iOS presents explicit confirmation; permanent deletion remains deferred.
- [x] Native SF Symbol names are semantic and the app has no first-class typed media assets to hydrate.
- [x] Empty, missing, and bounded-content states have stable native representations.
- [x] Controls have visible labels; status and destructive meaning do not rely on color or icons alone.
- [ ] Exercise create, edit, cancel, confirmed trash, search, empty, loading, error, VoiceOver, and Dynamic Type in a live iOS simulator/device session.
