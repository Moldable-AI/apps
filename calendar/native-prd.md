# Calendar NativeUI product brief

## Product model

Calendar is a connected Google Calendar app on iPhone. Events remain authoritative in Google through the aivault-backed app API; local storage only retains UI intent. NativeUI must never imply offline event editing.

## Routes and visual model

| Route                       | Purpose             | Native treatment                                                        |
| --------------------------- | ------------------- | ----------------------------------------------------------------------- |
| `agenda`                    | Today               | Date context followed by chronological event rows                       |
| `upcoming`                  | Next two weeks      | Day-grouped, bounded agenda                                             |
| `day`                       | Explicit range      | A focused day/range list                                                |
| `search` / `search-results` | Find events         | Native search and bounded results                                       |
| `event`                     | Event detail        | Time, location, video link, description, organizer and capped attendees |
| `rsvp`                      | Change own response | Choice picker plus explicit Update RSVP button                          |

Color is supporting metadata; time and title carry meaning. All-day and timed events use distinct labels rather than layout alone.

## Desktop → iPhone parity matrix

| Capability         | Desktop reality                                                                    | iPhone decision / exact dependency                                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| IA                 | Agenda/calendar list opens event detail                                            | Today, upcoming, bounded day range, search, event, RSVP routes                                                                         |
| Objects/details    | Time, recurrence, organizer, guests, location, description, conference             | Core detail and capped guest list ship; full recurrence rule/description need typed fields in `calendar.events.get` projection         |
| Search/filter/sort | Text search and chronological Google results                                       | Search ships; today/upcoming/day are chronological; month-grid filtering is a desktop layout, not a missing object                     |
| Create/edit/state  | RSVP is local; Add event and provider editing are delegated to Google Calendar web | RSVP ships; create/edit require new authoritative Calendar RPCs with timezone, recurrence, attendee-update, and provider-error schemas |
| Archive/delete     | Event deletion is delegated to Google Calendar web                                 | Deferred: no authoritative delete RPC or declared risk scope exists                                                                    |
| Menus/toolbars     | Calendar account and event controls                                                | Account/OAuth stays Mac-owned; event response is a focused native form                                                                 |
| Media              | Conference/location links                                                          | Text metadata ships; tapping external URLs needs verified external-link handoff                                                        |
| Async/error/empty  | OAuth, network, provider failures                                                  | Connected/empty states ship; action errors need shared inline error/retry presentation                                                 |
| Accessibility      | Calendar color and visual grid                                                     | Time/all-day/RSVP are textual; color is never the sole event distinction                                                               |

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
- A reusable external-link treatment, action error state, and post-action announcement are shared renderer needs.

## Native implementation checklist

- [x] The entry route loads a bounded authoritative agenda with disconnected and empty projections.
- [x] Agenda, day, event-detail, and source-account navigation is declared.
- [x] RSVP updates are implemented as important-risk authoritative actions.
- [x] Destructive confirmation is not applicable because no destructive Calendar action is exposed.
- [x] Native icons and link/media omissions are documented without unverified assets.
- [x] Empty, loading, disconnected, missing-event, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, contrast, and touch-target verification.
- [ ] Live simulator QA of agenda navigation, reconnect, and isolated RSVP refresh has not been exercised in this audit.
- [ ] Event create/edit/delete, OAuth, and external-link handling remain deferred on authoritative APIs and shared host affordances.
