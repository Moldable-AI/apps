# Code NativeUI PRD

## Product intent

Code on iPhone is a read-only project browser and bounded source viewer. It must not pretend a phone text field is a safe IDE or leak desktop filesystem paths.

## Audited authority

- Desktop: project picker, file tree, Monaco editing/tabs, preview, terminal/layout state, preferences, and filesystem operations.
- API: project configuration identifies current/recent trusted roots; all native navigation uses opaque `code-project-*` ids and validated relative paths.
- Storage: workspace `config.json`, `preferences.json`, and `ui-intent.json`; source files remain authoritative inside user-selected project roots.

## Native routes and visual model

- `projects`: recent projects by opaque id and last-opened date.
- `project`: bounded, gitignore-aware file inventory using relative paths only.
- `file`: up to 20,000 characters in a native code block, with binary and truncation states.
- Navigation never transmits an absolute root to iOS.

## Actions

- No mutation is implemented. File save, rename, create, delete, terminal commands, and project switching can have broad filesystem effects and need an editor/diff/confirmation experience.
- Copying displayed source is local renderer behavior, not an app mutation.

## Safe simulator QA

- Use temporary fixtures for empty/recent projects, nested files, ignored files, binary files, long text, missing files, and symlink escape attempts.
- Assert every route and action context is free of absolute paths.
- Verify file rows are tappable, code is bounded, and truncation/binary states are honest.
- Do not run terminal commands or write fixture files through NativeUI.

## Honest limitations and shared needs

- Shared need: a first-class multiline code editor with dirty state, diff review, save conflict detection, and explicit commit semantics.
- Shared need: cursor pagination/search for projects with more than 40 visible files.
- Shared need: destructive confirmation before delete/rename-overwrite operations.

## Desktop → iPhone parity matrix

| Capability               | Desktop React                                 | iPhone NativeUI                                     | Status / dependency                                           |
| ------------------------ | --------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| Information architecture | Project picker → IDE tree/tabs/panels/preview | Recent projects → tree/search → bounded file viewer | Read-only core parity                                         |
| Primary objects          | Projects, folders, files and tabs             | Projects, folders and files                         | Tabs are desktop editor state, not authoritative objects      |
| Detail views             | Monaco editor plus browser/terminal panels    | Syntax-aware bounded code block                     | Editing and process panels remain desktop-only                |
| Search/filter/sort       | Command palette and file search               | Bounded glob/content search                         | Covered; cursor pagination remains missing                    |
| Create                   | Open/create files and folders                 | None                                                | Safe workspace mutation APIs are absent                       |
| Edit                     | Edit/save/rename                              | Read-only                                           | Requires versioned writes, conflict detection and diff review |
| State/archive/delete     | Delete/rename/overwrite confirmations         | None                                                | Requires scoped mutation APIs and confirmation                |
| Menus/toolbars           | Tabs, command palette, panels, context menus  | Project/file/search navigation                      | Editor-specific menus omitted                                 |
| Media                    | Text, image and browser preview               | Text source only                                    | Verified binary preview aliases required                      |
| Async/error/empty        | Loading, missing/binary/dirty/conflict        | Empty, binary, missing and truncation states        | Covered for reads                                             |
| Accessibility            | Keyboard-first IDE and Monaco semantics       | Native hierarchy, labels and Dynamic Type           | Long code relies on horizontal scrolling/code semantics       |

## Native implementation checklist

- [x] The entry route loads bounded projects and read-only file projections.
- [x] Project, file, and search-result navigation is declared with missing/binary states.
- [x] Safe read-only browsing and bounded search are implemented; no write is misrepresented as available.
- [x] Destructive confirmation is not applicable because no destructive file action is exposed.
- [x] Native file icons and text-only preview policy avoid unverified binary assets.
- [x] Empty, binary, missing, truncation, loading-frame, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, code-reading, and horizontal-scroll verification.
- [ ] Live simulator QA of project/file/search navigation and reconnect has not been exercised in this audit.
- [ ] File create/edit/rename/delete requires scoped versioned writes, conflict detection, diff review, and confirmation.
