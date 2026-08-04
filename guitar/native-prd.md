# Guitar NativeUI product contract

## Purpose and desktop truth

Guitar on iPhone is the mobile surface of the workspace-scoped Guitar app. Desktop owns interactive fretboard/tab playback, audio and MIDI behavior, recording, song import/editing, sound configuration, and course authoring. NativeUI exposes the same saved library, structured learning content, and course progress through authoritative app APIs.

Authoritative state lives under the active workspace app-data directory in `songs/*.json`, `song-sources/`, `folders.json`, `courses/*.json`, `course-progress.json`, and per-song sound/workspace settings. NativeUI uses `guitar.native.read` and `guitar.native.mutate`; clients do not parse storage files.

## Routes and visual model

| Route     | Mobile purpose                                      | Primary presentation                        |
| --------- | --------------------------------------------------- | ------------------------------------------- |
| `home`    | Continue learning and enter the library             | continue card and bounded navigation lists  |
| `songs`   | Browse all songs or a selected folder               | compact musical-metadata list, capped at 24 |
| `song`    | Read song/tutorial details                          | title, tags, facts, desktop playback notice |
| `courses` | Browse course progress                              | progress-aware course list                  |
| `course`  | Choose an ordered lesson                            | overview and lesson list                    |
| `lesson`  | Use objectives and lesson notes while away from Mac | disclosure sections and completion control  |

Every route has a useful structural first frame and remains functional without binary media.

## Interaction contract

- Implemented: search songs; create/rename/delete folders; move/delete songs; mark a lesson complete/incomplete; and reset a course through host-confirmed actions with refreshed authoritative state.
- Desktop-only hardware and authoring: playback/seek, fretboard/tab interaction, MIDI or microphone input, instrument installation, recording, song import/content editing, and course authoring.

## Desktop → iPhone parity matrix

| Area                        | Desktop truth                                              | iPhone implementation / disposition                                                                                                                       |
| --------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                          | Library, practice, courses, folders                        | Adapted to `home`, songs/folder, song, courses/course, and lesson routes.                                                                                 |
| Primary objects and details | Songs, folders, courses, lessons, interactive tab/practice | Same authoritative objects and metadata; detail is reference-only without fake fretboard/playback.                                                        |
| Search / filter / sort      | Library search, folder filter, saved order                 | Song search and folder filtering implemented; desktop-authored ordering is preserved, mobile reorder is deferred.                                         |
| Create                      | Song import, folder creation, course authoring             | Folder creation implemented; song import/course authoring need verified file import and structured editors.                                               |
| Edit / state                | Song/course edits, lesson progress, audio settings         | Lesson completion, folder rename, and song move implemented; content and hardware settings remain desktop-only.                                           |
| Archive / delete            | Song/folder deletion and course reset                      | Host-confirmed song/folder deletion and course reset implemented; no separate archive model exists.                                                       |
| Menus / toolbars            | Player, sound, edit, and practice toolbars                 | Focused route actions/forms replace dense chrome; player/hardware commands are omitted.                                                                   |
| Media                       | Tabs, fretboard animation, audio/MIDI                      | Text lesson/song reference only; requires shared native playback, audio-session, MIDI, and interruption ownership.                                        |
| Async / error / empty       | Import/playback loading and failures                       | Stable skeleton-independent content, bounded lists, empty states, inline success, and server errors; import/playback states follow deferred capabilities. |
| Accessibility               | Desktop pointer/keyboard controls                          | Native semantic controls, labels, Dynamic Type/reflow expectation, textual status, and no color-only meaning.                                             |

## Assets and playback

NativeUI does not simulate a fretboard or audio engine. A future playback bridge needs a shared lease/state contract, audio-session and interruption handling, and semantic observation events. Local source paths are stripped from mobile projections.

## Safe QA

Manual simulator QA is read-only: open each route, exercise navigation/back, empty states, dynamic type, and bounded content. Do not mutate personal progress during smoke testing. Automated mutation tests use temporary `MOLDABLE_HOME` storage, discover seeded course/lesson IDs via NativeUI reads, toggle and verify completion, restore it, and remove the temporary data.

## Deferred/shared needs

- Native playback/audio/MIDI domain bridge.
- Verified song-file import and bounded tab/course authoring contracts.
- Bindable validated icon tokens for state-dependent symbols.

## Native implementation checklist

- [x] The entry route loads bounded song, folder, course, and lesson projections.
- [x] Home, songs, folders, song detail, courses, course detail, and lesson navigation is declared.
- [x] Lesson completion, folder create/rename, and song move actions are implemented.
- [x] Folder/song deletion and course reset are destructive and package-confirmed.
- [x] Artwork assets use verified aliases or stable placeholders; unavailable playback is explicitly omitted.
- [x] Empty, missing, truncation, loading-frame, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, notation/tab reading, and touch-target verification.
- [ ] Live simulator QA of navigation and disposable mutation flows has not been exercised in this audit.
- [ ] Audio/MIDI playback, song import, and bounded tab/course authoring remain deferred on domain contracts.
