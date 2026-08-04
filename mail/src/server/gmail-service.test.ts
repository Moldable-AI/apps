import { assertGmailLabels, assertGmailThreadLabels } from './gmail-service'
import { describe, expect, it } from 'vitest'

describe('Gmail label mutation responses', () => {
  it('accepts successful broker projections that omit optional label details', () => {
    expect(() =>
      assertGmailLabels({ id: 'message-1' }, { exclude: ['INBOX'] }),
    ).not.toThrow()
    expect(() =>
      assertGmailThreadLabels({}, { include: ['TRASH'] }),
    ).not.toThrow()
  })

  it('still rejects contradictory labels when Gmail returns them', () => {
    expect(() =>
      assertGmailLabels(
        { id: 'message-1', labelIds: ['INBOX'] },
        { exclude: ['INBOX'] },
      ),
    ).toThrow('Gmail did not remove the INBOX label.')
    expect(() =>
      assertGmailThreadLabels(
        { messages: [{ id: 'message-1', labelIds: [] }] },
        { include: ['TRASH'] },
      ),
    ).toThrow('Gmail did not add the TRASH label.')
  })
})
