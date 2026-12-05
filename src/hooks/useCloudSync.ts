import { LOCAL_UPDATED_AT_KEY } from './useLocalStorage'

// 双端口容错：443 被代理/防火墙掐断时自动切换 8443，并记住可用的那个
const API_BASES = ['https://api.xinymao.cn', 'https://api.xinymao.cn:8443']
// 注意：前端打包后 token 对外可见，仅用于防止随意扫描，不是真正的身份认证
const SYNC_TOKEN = 'mx-57a3c5c3783b54ffd0bd0f09277e3bd6'

const SYNC_KEYS = [
  'dashboard-settings',
  'todos',
  'quick-note',
  'reading-list',
  'ai-tools',
  'dev-links',
  'research-links',
  'blog-links',
  'custom-sections',
  'github-username',
  'weather-city',
  'music-config',
  'countdowns',
  'arxiv-config',
  'search-history',
  'translator-langs',
]

export interface SyncResult {
  ok: boolean
  /** 拉取时云端数据是否与本地不同（需要刷新页面） */
  changed?: boolean
  /** 失败时的可读原因 */
  error?: string
}

function statusError(status: number): string {
  if (status === 401) return '认证失败：token 不匹配，请检查服务器配置'
  if (status >= 500) return `服务器错误（${status}），请稍后重试`
  return `请求失败（${status}）`
}

export async function apiFetch(path: string, options?: RequestInit) {
  const headers = new Headers(options?.headers)
  headers.set('x-sync-token', SYNC_TOKEN)
  if (options?.body) headers.set('Content-Type', 'application/json')

  // 上次成功的端口优先
  const preferred = localStorage.getItem('api-base-preferred')
  const bases = preferred && API_BASES.includes(preferred)
    ? [preferred, ...API_BASES.filter((b) => b !== preferred)]
    : API_BASES

  let lastError: unknown
  for (const base of bases) {
    options?.signal?.throwIfAborted()
    try {
      const timeout = AbortSignal.timeout(8000)
      const signal = options?.signal ? AbortSignal.any([options.signal, timeout]) : timeout
      const res = await fetch(`${base}${path}`, { ...options, headers, signal })
      if (res.ok) {
        try { localStorage.setItem('api-base-preferred', base) } catch { /* optional cache */ }
      }
      return res
    } catch (e) {
      lastError = e
      // POST 超时可能已到达服务器，避免立即重复写入。
      if (options?.method === 'POST' && e instanceof DOMException && e.name === 'TimeoutError') throw e
    }
  }
  throw lastError
}

/** 收集自定义分类的动态 storageKey */
function getCustomKeys(): string[] {
  const keys: string[] = []
  try {
    const raw = localStorage.getItem('custom-sections')
    if (raw) {
      const sections = JSON.parse(raw) as { storageKey?: string }[]
      sections.forEach((s) => {
        if (s.storageKey) keys.push(s.storageKey)
      })
    }
  } catch {
    // custom-sections 损坏时跳过，不影响其余数据同步
  }
  return keys
}

export function collectLocalData(): Record<string, unknown> {
  const data: Record<string, unknown> = {}
  ;[...SYNC_KEYS, ...getCustomKeys()].forEach((k) => {
    try {
      const v = localStorage.getItem(k)
      if (v) data[k] = JSON.parse(v)
    } catch {
      // 单个 key 损坏时跳过，不拖垮整次推送
    }
  })
  return data
}

function requestError(error: unknown): string {
  if (error instanceof DOMException && error.name === 'TimeoutError') return '云同步请求超时，请稍后重试'
  if (error instanceof TypeError) return '无法连接云同步服务，请检查网络或服务端 HTTPS 证书'
  return '云同步失败，无法处理同步数据'
}

export async function pushToCloud(): Promise<SyncResult> {
  try {
    const data = collectLocalData()
    if (!Object.keys(data).length) return { ok: false, error: '没有可推送的本地数据' }
    data._updatedAt = Number(localStorage.getItem(LOCAL_UPDATED_AT_KEY)) || Date.now()
    const res = await apiFetch('/data', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    if (!res.ok) return { ok: false, error: statusError(res.status) }
    return { ok: true }
  } catch (error) {
    return { ok: false, error: requestError(error) }
  }
}

export async function pullFromCloud(): Promise<SyncResult> {
  try {
    const res = await apiFetch('/data')
    if (!res.ok) return { ok: false, error: statusError(res.status) }
    const data = (await res.json()) as Record<string, unknown>
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { ok: false, error: '云端数据格式不正确' }
    }
    const keys = Object.keys(data).filter((k) =>
      SYNC_KEYS.includes(k) || /^custom-links-[\w-]+$/.test(k)
    )
    if (keys.length === 0) return { ok: true, changed: false }

    // 本地比云端新（比如上次推送失败）：反向推送，避免覆盖本地修改
    const remoteAt = Number(data._updatedAt ?? 0)
    const localAt = Number(localStorage.getItem(LOCAL_UPDATED_AT_KEY) ?? 0)
    if (localAt > remoteAt) {
      const pushed = await pushToCloud()
      return { ok: pushed.ok, changed: false, error: pushed.error }
    }

    let changed = false
    keys.forEach((k) => {
      const next = JSON.stringify(data[k])
      if (localStorage.getItem(k) !== next) {
        localStorage.setItem(k, next)
        changed = true
      }
    })

    // 清理已在别的设备上删除的自定义分类残留数据
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i)
      if (k && k.startsWith('custom-links-') && !(k in data)) {
        localStorage.removeItem(k)
        changed = true
      }
    }

    if (changed) {
      localStorage.setItem(LOCAL_UPDATED_AT_KEY, String(remoteAt || 0))
    }
    return { ok: true, changed }
  } catch (error) {
    return { ok: false, error: requestError(error) }
  }
}
