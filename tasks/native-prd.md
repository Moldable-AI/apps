# Tasks NativeUI product brief

## Product model

Tasks on iPhone is a workspace project/task client for capture, scanning, status/priority/label triage, completion, and lightweight comments. Kanban presentation remains desktop-only; all state changes use the Tasks server.

## Routes and visual model

| Route                             | Native treatment                                                                                                                            |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `projects`                        | Summary metrics and direct divided project rows with disclosure                                                                             |
| `project`                         | New Task header action, Edit/Delete toolbar, separate open/completed divided task lists; Complete and Delete swipes only here               |
| `search` / `search-results`       | Validated search and direct divided task rows without destructive swipes                                                                    |
| `task`                            | Complete/Reopen visible toolbar pair, Edit, named Delete overflow, readable labels/attachments, comment composer, Avatar + Timeline history |
| `create-project` / `edit-project` | Focused project forms                                                                                                                       |
| `create-task`                     | Task capture with priority                                                                                                                  |
| `edit-task`                       | Full real status ChoicePicker, priority, and bounded server-projected project label choices                                                 |

## Desktop → iPhone parity matrix

| Capability                                  | iPhone decision                                                                                                            |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Project/task hierarchy, search, create/edit | Ships                                                                                                                      |
| Status and completion                       | All five real statuses ship; Complete is low-risk and Reopen is important                                                  |
| Labels                                      | Existing project labels can be assigned from a bounded server-resolved slot picker; label management stays desktop-only    |
| Comments                                    | Reading and comment creation ship through the existing typed `tasks.comments.create` method; edit/delete stay desktop-only |
| Attachments                                 | Metadata ships; upload/download stays desktop-only                                                                         |
| Project README/logo and kanban drag/drop    | Desktop-only                                                                                                               |

## Actions

Every action has success feedback and a route-consistent refresh. Task deletion returns to `project`; project/task confirmations interpolate names. Search results deliberately omit Delete, while project task rows expose it with a toolbar fallback on detail.

## Safe QA

Use isolated storage for create/edit/complete/reopen/comment/delete. Cover empty projects, each status, no labels, six-plus project labels, no comments, long comments, and attachment metadata.

## Native implementation checklist

- [x] Direct divided project/task/search rows and disclosure ship.
- [x] Open project-task rows expose Complete; project task rows expose Delete; search does not.
- [x] Project New Task header action and task ActionToolbar ship.
- [x] Status, bounded labels, typed comment creation, Avatar, and Timeline comments ship.
- [x] Empty-state and limitations copy match available native routes.
- [ ] Live VoiceOver, Dynamic Type, confirmation, and reconnect QA remains.
