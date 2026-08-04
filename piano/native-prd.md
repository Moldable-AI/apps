# Piano NativeUI product contract

## Purpose and desktop truth

Piano on iPhone is the mobile half of the existing workspace-scoped Piano app, not a second data store. The desktop experience owns playable notation, falling notes, the on-screen keyboard, MIDI input, sound/instrument settings, recording, song import/editing, and course authoring. NativeUI provides a fast library, course guide, and progress surface using the same authoritative app API.

Authoritative state is stored under the active workspace app-data directory: `songs/*.json`, `song-sources/`, `folders.json`, `courses/*.json`, `course-progress.json`, and the per-song sound/workspace settings files. NativeUI calls `piano.native.read` and `piano.native.mutate`; it never reads those files directly.

## Routes and visual model

| Route     | Mobile purpose                                              | Primary presentation                                |
| --------- | ----------------------------------------------------------- | --------------------------------------------------- |
| `home`    | Resume the current lesson and enter library/courses/folders | compact continue card plus bounded navigation lists |
| `songs`   | Browse all songs or one folder                              | metadata-rich list, capped at 24                    |
| `song`    | Read song metadata and tutorial summary                     | title, tags, facts, desktop playback notice         |
| `courses` | Browse learning paths and progress                          | progress-aware course list                          |
| `course`  | Read course overview and choose a lesson                    | overview plus ordered lesson list                   |
| `lesson`  | Carry a reference guide during practice                     | objectives, disclosure sections, completion control |

The first frame is textual and structural. No route depends on audio, MIDI, or artwork arriving before it can render.

## Interaction contract

- Implemented: search songs; create/rename/delete folders; move/delete songs; mark a lesson complete/incomplete; and reset a course through host-confirmed actions with refreshed authoritative state.
- Desktop-only hardware and authoring: play/pause/seek, MIDI or microphone capture, keyboard interaction, instrument installation, audio settings, song import/content editing, and course content editing.

## Desktop → iPhone parity matrix

| Area                        | Desktop truth                                                   | iPhone implementation / disposition                                                                                                                         |
| --------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                          | Library, practice, courses, folder views                        | Adapted to `home`, songs/folder, song, courses/course, and lesson routes.                                                                                   |
| Primary objects and details | Songs, folders, courses, lessons; playable song/practice detail | Same authoritative objects and metadata; song detail is reference-only because playback is deferred.                                                        |
| Search / filter / sort      | Library search and folder filtering; saved ordering             | Song search and folder filtering implemented; desktop-authored ordering is preserved, no mobile reorder control.                                            |
| Create                      | Import/create song, folder, course content                      | Folder creation implemented; song import and course authoring deferred on verified file import/editor contracts.                                            |
| Edit / state                | Song/course edits, lesson progress, playback/settings           | Lesson completion, folder rename, and song move implemented; content, audio, and settings editing deferred.                                                 |
| Archive / delete            | Song/folder delete and course-progress reset                    | Host-confirmed song/folder deletion and course reset implemented; no separate archive model exists.                                                         |
| Menus / toolbars            | Dense player, sound, edit, and library toolbars                 | Replaced by route actions and focused forms; hardware/player commands intentionally absent.                                                                 |
| Media                       | Notation, falling notes, keyboard, audio/MIDI                   | Textual lesson/song references only; requires a native audio/MIDI lease, interruption, and playback-state bridge.                                           |
| Async / error / empty       | Import/player loading and library empty/error states            | Stable structural first frame, bounded lists, empty states, inline success, and server errors; import/player async states deferred with those capabilities. |
| Accessibility               | Desktop keyboard/pointer affordances                            | Native semantic controls, labels, Dynamic Type/reflow expectation, textual status, and no color-only state.                                                 |

## Assets and playback

Songs are data-first and intentionally do not fake an audio player or keyboard in NativeUI. A future native playback bridge must have a durable play-state owner, audio-session policy, background/interruption behavior, and replay-safe semantic events. Source filesystem paths must never enter the mobile projection.

## Safe QA

Simulator/manual QA is read-only: launch from the app catalog; visit home, songs, a folder, song detail, courses, course detail, and lesson; verify back navigation, bounded lists, empty states, and rotation/dynamic type. Do not tap mutation controls against personal data during smoke QA. Mutation coverage uses a temporary `MOLDABLE_HOME`, discovers seeded course/lesson IDs through the API, toggles completion, verifies the refreshed projection, restores state, and deletes the temporary directory.

## Deferred/shared needs

- Native audio/playback and MIDI capability contracts; these are domain capabilities, not bespoke renderer widgets.
- Verified song-file import and bounded notation/course authoring contracts.
- A bindable, catalog-validated icon/SF Symbol token if icons need to vary with API state.

## Native implementation checklist

- [x] The entry route loads bounded song, folder, course, and lesson projections.
- [x] Home, songs, folders, song detail, courses, course detail, and lesson navigation is declared.
- [x] Lesson completion, folder create/rename, and song move actions are implemented.
- [x] Folder/song deletion and course reset are destructive and package-confirmed.
- [x] Artwork assets use verified aliases or stable placeholders; unavailable playback is explicitly omitted.
- [x] Empty, missing, truncation, loading-frame, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, notation/chord reading, and touch-target verification.
- [ ] Live simulator QA of navigation and disposable mutation flows has not been exercised in this audit.
- [ ] Audio/MIDI playback, song import, and bounded notation/course authoring remain deferred on domain contracts.
