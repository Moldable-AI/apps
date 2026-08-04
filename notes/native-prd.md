# Notes NativeUI product brief

## Product model

Notes on iPhone is a workspace-scoped Markdown notebook for quick capture, search, reading, and lightweight organization. All records and mutations remain authoritative in the Notes server.

## Routes and visual model

| Route                | Native treatment                                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `home`               | Active notes, Create/Search header actions, divided Archived/Trash destinations, direct divided rows, Pin/Unpin, Archive, and Trash swipes |
| `search` / `results` | Draft-backed validated search and direct divided result rows with the same active-note triage                                              |
| `archived`           | Divided archived rows with Unarchive and Move to Trash swipes                                                                              |
| `trash`              | Divided Trash rows with Restore swipe; no permanent delete                                                                                 |
| `note`               | Markdown reader, status tags, updated metadata, Edit/Labels/Pin/Unpin/Restore toolbar states, named Trash action                           |
| `labels`             | Focused bounded multi-select picker over server-projected workspace labels                                                                 |
| `create` / `edit`    | Plain Markdown forms with required-title checks and explicit commit actions                                                                |

## Desktop → iPhone parity matrix

| Capability                 | iPhone decision                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Active/archive/trash IA    | Ships as focused collections backed by `notes.native.read(view)`                                                                     |
| Create, edit, search, read | Ships                                                                                                                                |
| Pin/unpin                  | Ships as low-risk native actions through the narrow `notes.native.setPin` wrapper                                                    |
| Archive/unarchive          | Ships through `notes.update`                                                                                                         |
| Trash/restore              | Recoverable Trash and restore ship; permanent delete and Empty Trash stay desktop-only                                               |
| Labels                     | Reading and assignment ship through an eight-slot server-resolved ChoicePicker; creating and administering labels stays desktop-only |
| Attachments                | Deferred until Notes exposes typed verified asset aliases                                                                            |

## Actions

Every action declares risk, refresh destination, and success text. Trash confirmations interpolate the authoritative note title. Pin state is server-projected (`canPin`, `canUnpin`, `nextPinned`); archive/trash collection membership is never derived on-device.

## Safe QA

Use a temporary workspace for create/edit/pin/archive/trash/restore. In personal data, limit QA to browse, search, open, scroll, and back navigation. Cover empty collections, long Markdown, untitled notes, labels, and missing records.

## Native implementation checklist

- [x] Active, archived, Trash, search, reader, create, and edit routes ship with stable IDs.
- [x] Collection repetition uses direct RichListItem templates with dividers and disclosure.
- [x] Pin, archive, Trash, unarchive, and restore have authoritative server actions and success feedback.
- [x] Reader actions use one ActionToolbar with visible state pairs and named destructive confirmation.
- [x] Label assignment uses a bounded server-projected picker and a narrow server-side slot resolver.
- [x] Permanent delete and Empty Trash are explicitly desktop-only.
- [ ] Live VoiceOver, Dynamic Type, action confirmation, and reconnect QA remains.
