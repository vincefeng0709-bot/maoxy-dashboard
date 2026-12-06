export function normalizeWebUrl(value: string): string | null {
  const input = value.trim()
  if (!input || /[\s\\]/u.test(input)) return null

  const explicitHttp = /^https?:\/\//i.test(input)
  const bareHostWithPort = /^(?:localhost|[^/:?#]+\.[^/:?#]+):\d+(?:[/?#]|$)/i.test(input)
  if (!explicitHttp && /^[a-z][a-z\d+.-]*:/i.test(input) && !bareHostWithPort) return null

  try {
    const url = new URL(explicitHttp ? input : `https://${input}`)
    if (url.username || url.password) return null
    if (!explicitHttp && !url.hostname.includes('.') && url.hostname !== 'localhost' && !url.hostname.startsWith('[')) {
      return null
    }
    return url.href
  } catch {
    return null
  }
}
