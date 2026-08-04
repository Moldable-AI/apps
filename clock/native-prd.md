# Clock NativeUI product brief

## Product promise

Clock on iPhone is a live remote surface for the same workspace world clocks, alarms, timers, and stopwatch used by the Mac app. The server owns every timestamp and state transition; `LiveTime` advances authoritative anchors locally while the surface is foregrounded.

## Routes and visual model

| Route                                     | Mobile job                       | Shipped treatment                                                                                                                                                                                     |
| ----------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `home`                                    | Switch among the four Clock jobs | Apple Clock-style `Tabs`: World Clock, Alarms, Timers, Stopwatch. One bounded `clock.ui.read` projection supplies all four clean sections. World Clock, Alarms, and Timers end with compact Add rows. |
| `world-clocks`                            | Browse saved cities              | Divided rows with live zoned time, relative offset, Add City header action, named destructive swipe delete, and an empty state.                                                                       |
| `new-world-clock` / `world-clock-results` | Add a city                       | Local search draft, bounded server results, divided direct Add rows.                                                                                                                                  |
| `alarms`                                  | Browse alarms                    | Compact next-alarm countdown, divided detail rows, New Alarm header action, named destructive swipe delete.                                                                                           |
| `alarm`                                   | Inspect and control one alarm    | Time, label, compact live next-fire countdown, status/repeat/created facts, and one toolbar with prominent Enable/Disable, Edit, and destructive Delete overflow.                                     |
| `new-alarm` / `edit-alarm`                | Create or edit                   | Validated `HH:mm` and label forms. Edit binds only to server-projected `/data/draft`; repeat is read-only.                                                                                            |
| `timers`                                  | Browse countdowns                | Divided rows with live countdowns, New Timer header action, detail navigation, named destructive swipe delete.                                                                                        |
| `timer`                                   | Control one countdown            | Large live countdown and one toolbar with prominent Pause/Resume, visible Reset/Edit, and destructive Delete overflow.                                                                                |
| `new-timer` / `edit-timer`                | Start or rename                  | Minute `Stepper` plus label for create; server-projected `/data/draft` for rename.                                                                                                                    |
| `stopwatch`                               | Run and review a stopwatch       | Live elapsed hero, stateful toolbar, and `TimelineItem` lap splits with fastest/slowest semantic tones and total timestamps.                                                                          |

## Desktop → iPhone parity matrix

| Product area      | Mac experience                                              | iPhone NativeUI                                                                   | Status / exact dependency                                                     |
| ----------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| IA                | Four segmented modes                                        | Four-tab `home`, retaining focused list/detail/create/edit routes                 | Implemented; route IDs from the earlier package remain stable.                |
| Live time         | Local ticking clocks, timer countdowns, stopwatch elapsed   | `LiveTime` uses `serverNow`, ISO anchors, running flags, and accumulated seconds  | Implemented; foreground ticking creates no wire traffic.                      |
| World clocks      | Add/search/delete cities and compare live local times       | Same bounded search and state mutations, with live row times                      | Implemented.                                                                  |
| Alarms            | Create/edit/repeat/toggle/delete; Mac rings and plays sound | Create/edit time+label, toggle/delete, next-fire countdown                        | Partial: repeat editing, ringing, sounds, and notifications remain Mac-owned. |
| Timers            | Presets/custom duration, live controls, sounds              | Custom minute creation, live countdown, pause/resume/reset/rename/delete          | Partial: presets, sound, and duration editing remain on Mac.                  |
| Stopwatch         | Live elapsed, start/stop/lap/reset, fastest/slowest laps    | Same state actions and semantic lap timeline                                      | Implemented.                                                                  |
| Empty/error/async | Query/mutation states                                       | Server empty records, host pending/error UI, per-action success messages          | Implemented; live simulator QA remains.                                       |
| Accessibility     | Tabular time and labeled controls                           | Monospaced accessible `LiveTime`, semantic toolbars/timeline, named confirmations | Requires device VoiceOver and Dynamic Type verification.                      |

## Mutations and safety

- Every mutation resolves through the existing Clock App API and refreshes the authoritative route.
- Important actions include create/edit/toggle/control operations and always provide a success message.
- Alarm, timer, and world-clock deletion interpolate the projected target name into destructive confirmation copy. Stopwatch Reset uses singleton-specific confirmation.
- Home-only action declarations refresh `home`; focused-route action IDs remain stable and refresh their existing list/detail routes.

## Honest limitations

- Workspace alarms do not ring or notify on iPhone. Alarm firing, sounds, and notification ownership stay on the Mac.
- Timer sounds and presets stay on the Mac.
- Alarm repeat-day editing and timer duration editing stay on the Mac.

## Native implementation checklist

- [x] `home` is the entry and mirrors the desktop app’s four segmented modes.
- [x] World clocks, countdown timers, stopwatch elapsed, and next-alarm detail use authoritative `LiveTime` projections.
- [x] Alarm and timer detail use one stateful `ActionToolbar` each.
- [x] Alarm/timer edit forms bind to dedicated server `/data/draft` records.
- [x] Repeated records use ChildList templates, dividers, disclosure where navigable, and named destructive swipes.
- [x] Stopwatch laps use `TimelineItem` with fastest/slowest state.
- [x] Every package action has risk, refresh route, and success message; destructive actions have confirmation.
- [x] Empty, missing-detail, and validation states are server-backed or host-owned.
- [ ] Live iOS simulator/device QA, VoiceOver, Dynamic Type, and touch-target verification remain.
