# Scribo NativeUI product brief

## Product promise

Scribo on iPhone captures language-journal text and immediately attempts a server-owned translation. Provider credentials never enter the package or client context. A provider failure never loses source writing: the saved entry carries bounded retry state.

## Routes and visual model

| Route       | Native treatment                                                                                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `documents` | Direct divided journal rows with disclosure                                                                                         |
| `document`  | Source/translation disclosures, Edit/Delete ActionToolbar, bounded translation failure Notice and Retry action                      |
| `new`       | Source text plus a bounded language-pair ChoicePicker containing only distinct source/target pairs; Translate & save is the default |
| `edit`      | Save & retranslate prominent; Save only secondary                                                                                   |

## Desktop → iPhone parity matrix

| Capability                            | iPhone decision                                                                                                             |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Browse and compare source/translation | Ships                                                                                                                       |
| Create translation loop               | `scribo.native.createTranslated` saves first, calls the provider server-side, and persists success or retryable failure     |
| Edit/retranslate                      | `scribo.native.updateTranslated` ships; Save only preserves the current translation                                         |
| Retry                                 | `scribo.native.retryTranslation` ships from the failure receipt                                                             |
| Language validation                   | The form exposes only distinct bounded pairs and carries a required validation check with “Choose two different languages.” |
| Delete                                | Destructive overflow action names the entry                                                                                 |
| Dictionary and ElevenLabs playback    | Desktop-only                                                                                                                |

## Failure behavior

Create/edit source is saved before translation. Provider errors are truncated to 240 characters in persisted native state, projected as a warning Notice, and retried only through the narrow server action. Provider credentials and cache payloads never appear in NativeUI context.

## Safe QA

Use disposable entries. Test provider success and credential/provider failure, retry, Save only, every bounded language pair, long/Unicode/RTL Markdown, missing entries, and named deletion.

## Native implementation checklist

- [x] Direct divided library rows and detail ActionToolbar ship.
- [x] Translate-and-save is the default create behavior.
- [x] Save & retranslate, Save only, persisted failure Notice, and Retry ship.
- [x] Same-language selection is impossible and guarded by a validation check/message.
- [x] Provider calls and credentials remain server-side.
- [ ] Live VoiceOver, Dynamic Type, provider latency, and reconnect QA remains.
