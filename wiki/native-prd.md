# Wiki NativeUI product brief

## Product model

Wiki on iPhone is a read/search/capture companion for the active Markdown vault. Paths, templates, daily notes, Trash, and writes remain server-owned.

## Routes and visual model

| Route                       | Native treatment                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `home`                      | Vault metrics, Today and New Note header actions, divided Search/Trash destinations, folders, and recent notes |
| `folder`                    | Direct divided folder/note rows with server-projected `pathLabel` breadcrumb subtitle                          |
| `search` / `search-results` | Draft-backed SearchField, required check, direct divided results                                               |
| `note`                      | Properties, Markdown, Edit/Trash ActionToolbar, and one divided Connected notes row                            |
| `related`                   | Broken-link notices plus divided outbound/backlink rows                                                        |
| `create`                    | Server-projected bounded template labels resolved from stable slots on create                                  |
| `trash` / `trash-note`      | Browsable Trash collection/detail and Restore; no permanent delete                                             |
| `edit`                      | Focused raw Markdown save at a stable path                                                                     |

## Desktop → iPhone parity matrix

| Capability                                   | iPhone decision                                                                                            |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Vault/folder browse, search, read, links     | Ships                                                                                                      |
| Create/edit                                  | Ships through narrow note/native methods                                                                   |
| Daily note                                   | Today invokes `wiki.daily.open`, reusing the server open-or-create workflow, then refreshes the note route |
| Templates                                    | Up to four current vault templates plus Blank are projected and applied server-side                        |
| Trash                                        | Browse/detail/restore ships; permanent purge stays desktop-only                                            |
| Rename/move                                  | Desktop-only                                                                                               |
| Properties/vault administration/media import | Read-only properties ship; editing/admin/import remain desktop-only                                        |

## Actions

Create, save, daily-note, and restore are important. Note Trash is destructive and interpolates the page title. Every action has success feedback and an authoritative refresh destination.

## Safe QA

Use a temporary vault for create/template/daily/edit/trash/restore. Cover special-character paths, empty folders, no templates, broken links, long Markdown, and restore conflicts.

## Native implementation checklist

- [x] All collection rows are direct, divided, and disclose navigation.
- [x] Search is draft-backed and validated; decorative Notices were removed.
- [x] Today, bounded templates, Trash browsing, Trash detail, and restore ship.
- [x] Folder breadcrumbs are projected as `pathLabel`.
- [x] Rename/move and permanent Trash deletion are explicitly desktop-only.
- [ ] Live VoiceOver, Dynamic Type, reconnect, and destructive sheet QA remains.
