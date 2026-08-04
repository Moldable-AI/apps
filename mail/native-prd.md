# Mail NativeUI product brief

## Product promise

Mail on iPhone should feel like a real, calm mail client backed by the same Gmail account and cache as desktop: familiar mailbox hierarchy, dense readable rows, a clean message reader, explicit triage controls, and draft-first compose/reply. It must never send or delete unexpectedly.

## Desktop to iPhone parity matrix

| Product area             | Mac experience inspected                                                                                                                               | iPhone NativeUI direction                                                                                                              | Status / exact dependency                                                                                                                                                                                       |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Information architecture | Account/label sidebar, Inbox/Snoozed/Sent/All/Spam/Trash, dense grouped message list, message detail, search, compose/reply, drafts, briefings/triage. | Mailboxes → bounded mailbox/search list → message, with Compose and Reply draft routes.                                                | Familiar mail hierarchy implemented; Snoozed/Spam/briefings remain desktop-only.                                                                                                                                |
| Objects and details      | Sender/avatar, recipients, subject, snippet/body, dates, labels, unread/star/important, attachments, calendar invites.                                 | Dense sender/subject/snippet/date rows; status badges; plain-text detail; attachment metadata.                                         | Core objects implemented. Rich HTML, remote images, invites, and attachment bytes require sanitized verified-media components.                                                                                  |
| Search, filter, sort     | Gmail search, folder/label filters, date grouping, desktop action suggestions.                                                                         | Explicit Search route plus Inbox, Unread, Starred, Sent, local Drafts, All Mail, Trash; server order retained.                         | Implemented with a 30-message cap. Pagination and user labels need cursor/label projections.                                                                                                                    |
| Create                   | Rich compose/reply and draft save/send workflows.                                                                                                      | Compose and Reply create local drafts only; saved drafts can be reopened, edited, or deleted.                                          | Draft create/edit/delete implemented against the same workspace-local draft store as desktop. Sending deliberately absent pending recipient review, attachment flow, idempotency, and send confirmation policy. |
| Edit and state           | Read/unread, star, important, labels, archive, snooze, spam, trash; optimistic desktop triage.                                                         | Explicit Read/Unread, Star/Unstar, Archive, and Trash actions refreshed from authoritative state.                                      | Core triage implemented; clients do not invent label state. Snooze/spam/labels need purpose-built action schemas and projections.                                                                               |
| Archive/delete           | Archive, trash, spam, and draft deletion; Gmail semantics.                                                                                             | Archive is important; Move to Trash and local draft deletion are destructive and confirmed. No permanent Gmail deletion.               | Implemented. Trash wording correctly states that restoration is possible; draft deletion names the local-only effect.                                                                                           |
| Menus/toolbars           | Keyboard shortcuts, contextual row actions, reader toolbar, compose controls.                                                                          | Direct row open, Inbox/Unread swipe Archive/Trash, and visible message toolbar fallback for Reply/Archive/Read/Star/Trash.             | Package implemented against RichListItem action/swipe contract. Swipes stay off folders where static row actions would be inapplicable. Compact icon toolbar remains a renderer enhancement.                    |
| Media                    | HTML mail, inline/remote images, attachments, calendar invite cards.                                                                                   | Safe selectable plain text and attachment names/types/sizes only.                                                                      | Exact dependencies: sanitized HTML catalog component, remote-image privacy policy, verified attachment download/preview, calendar-invite component.                                                             |
| Async, error, empty      | OAuth/disconnected, cache warmup, search/triage streaming, mutation errors, empty folders.                                                             | Account status, stable skeletons, bounded disconnected/empty notices, authoritative post-action refresh, missing-message errors.       | Implemented/tested without authenticating or mutating Gmail. Retry affordance can be added when NativeUI exposes semantic retry.                                                                                |
| Accessibility            | Keyboard navigation/shortcuts, semantic buttons, high-density rows.                                                                                    | Dynamic Type, minimum row targets, unread communicated by text/traits not color alone, labeled swipe actions and visible alternatives. | Core semantics specified. Host must expose swipe actions as VoiceOver custom actions and retain toolbar alternatives.                                                                                           |

## Routes and visual model

