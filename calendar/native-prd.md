# Calendar NativeUI product brief

## Product model

Calendar is a connected Google Calendar app on iPhone. Events remain authoritative in Google through the aivault-backed app API; local storage only retains UI intent. NativeUI must never imply offline event editing.

## Routes and visual model

| Route                       | Purpose             | Native treatment                                                                                    |
| --------------------------- | ------------------- | --------------------------------------------------------------------------------------------------- |
| `agenda`                    | Today               | One clean chronological divided list; Search and Pick a day are header actions                      |
| `upcoming`                  | Next two weeks      | Day-grouped, bounded agenda                                                                         |
| `pick-day`                  | Choose a date       | Bounded native `Calendar` control that opens `day`                                                  |
| `day`                       | Explicit date       | A focused, bounded chronological day list                                                           |
| `search` / `search-results` | Find events         | Native search and bounded results                                                                   |
| `event`                     | Event detail        | RSVP header action, time, recurrence, sanitized description, organizer and capped Avatar guest rows |
| `rsvp`                      | Change own response | Choice picker plus explicit Update RSVP button                                                      |

Color is supporting metadata; time and title carry meaning. All-day and timed events use distinct labels rather than layout alone.

## Desktop → iPhone parity matrix

| Capability         | Desktop reality                                                                               | iPhone decision / exact dependency                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| IA                 | Agenda/calendar list opens event detail                                                       | Today is one clean list; Search and native Pick a day header actions lead to focused routes; all event rows navigate directly |
| Objects/details    | Time, recurrence, organizer, guests, location, description, conference                        | Typed recurrence label, sanitized 6,000-character Markdown description, and 24-person Avatar guest projection ship            |
| Search/filter/sort | Text search and chronological Google results                                                  | Search ships; today/upcoming/day are chronological; month-grid filtering is a desktop layout, not a missing object            |
| Create/edit/state  | RSVP is authoritative; Add event and provider editing use the desktop Google Calendar handoff | RSVP ships as the event header action; create/edit stay explicitly Mac/provider-owned                                         |
| Archive/delete     | Event deletion is delegated to Google Calendar web                                            | Deferred: no authoritative delete RPC or declared risk scope exists                                                           |
| Menus/toolbars     | Calendar account and event controls                                                           | Account/OAuth stays Mac-owned; RSVP is the event header action and its update is a focused native form                        |
| Media              | Conference/location links                                                                     | Text metadata ships; tapping external URLs needs verified external-link handoff                                               |
| Async/error/empty  | OAuth, network, provider failures                                                             | Connected/empty states ship; action errors need shared inline error/retry presentation                                        |
| Accessibility      | Calendar color and visual grid                                                                | Time/all-day/RSVP are textual; color is never the sole event distinction                                                      |

## Actions

| Gesture                  | Authoritative API      | Risk        | Postcondition / confirmation                                              |
| ------------------------ | ---------------------- | ----------- | ------------------------------------------------------------------------- |
| Update RSVP              | `calendar.events.rsvp` | `important` | Explicit button; refresh event and show the authoritative response inline |
| Create/edit/delete event | Not currently exposed  | N/A         | Deferred; do not manufacture a client-local calendar model                |

## Safe QA

- In the personal workspace, only browse today/upcoming, search, open event detail, scroll attendees, and navigate back.
- Verify all-day, recurring, video, location-free, attendee-free, and empty-day events.
- Verify a disconnected account produces a useful connection state rather than a skeleton.
- Do **not** submit RSVP in personal data. Exercise RSVP only through mocked or isolated API tests.

## Deferred / shared needs

- Event create/edit/delete require explicit authoritative Google Calendar APIs, scopes, timezone/recurrence validation, attendee notification policy, and isolated provider mocks first; the current desktop app only hands those flows to Google Calendar web.
- A reusable verified external-link treatment and shared action-error presentation remain renderer needs. RSVP already has a native success message and route refresh.

## Native implementation checklist

- [x] The entry route loads a bounded authoritative agenda with disconnected and empty projections.
- [x] Agenda, native date picker, bounded day, search, event-detail, and RSVP navigation is declared.
- [x] Every repeated event row has a direct navigation target, divider template, disclosure indicator, and bounded display label.
- [x] Event detail projects recurrence, sanitized bounded description, and capped Avatar attendee rows.
- [x] RSVP updates are implemented as important-risk authoritative actions.
- [x] Destructive confirmation is not applicable because no destructive Calendar action is exposed.
- [x] Native icons and link/media omissions are documented without unverified assets.
- [x] Empty, loading, disconnected, missing-event, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, contrast, and touch-target verification.
- [ ] Live simulator QA of agenda navigation, reconnect, and isolated RSVP refresh has not been exercised in this audit.
- [ ] Event create/edit/delete, OAuth, and external-link handling remain deferred on authoritative APIs and shared host affordances.
