# Meetings NativeUI product brief

## Product model

The iPhone app is a fast surface for reviewing meeting history. The desktop app remains the recording surface. Authoritative data lives in the workspace `meetings/` directory (`{id}.json`, `audio/`, templates, and settings) and is exposed through the app API; NativeUI never reads those files directly.

## Routes and visual model

| Route                               | Purpose                | Native treatment                                                                                                |
| ----------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| `recent`                            | Recent meetings        | Search affordance, compact meeting rows, stats shortcut                                                         |
| `search` / `search-results`         | Find a meeting         | Native search field and bounded results                                                                         |
| `detail`                            | Meeting overview       | Title, date/duration, summary, links to notes/enhanced notes/transcript                                         |
| `notes` / `enhanced` / `transcript` | Read long-form content | One independently loaded, scrollable section with stable empty states; enhanced notes can open a focused editor |
| `edit`                              | Edit title and notes   | Native text field and text area; explicit Save                                                                  |
| `stats`                             | Recording summary      | Small metric cards and recent totals                                                                            |

The native app should feel like a meeting notebook, not a compressed recorder. Long transcripts are bounded and clearly marked when truncated.

## Desktop → iPhone parity matrix

| Capability         | Desktop reality                                                         | iPhone decision / exact dependency                                                                                                                                          |
| ------------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                 | Library opens a full meeting detail/editor                              | Recent → detail → independently loaded notes, enhanced notes, transcript, edit                                                                                              |
| Objects/details    | Metadata, calendar context, notes, transcript segments, enhanced output | Same meeting identity and core fields; transcript is a bounded reading projection                                                                                           |
| Search/filter/sort | Searchable reverse-chronological library                                | Search route and bounded reverse-chronological results; no additional desktop-only filters exist                                                                            |
| Create/edit/state  | Record, resume, rename, edit manual and enhanced notes, enhance         | Rename plus manual/enhanced-note editing ships; recording/resume requires iOS audio capture + cross-device session ownership; regeneration needs long-action progress/retry |
| Archive/delete     | Permanent delete with associated audio cleanup                          | Delete ships behind product-specific destructive confirmation; no archive model exists                                                                                      |
| Menus/toolbars     | Recorder controls, templates, settings                                  | Reading/edit affordances become route actions; template/settings APIs exist but need mobile information architecture and long-action feedback                               |
| Media              | Microphone/system audio, playback, waveform                             | Omitted until verified asset-addressed audio delivery and iOS recording ownership are specified                                                                             |
| Async/error/empty  | Live recording/transcription and save failures                          | Stable empty/missing/truncated states ship; streaming progress/retry requires shared renderer action-progress state                                                         |
| Accessibility      | Desktop buttons/editor labels                                           | Native headings, labeled rows/fields, textual duration/status; waveform is never the only status signal                                                                     |

## Actions

| Gesture                 | Authoritative API       | Risk          | Postcondition / confirmation                                                                    |
| ----------------------- | ----------------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| Save title or notes     | `meetings.update`       | `important`   | Explicit Save; refresh detail and show saved values inline                                      |
| Save enhanced notes     | `meetings.update`       | `important`   | Explicit Save from a focused editor; refresh the enhanced-notes reading route                   |
| Delete meeting          | `meetings.delete`       | `destructive` | Product-specific confirmation names the meeting data and audio that will be permanently removed |
| Generate enhanced notes | `meetings.enhanceNotes` | `important`   | Deferred until long-running action progress and retry are available                             |

## Safe QA

- In the personal workspace, only launch, scroll, search, open detail sections, navigate back, and inspect empty/truncated states.
- Verify a meeting without notes, enhanced notes, or transcript does not leave a permanent skeleton.
- Verify disconnect/reconnect and a missing meeting render a recoverable state.
- Do **not** tap Save or any future mutation control against personal data. Mutation coverage uses an isolated temporary workspace in automated tests.

## Deferred / shared needs

- Audio recording, microphone state, waveform, and playback remain desktop-only until an honest cross-device audio contract exists.
- Action progress, retry, and accessible inline success/error feedback remain shared renderer requirements.

## Native implementation checklist

- [x] The entry route loads bounded meeting summaries and detail projections.
- [x] Meeting list, detail, notes, and transcript navigation is declared.
- [x] Title and notes editing is implemented as an important-risk save action.
- [x] Meeting deletion is destructive and package-confirmed before dispatch.
- [x] Native meeting icons and text projections explicitly omit unavailable audio media.
- [x] Empty, missing-meeting, transcript-absent, loading-frame, reconnect, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, transcript reading, and touch-target verification.
- [ ] Live simulator QA of navigation and disposable save/delete flows has not been exercised in this audit.
- [ ] Recording, microphone state, waveform, playback, enhancement, and templates remain deferred on an honest cross-device audio contract.
