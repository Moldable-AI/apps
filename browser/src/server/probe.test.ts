import { hasRestrictiveFrameHeaders } from './probe'
import { describe, expect, it } from 'vitest'

function headers(values: Record<string, string>) {
  return new Headers(values)
}

describe('embeddability header parsing', () => {
  it.each(['DENY', 'deny', 'SaMeOrIgIn', 'DENY, SAMEORIGIN'])(
    'rejects X-Frame-Options %s',
    (value) => {
      expect(
        hasRestrictiveFrameHeaders(headers({ 'X-Frame-Options': value })),
      ).toBe(true)
    },
  )

  it('does not treat legacy ALLOW-FROM as DENY or SAMEORIGIN', () => {
    expect(
      hasRestrictiveFrameHeaders(
        headers({ 'x-frame-options': 'ALLOW-FROM https://example.com' }),
      ),
    ).toBe(false)
  })

  it.each([
    "default-src 'self'; frame-ancestors 'none'",
    "frame-ancestors 'self'",
    'frame-ancestors https://trusted.example',
  ])('rejects restrictive frame-ancestors: %s', (policy) => {
    expect(
      hasRestrictiveFrameHeaders(
        headers({ 'content-security-policy': policy }),
      ),
    ).toBe(true)
  })

  it.each(['frame-ancestors *', 'frame-ancestors https:'])(
    'accepts plainly permissive frame-ancestors: %s',
    (policy) => {
      expect(
        hasRestrictiveFrameHeaders(
          headers({ 'content-security-policy': policy }),
        ),
      ).toBe(false)
    },
  )

  it('checks report-only frame-ancestors too', () => {
    expect(
      hasRestrictiveFrameHeaders(
        headers({
          'content-security-policy': 'frame-ancestors *',
          'content-security-policy-report-only': "frame-ancestors 'self'",
        }),
      ),
    ).toBe(true)
  })

  it('allows pages with no framing policy', () => {
    expect(hasRestrictiveFrameHeaders(headers({}))).toBe(false)
  })
})
