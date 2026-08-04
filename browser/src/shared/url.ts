const HOSTNAME_LIKE =
  /^(?:localhost|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,})(?::\d+)?(?:[/?#].*)?$/i

export function requireHttpUrl(input: string): string {
  const value = input.trim()
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new Error('URL must be an absolute http or https URL.')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http and https URLs are supported.')
  }
  if (!parsed.hostname) throw new Error('URL must include a hostname.')
  parsed.hash = ''
  return parsed.toString()
}

export function normalizeNavigationInput(input: string): string {
  const value = input.trim()
  if (!value) throw new Error('Enter a URL or search.')

  try {
    return requireHttpUrl(value)
  } catch {
    if (/^[a-z][a-z\d+.-]*:/i.test(value)) {
      throw new Error('Only http and https URLs are supported.')
    }
    if (HOSTNAME_LIKE.test(value)) {
      return requireHttpUrl(`https://${value}`)
    }
    return `https://www.google.com/search?q=${encodeURIComponent(value)}`
  }
}

export function titleFromUrl(url: string): string {
  const parsed = new URL(url)
  return parsed.hostname.replace(/^www\./, '') || url
}
