# Time Tracker NativeUI product brief

## Product model

Time Tracker stores workspace projects, entries, and one timer in `projects.json`, `entries.json`, and `timer.json` behind its API. The phone experience prioritizes seeing and controlling the current timer, then reviewing recent time.

## Routes and visual model

| Route                                         | Purpose                 | Native treatment                                                  |
| --------------------------------------------- | ----------------------- | ----------------------------------------------------------------- |
| `dashboard`                                   | Current status and week | Running timer card, week totals, recent entries, shortcuts        |
| `current-timer`                               | Timer focus             | Large elapsed/status treatment and Stop action when running       |
| `start-timer`                                 | Start work              | Project picker, optional description, explicit Start              |
| `entries`                                     | Recent entries          | Bounded chronological rows                                        |
| `entry`                                       | Entry detail            | Project, dates, duration, edit and confirmed permanent delete     |
| `choose-entry-project` / `create-entry`       | Manual entry capture    | Active-project selection plus native start/end date-time controls |
| `edit-entry`                                  | Edit entry              | Description and start/end date-time fields with explicit Save     |
| `summary`                                     | Weekly summary          | Total and per-project progress rows                               |
| `projects`                                    | Project directory       | Color/icon-supported rows and archived state                      |
| `project` / `create-project` / `edit-project` | Project management      | Detail, create/edit form, and reversible archive                  |

Elapsed time is derived from authoritative timer timestamps; the renderer must not write its own timer state.

## Desktop → iPhone parity matrix

| Capability         | Desktop reality                                       | iPhone decision / exact dependency                                                                                                            |
| ------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| IA                 | Live timer, weekly calendar/list, projects, export    | Dashboard → timer/start, entries, summary, projects; export remains a desktop file workflow                                                   |
| Objects/details    | Projects, running timer, entries, week totals         | All core objects and bounded editable entry/project drafts ship                                                                               |
| Search/filter/sort | Week/date navigation and chronological lists          | Recent chronological list and summary ship; arbitrary date ranges need native date-range params and calendar controls wired to `entries.list` |
| Create/edit/state  | Start/update/stop timer, create/edit entries/projects | Start/stop plus project and manual-entry create/edit ship through existing APIs                                                               |
| Archive/delete     | Archive projects, delete entries                      | Reversible project archive and confirmed permanent entry deletion ship; project deletion is unavailable because the store exposes no RPC      |
| Menus/toolbars     | Timer controls, project manager, export               | Focused timer controls ship; export needs iOS file-share integration and bounded export RPC                                                   |
| Media              | No primary media model                                | None required                                                                                                                                 |
| Async/error/empty  | Running clock, save/network errors                    | Idle/running/no-project states ship; live elapsed clock requires renderer clock/refresh policy; retries need shared action error UI           |
| Accessibility      | Color-coded projects and live timer                   | Project name/status text is primary; elapsed/running state must be announced without color                                                    |

## Actions

| Gesture             | Authoritative API                     | Risk          | Postcondition / confirmation                                                       |
| ------------------- | ------------------------------------- | ------------- | ---------------------------------------------------------------------------------- |
| Start timer         | `time-tracker.timer.startByProjectId` | `important`   | Explicit Start; validate project, refresh current timer                            |
| Stop and save       | `time-tracker.timer.stopAndSave`      | `important`   | Explicit Stop; refresh to idle and show saved entry in recents                     |
| Create/edit project | project methods                       | `important`   | Explicit Save; refresh project/list from the authoritative store                   |
| Archive project     | `time-tracker.projects.update`        | `important`   | Set archived and return to active projects; unarchive remains available on desktop |
| Create/edit entry   | entry methods                         | `important`   | Native date-time fields; server validates project and chronological bounds         |
| Delete entry        | `time-tracker.entries.delete`         | `destructive` | Native confirmation states permanent deletion; refresh entries                     |

## Safe QA

- In personal data, only inspect dashboard, current timer, entries, summary, projects, scrolling, and back navigation.
- Verify idle/running states, no-project state, archived projects, zero-week totals, long descriptions, and reconnect.
- Do **not** tap Start or Stop in personal data. Timer mutations require isolated API tests because they alter real time records.

## Deferred / shared needs

- Live elapsed-time updates need a renderer clock or bounded refresh policy.
- Action locking, offline/retry semantics, dirty-dismiss behavior, and inline success/error announcement remain shared renderer needs.

## Native implementation checklist

- [x] Dashboard/timer/entries/projects and focused detail/edit drafts come from workspace-scoped NativeUI projections.
- [x] Timer, entry, and project navigation carries stable authoritative IDs; manual entry creation selects an active project first.
- [x] Timer start/stop, project create/edit/archive, and entry create/edit use the existing JSON store APIs with server-side time/project validation.
- [x] Permanent entry deletion is destructive and explicitly confirmed; project deletion remains deferred because no authoritative delete RPC exists.
- [x] The app has no primary media model; project identity remains textual and does not depend on color alone.
- [x] Idle/running, no-project, no-entry, missing-detail, and bounded summary states are modeled.
- [x] Date/time fields and every action have visible labels; timer/project status is announced as text.
- [ ] Exercise timer locks, project/entry forms, cancel, archive, confirmed deletion, empty, loading, error, VoiceOver, and Dynamic Type in a live iOS simulator/device session.
