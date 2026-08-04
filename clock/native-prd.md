# Clock NativeUI PRD

## Product intent

Clock on iPhone is the app's authoritative mobile surface for world times, alarms, timers, and the stopwatch. Changes must remain synchronized with desktop, display pending state clearly, and never use client-local hidden state as the source of truth.

## Routes

### `world-clocks` — World Clock

- Entry route with the latest authoritative snapshot and update time.
- World-clock rows show city, timezone, relative offset, and local time.
- Primary Add city flow with suggested cities and search.
- Rows expose confirmed trailing-swipe deletion.
- Navigation buttons open Alarms, Timers, and Stopwatch.

### `new-world-clock` — Suggested cities

- Search field plus common unsaved cities from the authoritative time-zone catalog.
- Tapping a row adds it once and returns to World Clock.

### `world-clock-results` — Time-zone search

- Searches city labels and IANA identifiers, capped at 60 results.
- Already-saved zones are excluded to prevent duplicate affordances.

### `alarms` — Alarm list

- Next alarm metric when one exists.
- Primary New alarm button.
- Tappable alarm rows show time, label, repeat schedule, and enabled state.
- Empty state explains how to create the first alarm.

### `alarm` — Alarm detail

- Time, label, status, repeat schedule, and creation date.
- Contextual Turn on/Turn off action.
- Edit alarm navigation.
- Delete warning followed by a confirmed destructive action.

### `new-alarm` — Create alarm

- Validated 24-hour `HH:mm` field and optional label.
- Creates an enabled one-shot alarm.
- Repeat-day authoring stays desktop-only until the native form can submit typed weekday arrays safely.

### `edit-alarm` — Edit alarm

- Edits time and label against the authoritative alarm projection.
- Displays the existing repeat schedule without silently changing it.
- Save refreshes the alarm detail.

### `timers` — Timer list

- Primary Start timer button.
- Tappable timer rows show name, run state, original duration, and current remaining snapshot.

### `timer` — Timer detail

- Remaining time metric and authoritative run state.
- Contextual Pause/Resume plus Reset.
- Rename navigation.
- Delete warning followed by a confirmed destructive action.

### `new-timer` — Start timer

- Native stepper for 1–180 minutes and optional label.
- Starts immediately through `clock.timers.start`.

### `edit-timer` — Rename timer

- Edits only the label.
- Duration, remaining time, and run state are shown/preserved.
- Duration editing is intentionally excluded until its semantics for running and paused timers are product-defined.

### `stopwatch` — Stopwatch

- Authoritative elapsed snapshot, status, and lap list.
- State-specific Start/Stop/Lap controls and confirmed Reset.
- Values refresh after actions and route entry; continuous ticking awaits the shared refresh contract.

## Native design

- Use familiar list/detail/form navigation rather than a dense desktop tab replica.
- Forms are short and submit explicitly; draft typing never emits semantic actions.
- Action buttons are state-specific so impossible Pause/Resume combinations are absent.
- Destructive buttons are preceded by a warning and rely on host confirmation.
- Alarm and timer rows expose a native trailing Delete swipe action that resolves through the same confirmed destructive package action as the detail button.
- Timer and world-clock values are authoritative snapshots, not simulated local clocks.

## Desktop → iPhone parity matrix

| Product area                     | Desktop React experience                                                                                | iPhone NativeUI direction                                                        | Status / exact dependency                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| IA                               | Four segmented tabs: World Clock, Alarms, Timers, Stopwatch                                             | World Clock entry plus explicit destinations and native list/detail/form stacks  | Implemented; route hierarchy replaces dense tab chrome.                                                                              |
| Objects/details                  | Clock rows; editable alarms; live timer rows; stopwatch laps                                            | World clocks, alarm/timer list + detail, stopwatch snapshot + laps               | Implemented, except continuous ticking needs route refresh/subscription policy.                                                      |
| Search/filter/sort               | City/time-zone search; alarms sorted by time; fixed timer presets                                       | City search; server-ordered alarms; custom timer stepper                         | Partial: timer presets are feasible but need toolbar/chip placement or repeated button-row guidance; custom creation is implemented. |
| Create/edit/state/archive/delete | Add/delete clocks; create/edit/toggle/delete alarms; start/pause/reset/delete timers; stopwatch actions | Same authoritative mutations, swipe deletes, confirmed destructive reset/delete  | Partial only for alarm repeat-day editing and timer duration editing; exact dependencies below. No archive model exists.             |
| Menus/toolbars                   | Tab toolbar and contextual add actions                                                                  | Primary route buttons and contextual list/detail actions                         | Partial: a declarative navigation-bar toolbar would move Add actions into canonical iOS placement.                                   |
| Media                            | Local timer/alarm sound playback                                                                        | No mobile sound playback or notification scheduling                              | Deferred: requires a cross-device notification/sound ownership policy plus iOS scheduling entitlement/adapter.                       |
| Async/error/empty                | React Query loading, empty, and mutation state                                                          | Host skeleton/error/pending/success plus app empty projections                   | Implemented for route/action lifecycle. Per-row pending identity remains a renderer gap for repeated swipe rows.                     |
| Accessibility                    | Labeled switches/buttons; tabular live time; reduced-motion-safe UI                                     | Labeled native fields/actions, semantic metrics, native rows, confirmation roles | Partial: live time announcement cadence needs an accessibility policy to avoid VoiceOver chatter.                                    |
| Responsive/native behavior       | Live client-side ticks and desktop dialogs                                                              | Native route stacks, search, swipe actions, host confirmation                    | Partial: authoritative interval/subscription refresh is the remaining core gap.                                                      |

