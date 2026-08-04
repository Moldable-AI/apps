# Todo NativeUI product brief

## Product model

Todo is a compact workspace list backed by authoritative `todos.json` storage and app APIs. NativeUI should preserve that simplicity instead of adding a second task model.

## Routes and visual model

| Route                          | Purpose        | Native treatment                                                                                                      |
| ------------------------------ | -------------- | --------------------------------------------------------------------------------------------------------------------- |
| `all` / `active` / `completed` | Filtered lists | Count summary plus direct divided disclosure rows with priority/due metadata and state-aware completion/delete swipes |
| `detail`                       | Todo detail    | Completion, priority, due date, creation metadata, and one native action toolbar                                      |
| `create`                       | New todo       | Server-projected title, priority, and due-date draft with explicit Create                                             |
| `edit`                         | Edit todo      | Server-projected title, priority, and due-date draft with explicit Save                                               |

Completion uses both text/icon and styling. Due-state labels remain understandable without color.

## Desktop → iPhone parity matrix

| Capability         | Desktop reality                                   | iPhone decision / exact dependency                                                                                        |
| ------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| IA                 | Single list with active/completed editing         | All/active/completed → detail; create/edit are focused routes                                                             |
| Objects/details    | Title, completion, priority, due date, timestamps | All fields read on detail; title, priority, and ISO due-date create/edit ship                                             |
| Search/filter/sort | Active/completed filters and saved order          | All three filters and authoritative order ship; desktop has no separate search experience                                 |
| Create/edit/state  | Create, edit, complete/reopen                     | Create/edit include due date through catalog-backed `DateTimeInput`; Complete/Reopen ship on collection swipes and detail |
| Archive/delete     | Permanent delete                                  | Ships behind title-specific destructive confirmation on collection swipes and detail overflow                             |
| Menus/toolbars     | Compact list/editor actions                       | Detail uses one `ActionToolbar`: server-visible Complete/Reopen, Edit, and destructive Delete overflow                    |
| Media              | No media model                                    | None required                                                                                                             |
| Async/error/empty  | Save failures and empty filters                   | Empty/missing states ship; save errors/retry need shared inline action feedback                                           |
| Accessibility      | Priority/completion styling                       | Priority/due/completion text, disclosure rows, labeled swipes, toolbar actions, and explicit form labels                  |

## Actions

| Gesture              | Authoritative API | Risk          | Postcondition / confirmation                                                                    |
| -------------------- | ----------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| Complete/reopen todo | `todo.complete`   | `low`         | Normal-role collection swipe or prominent detail action; refresh the authoritative source route |
| Create todo          | `todo.create`     | `important`   | Explicit Create passes the optional ISO due date; refresh all list                              |
| Edit todo            | `todo.update`     | `important`   | Explicit Save passes the optional ISO due date; refresh detail                                  |
| Delete todo          | `todo.delete`     | `destructive` | Title-interpolated confirmation is required before permanent removal                            |

## Safe QA

- In personal data, only browse filters, open detail, scroll, and navigate back.
- Verify empty filters, completed rows, missing/overdue due dates, priority labels, and missing IDs.
- Verify reconnect does not briefly show stale completion state as authoritative.
- Do **not** tap Complete, Create, or Save in personal data. Mutations are covered with temporary storage tests.

## Deferred / shared needs

- Bulk Clear completed needs a previewable batch action and is intentionally not exposed on iPhone.
- Dirty-form dismissal and richer inline field lifecycle remain shared renderer needs.

## Native implementation checklist

- [x] The entry route loads bounded active, completed, and detail projections.
- [x] All, active, completed, detail, create, and edit navigation is declared.
- [x] Todo create/edit and completion toggles are implemented against authoritative storage.
- [x] Todo deletion is destructive and package-confirmed before dispatch.
- [x] Native priority/state icons and text-only media policy require no unverified assets.
- [x] Empty filters, missing IDs, overdue/missing dates, loading-frame, reconnect, and action-error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, status announcement, and touch-target verification.
- [ ] Live simulator QA of navigation and disposable create/edit/complete/delete flows has not been exercised in this audit.
- [ ] Bulk Clear completed, keyboard shortcuts, and richer dirty-form lifecycle remain deferred on explicit platform contracts.
