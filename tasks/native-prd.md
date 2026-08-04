# Tasks NativeUI product brief

## Product model

Tasks is a workspace project/task system. `tasks-data.json`, settings, and attachment files are authoritative behind the Tasks API. The native app is optimized for capture, triage, and completion rather than reproducing the desktop kanban and editor chrome.

## Routes and visual model

| Route            | Purpose           | Native treatment                                                                     |
| ---------------- | ----------------- | ------------------------------------------------------------------------------------ |
| `projects`       | Project directory | Compact project rows with progress and Create project                                |
| `project`        | Project task list | Summary, progress, New task, status-grouped rows                                     |
| `task`           | Task detail       | Status, priority, description, criteria, labels, comments, edit and confirmed delete |
| `create-project` | New project       | Name, key, summary form                                                              |
| `create-task`    | New task          | Title, description, criteria and priority form                                       |
| `edit-project`   | Edit project      | Name, key, and summary form; explicit Save                                           |
| `edit-task`      | Edit task         | Title, description, criteria, and priority form; explicit Save                       |

Status and priority are always written as text, not communicated by color alone. Large descriptions and criteria remain bounded.

## Desktop → iPhone parity matrix

| Capability         | Desktop reality                                                          | iPhone decision / exact dependency                                                                                   |
| ------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| IA                 | Project directory, list/kanban, task editor tabs                         | Project → task hierarchy ships; kanban becomes status text/grouping rather than drag/drop                            |
| Objects/details    | Project/readme, task description/criteria, labels, attachments, comments | Task core, label names, attachment metadata and comments ship; binary attachments need verified asset transport      |
| Search/filter/sort | Query/status/priority/label filters and list/board ordering              | Bounded text search ships; status/priority/label filtering needs those typed parameters added to `tasks.native.read` |
| Create/edit/state  | Create/edit projects/tasks, complete, comment and label changes          | Project/task create, focused edit, and completion ship; comments/labels need focused form routes                     |
| Archive/delete     | Destructive project/task/comment/label deletes                           | Confirmed permanent project/task deletion ships; comment/label deletion remains desktop-first                        |
| Menus/toolbars     | View switcher, filters, editors, attachment controls                     | Common actions become route buttons/forms; kanban drag/drop is intentionally not mapped to touch                     |
| Media              | Logo and attachments                                                     | Metadata only; verified asset download/upload APIs are missing                                                       |
| Async/error/empty  | Upload/save failures and empty boards                                    | Empty/missing states ship; per-action errors, upload progress, and retry need shared renderer support                |
| Accessibility      | Status/priority colors and drag/drop                                     | Status/priority are textual; every action is a labeled button and does not require drag                              |

## Actions

| Gesture             | Authoritative API       | Risk          | Postcondition / confirmation                                                          |
| ------------------- | ----------------------- | ------------- | ------------------------------------------------------------------------------------- |
| Complete task       | `tasks.tasks.complete`  | `low`         | Explicit row/detail action; refresh task/project state inline                         |
| Create project/task | create methods          | `important`   | Explicit commit button; refresh authoritative destination                             |
| Edit project/task   | update methods          | `important`   | Explicit Save; refresh the authoritative project/task route                           |
| Delete project      | `tasks.projects.delete` | `destructive` | Confirmation states every child task/comment/attachment record is permanently deleted |
| Delete task         | `tasks.tasks.delete`    | `destructive` | Confirmation states task comments and attachment records are permanently deleted      |

## Safe QA

- In personal data, only browse projects, open tasks, scroll content/comments, and navigate back.
- Verify projects with no tasks, completed projects, long text, missing labels, and missing task IDs.
- Verify state refresh/reconnect does not duplicate rows.
- Do **not** tap Complete, Create, or Save in personal data. Mutation tests use isolated storage.

## Deferred / shared needs

- Kanban drag/drop, attachments, project README editing, label management, and comment editing remain desktop-first.
- Form validation messages, dirty-form dismissal, and optimistic-action locking remain shared renderer needs.

## Native implementation checklist

- [x] Project/search/task entry data and bounded edit drafts come from workspace-scoped `tasks.native.read` projections.
- [x] Project, task, search, create, and edit navigation carries stable authoritative IDs.
- [x] Project/task create and edit plus task completion use the existing Tasks JSON store APIs.
- [x] Permanent task and cascading project deletion are destructive, explicitly confirmed, and use safe list refresh destinations; comment/label deletion remains deferred.
- [x] Attachment metadata and semantic icons ship; attachment bytes and project logos remain deferred until verified asset transport exists.
- [x] Empty projects, empty task sections, missing records, and bounded comments/text have native states.
- [x] Status/priority and action meaning are textual and every control has a visible label.
- [ ] Exercise create, edit, completion, cancel, both confirmed deletions, empty, loading, error, VoiceOver, and Dynamic Type in a live iOS simulator/device session.
