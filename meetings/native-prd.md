# Meetings NativeUI product brief

## Product model

The iPhone app is a fast surface for reviewing meeting history. The desktop app remains the recording surface. Authoritative data lives in the workspace `meetings/` directory (`{id}.json`, `audio/`, templates, and settings) and is exposed through the app API; NativeUI never reads those files directly.

## Routes and visual model

| Route                               | Purpose                | Native treatment                                                                                                                       |
| ----------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `recent`                            | Recent meetings        | One clean divided disclosure list; Search and Stats stay in header actions                                                             |
| `search` / `search-results`         | Find a meeting         | Native search field and bounded results                                                                                                |
| `detail`                            | Meeting overview       | Title/date/duration, calendar context, attendee avatars, Edit/Enhance/Delete toolbar, and a divided Notes/Enhanced/Transcript list     |
| `notes` / `enhanced` / `transcript` | Read long-form content | Independently loaded content with native empty states; transcript uses up to 80 `TimelineItem` speaker segments with `Avatar` initials |
| `edit`                              | Edit title and notes   | Native text field and text area; explicit Save                                                                                         |
| `stats`                             | Recording summary      | Small metric cards and recent totals                                                                                                   |

The native app should feel like a meeting notebook, not a compressed recorder. Long transcripts are bounded and clearly marked when truncated.

## Desktop → iPhone parity matrix

| Capability         | Desktop reality                                                                              | iPhone decision / exact dependency                                                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                 | Library opens a full meeting detail/editor                                                   | Recent → detail → independently loaded notes, enhanced notes, transcript, edit                                                                            |
| Objects/details    | Metadata, calendar context, organizer/attendees, notes, transcript segments, enhanced output | Same core fields; people use Avatars and transcript is a bounded speaker-attributed timeline with a clipping receipt                                      |
| Search/filter/sort | Searchable reverse-chronological library                                                     | Search route and bounded reverse-chronological results; no additional desktop-only filters exist                                                          |
| Create/edit/state  | Record, resume, rename, edit manual and enhanced notes, enhance                              | Rename, manual/enhanced-note editing, and default-template enhancement ship; recording/resume requires iOS audio capture + cross-device session ownership |
| Archive/delete     | Permanent delete with associated audio cleanup                                               | Delete ships behind product-specific destructive confirmation; no archive model exists                                                                    |
| Menus/toolbars     | Recorder controls, templates, settings                                                       | Detail uses a compact toolbar: Edit prominent, Enhance visible, named Delete in overflow; template/settings administration remains desktop-only           |
| Media              | Microphone/system audio, playback, waveform                                                  | Omitted until verified asset-addressed audio delivery and iOS recording ownership are specified                                                           |
| Async/error/empty  | Live recording/transcription and save failures                                               | Notes, enhanced notes, and transcript have server-projected native empty states; saved enhancement returns an authoritative inline receipt                |
| Accessibility      | Desktop buttons/editor labels                                                                | Native headings, labeled rows/fields, textual duration/status; waveform is never the only status signal                                                   |

## Actions

| Gesture                 | Authoritative API       | Risk          | Postcondition / confirmation                                                                                                 |
| ----------------------- | ----------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Save title or notes     | `meetings.update`       | `important`   | Explicit Save; refresh detail and show saved values inline                                                                   |
| Save enhanced notes     | `meetings.update`       | `important`   | Explicit Save from a focused editor; refresh the enhanced-notes reading route                                                |
| Generate enhanced notes | `meetings.enhanceNotes` | `important`   | Visible detail-toolbar action saves with the authoritative default template, refreshes detail, and returns an inline receipt |
| Delete meeting          | `meetings.delete`       | `destructive` | Interpolated confirmation names the meeting and the data/audio that will be permanently removed                              |

## Safe QA

- In the personal workspace, only launch, scroll, search, open detail sections, navigate back, and inspect empty/truncated states.
- Verify a meeting without notes, enhanced notes, or transcript does not leave a permanent skeleton.
- Verify disconnect/reconnect and a missing meeting render a recoverable state.
- Do **not** tap Save or any future mutation control against personal data. Mutation coverage uses an isolated temporary workspace in automated tests.

## Deferred / shared needs

- Audio recording, microphone state, waveform, and playback remain desktop-only until an honest cross-device audio contract exists.
- Rich long-action progress and retry remain shared renderer improvements; bounded success/error delivery already uses the standard action result boundary.

## Native implementation checklist

- [x] The entry route is one divided recent-meeting list with Search and Stats header actions.
- [x] Meeting and content rows directly own navigation, disclosure indicators, dividers, and display labels.
- [x] Detail uses Edit/Enhance/Delete `ActionToolbar` semantics and a divided content destination list.
- [x] Calendar organizer/attendees project into bounded Avatar rows with compact metadata.
- [x] Transcript projects at most 80 speaker segments as Avatar + TimelineItem rows and reports clipping.
- [x] Notes, enhanced notes, and transcript use native server-projected EmptyStates rather than fallback prose.
- [x] Title and notes editing is implemented as an important-risk save action.
- [x] Enhancement is an important-risk action with authoritative save and receipt; meeting deletion is destructive, named, and package-confirmed.
- [x] Native meeting icons and text projections explicitly omit unavailable audio media.
- [x] Empty, missing-meeting, transcript-absent, loading-frame, reconnect, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, transcript reading, and touch-target verification.
- [ ] Live simulator QA of navigation and disposable save/delete flows has not been exercised in this audit.
- [ ] Recording, microphone state, waveform, playback, and template/settings administration remain deferred on honest cross-device and long-action administration contracts.