- **Mailboxes** — account status plus Inbox, Unread, Starred, Sent, Drafts, All Mail, and Trash. Search and Compose are top-level actions.
- **Inbox / Unread** — 30-message bounded page, dense sender/subject/snippet/date rows, unread emphasis, and semantic Archive/Trash swipes that refresh the same list.
- **Other mailbox / Search results** — the same dense reader navigation without inapplicable static swipes; message-specific actions remain available in detail.
- **Drafts** — workspace-local drafts shared with desktop, with reopen/edit and confirmed delete.
- **Search** / **Results** — explicit local draft followed by submitted Gmail query and the same dense message rows.
- **Message** — subject, sender/recipient/date, compact status badges, a toolbar for Reply, Archive, Read/Unread, Star/Unstar, and Move to Trash, then selectable plain text and attachment metadata.
- **Compose / Edit draft** — persistent recipient, subject, and body labels; create or update the workspace-local draft. It does not send.
- **Reply** — prefilled recipient/thread subject/body, Save reply draft. It does not send.

## Mutations and confirmation

- Archive, read/unread, star/unstar, and draft creation are `important` and require the host’s important-action review.
- Move to Trash is `destructive` and must present an explicit message-targeted confirmation. Local draft deletion is also `destructive` and states that it permanently removes only the local draft. Permanent Gmail deletion is not exposed.
- Sending email is unsupported in this package. Saving a compose/reply draft returns `sent:false` and must never call `/api/send`.
- Message actions refresh from the authoritative Gmail/cache projection; clients do not optimistically invent label state.

## Shared NativeUI contract needed

`RichListItem.swipeActions` now supplies declarative semantic actions with label/icon/role and package action IDs. The host must source risk from the action declaration, confirm destructive dispatch, expose VoiceOver custom actions and keyboard alternatives, and avoid hidden client-local mutations. Mail uses Archive and Trash swipes only in Inbox/Unread, where both are valid, with visible message toolbar actions as the fallback. Read/Unread and Star can join the row gesture set once leading/trailing placement and per-row action visibility are modeled.

Also needed: a compact toolbar component with icon buttons and overflow, and message-row accessory slots so unread/star/attachment states do not have to be concatenated into text.

## App-scoped chat compatibility

The iOS host opens chat with `ConversationScope(nativeApp:)`, preserving Mail's app ID and workspace while the NativeUI route stays mounted. Mail actions continue through declared semantic app APIs, so chat and Voice can observe the same authoritative conversation stream rather than a client-local mail action channel. Route-specific message or draft context is not yet injected into the app-chat prompt; adding that requires a shared, bounded semantic route-context projection rather than Mail-specific hidden state.

## Safe QA

- Projection tests use disposable cache/draft directories and never authenticate or call Gmail.
- Action routing tests may validate parameters and missing-message behavior; they must not dispatch a successful Gmail mutation against a real workspace.
- Cover disconnected account, empty mailbox, no subject, long sender/subject/snippet, unread/star combinations, HTML-only mail sanitization, attachments, reply recipient extraction, local draft reopen/edit projection, and stale/missing messages.

## Unsupported for this release

OAuth/account management, sending, forwarding, rich HTML/remote images, attachment download/preview, permanent Gmail deletion, spam/snooze/unsubscribe actions, bulk triage, and pagination beyond the bounded first page.

## Native implementation checklist

- [x] The entry route loads bounded mailbox, message, and local-draft projections without provider payloads.
- [x] Mailbox, message detail, draft, and reply-draft navigation is declared.
- [x] Draft create/edit, read/unread, star, and archive actions are implemented.
- [x] Trash and draft deletion are destructive and package-confirmed before dispatch.
- [x] Native mail icons and sanitized text projections omit unsafe remote HTML/media.
- [x] Disconnected, empty, missing-message, loading-frame, truncation, and terminal error expectations are specified.
- [ ] Accessibility needs live VoiceOver, Dynamic Type, long-message, and focus-order verification.
- [ ] Live simulator QA of navigation and disposable draft/triage/delete flows has not been exercised in this audit.
- [ ] Sending, forwarding, attachments, rich HTML, OAuth, permanent deletion, bulk triage, and pagination remain deferred on provider and host contracts.
