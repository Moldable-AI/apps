# Time Tracker NativeUI product brief

## Product promise

Time Tracker on iPhone is for the recurring mobile job first: see the authoritative elapsed timer with project and description context, then Start or Stop it. Entries, summaries, and projects are focused secondary routes backed by the same workspace JSON store as desktop.

## Routes and visual model

| Route                                   | Mobile job                 | Shipped treatment                                                                                                                                                               |
| --------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dashboard`                             | Read and control the timer | Live elapsed hero first, project/description facts, stateful Start/Stop toolbar, one compact Today metric with week detail, then divided Entries/Summary/Projects destinations. |
| `current-timer`                         | Focus the timer            | Live elapsed, project, description, start time, and stateful Start/Stop toolbar. Existing stable route retained.                                                                |
| `start-timer`                           | Begin work                 | Optional description plus divided direct project rows that start immediately.                                                                                                   |
| `entries`                               | Browse recent sessions     | New Entry header action; divided disclosure rows; named date+project destructive Delete swipe.                                                                                  |
| `entry`                                 | Inspect one session        | Project/date/duration facts and one toolbar with prominent Edit plus destructive Delete overflow.                                                                               |
| `choose-entry-project` / `create-entry` | Add manual time            | Divided project picker, then validated native start/end fields and explicit Save.                                                                                               |
| `edit-entry`                            | Correct a session          | Server-projected `/data/draft` fields and explicit Save.                                                                                                                        |
| `summary`                               | Compare time scopes        | Native `Tabs` segmented treatment for Today, This Week, and All Time, each with real totals and divided project rows.                                                           |
| `projects`                              | Browse active projects     | New Project and Archived header actions; divided disclosure rows with normal Archive swipe.                                                                                     |
| `archived-projects`                     | Browse archived projects   | Divided disclosure rows with normal Unarchive swipe and empty state.                                                                                                            |
| `project`                               | Inspect project state      | Created/status facts and one toolbar with prominent Edit plus stateful Archive/Unarchive overflow.                                                                              |
| `create-project` / `edit-project`       | Manage identity            | Name plus server-projected named color palette in a preset `ChoicePicker`; raw hex input is absent.                                                                             |

## Desktop → iPhone parity matrix

| Product area      | Mac experience                                                         | iPhone NativeUI                                                                             | Status / exact dependency                                                  |
| ----------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| IA                | Live timer in the primary toolbar, week list/calendar, project manager | Timer-first dashboard with focused Entries, Summary, and Projects routes                    | Implemented; matches desktop emphasis using iOS route idioms.              |
| Live timer        | Client ticks from stored start time                                    | `LiveTime` uses server-projected anchor, `serverNow`, running flag, and accumulated seconds | Implemented without polling or per-second wire traffic.                    |
| Entries           | Weekly list, create/edit/delete                                        | Recent bounded list, create/edit forms, detail toolbar, named destructive swipes            | Implemented; arbitrary week navigation remains desktop-only.               |
| Summaries         | Current week list/calendar totals                                      | Server computes current Sunday–Saturday range plus Today and All Time peer scopes           | Implemented; no all-time value is mislabeled as weekly.                    |
| Projects          | Create/edit/color/archive/unarchive/delete                             | Create/edit with named palette; active and archived lists; Archive/Unarchive                | Implemented except permanent project deletion, which remains desktop-only. |
| Export            | CSV/JSON file workflow                                                 | Not exposed                                                                                 | Deferred on bounded export RPC and iOS share/file handoff.                 |
| Empty/error/async | React Query states                                                     | Server empty records, host pending/error UI, per-action success messages                    | Implemented; live simulator QA remains.                                    |
| Accessibility     | Color dots plus text, live duration                                    | Names/status remain primary; semantic rows, toolbars, and accessible live duration          | Requires device VoiceOver and Dynamic Type verification.                   |

## Mutations and safety

- Start and Stop are important actions and refresh the timer-first route that dispatched them.
- New Entry and New Project are route-level header actions; forms submit only after explicit Save.
- Entry Delete is destructive and interpolates the projected project+date name into confirmation copy.
- Archive and Unarchive are important, reversible actions exposed in row swipes and project detail.
- Every action declares risk, refresh route, and success message; all contexts carry stable scalar IDs and human display labels.

## Honest limitations

- CSV/JSON export stays on the Mac until iPhone file sharing is connected.
- Week-by-week calendar navigation and live edits to a running timer’s project/description stay on the Mac.
- Permanent project deletion stays on the Mac; iPhone exposes reversible Archive and Unarchive.

## Native implementation checklist

- [x] `dashboard` remains entry and is timer-first with only one compact summary line.
- [x] Dashboard and timer focus use authoritative `LiveTime` elapsed projections.
- [x] Summary includes real Today, current-week, and all-time totals computed by the server.
- [x] Entry/project lists and pickers use direct divided rows; navigation rows disclose and immediate actions do not.
- [x] Entry Delete and project Archive/Unarchive swipes are declared with visible detail alternatives.
- [x] New Entry/New Project are header actions and all tappables have display labels.
- [x] Archived projects are browsable and can be unarchived.
- [x] Project color uses a server-projected named preset palette; raw hex fields are removed.
- [x] Every action has risk, refresh route, and success message; destructive Delete has target-specific confirmation.
- [ ] Live iOS simulator/device QA, VoiceOver, Dynamic Type, and offline/retry verification remain.