## Mutations and confirmation

| Action                    | API                                        | Risk          | Post-action route |
| ------------------------- | ------------------------------------------ | ------------- | ----------------- |
| Create alarm              | `clock.alarms.create`                      | `important`   | `alarms`          |
| Edit/enable/disable alarm | `clock.alarms.update`                      | `important`   | `alarm`           |
| Delete alarm              | `clock.alarms.delete`                      | `destructive` | `alarms`          |
| Start timer               | `clock.timers.start`                       | `important`   | `timers`          |
| Rename timer              | `clock.timers.update`                      | `important`   | `timer`           |
| Pause timer               | `clock.timers.pause`                       | `important`   | `timer`           |
| Resume timer              | `clock.timers.resume`                      | `important`   | `timer`           |
| Reset timer               | `clock.timers.reset`                       | `important`   | `timer`           |
| Delete timer              | `clock.timers.delete`                      | `destructive` | `timers`          |
| Add world clock           | `clock.worldclocks.create`                 | `important`   | `world-clocks`    |
| Delete world clock        | `clock.worldclocks.delete`                 | `destructive` | `world-clocks`    |
| Start/stop/lap stopwatch  | `clock.stopwatch.start` / `.stop` / `.lap` | `important`   | `stopwatch`       |
| Reset stopwatch           | `clock.stopwatch.reset`                    | `destructive` | `stopwatch`       |

Important actions use the host's elevated-action policy and expose a pending source button while executing. Destructive actions require explicit confirmation; cancellation must not dispatch the RPC.

## Native implementation checklist

- [x] Entry and bounded data loading cover world clocks, alarms, timers, and stopwatch state.
- [x] World-clock, alarm, timer, stopwatch, create, edit, and search navigation is declared.
- [x] Alarm/timer/world-clock CRUD and valid stopwatch state actions are implemented.
- [x] Alarm, timer, world-clock, and stopwatch-reset destructive actions are package-confirmed.
- [x] Native clock/state icons and text-only temporal projections require no unverified media assets.
- [x] Empty, missing, validation, loading-frame, reconnect, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, time-value announcement, and touch-target verification.
- [ ] End-to-end simulator QA remains unverified; the cases below must use disposable state.

- [ ] World clock, alarm, timer, and stopwatch empty states are stable and useful.
- [ ] Suggested-city and searched-city rows add exactly one valid IANA zone.
- [ ] World-clock swipe Delete confirms and removes only the selected city.
- [ ] New alarm rejects missing or malformed time without dispatch.
- [ ] Editing an alarm preserves repeat days and enabled state.
- [ ] Enable/disable shows only the applicable action and refreshes detail.
- [ ] Alarm deletion requires confirmation; cancel preserves the alarm.
- [ ] Swiping an alarm exposes Delete and uses the same confirmation copy as detail deletion.
- [ ] Starting a timer creates one running timer with the requested label/duration.
- [ ] Renaming a timer preserves duration, remaining time, and running state.
- [ ] Pause, resume, and reset refresh the authoritative timer detail.
- [ ] Timer deletion requires confirmation; cancel preserves the timer.
- [ ] Swiping a timer exposes Delete without interfering with row navigation or edge-swipe Back.
- [ ] Deleted detail routes return to their list without a blank shell.
- [ ] Reconnect/reopen displays server state rather than stale local draft state.
- [ ] Stopwatch exposes only valid state actions; Lap records while running and Reset confirms.
- [ ] Every action risk equals the matching `moldable.json` scope.
- [ ] Live ticking, canonical time/repeat controls, notifications/sounds, timer-duration editing, richer swipe behavior, and toolbar placement remain deferred on the contracts below.

## Deferred with exact dependencies

- Live timer/stopwatch/world-clock ticks require a declarative bounded interval or cursor/subscription refresh policy with background pausing and reconnect replay.
- Native alarm time editing requires a time-of-day control that binds canonical `HH:mm` without inventing a date/time-zone conversion.
- Repeat-weekday editing requires ChoicePicker options to preserve typed numeric JSON values in a multi-selection array; the App API correctly expects `Weekday[]`.
- Alarm sound, snooze, and notification delivery require an explicit desktop-vs-iPhone ownership policy, notification scheduling adapter, permission UX, and reconciliation of delivered/snoozed state.
- Timer duration editing requires a new authoritative App API scope defining whether edits preserve elapsed progress, restart, or proportionally rescale running/paused timers; `clock.timers.update` is intentionally rename-only.
- Leading/full-swipe behavior requires RichListItem swipe edge and `allowsFullSwipe` contract fields; current trailing actions are bounded and confirmed.
- Navigation-bar Add actions require a route toolbar contract; current primary buttons are accessible but not canonical toolbar placement.
