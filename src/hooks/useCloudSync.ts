import {
  applySnapshot, collectLocalData, normalizeSnapshot, notifySnapshotChanges,
  readTimestamp, SnapshotError,
} from '../lib/dashboardSnapshot'

// 双端口容错：443 被代理/防火墙掐断时自动切换 8443，并记住可用的那个
const API_BASES = ['https://api.xinymao.cn', 'https://api.xinymao.cn:8443']
// 注意：前端打包后 token 对外可见，仅用于防止随意扫描，不是真正的身份认证
const SYNC_TOKEN = 'mx-57a3c5c3783b54ffd0bd0f09277e3bd6'

export interface SyncResult {
  ok: boolean
  /** 拉取是否更新了本地工作台数据 */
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

function requestError(error: unknown): string {
  if (error instanceof SnapshotError) return error.message
  if (error instanceof DOMException && error.name === 'TimeoutError') return '云同步请求超时，请稍后重试'
  if (error instanceof TypeError) return '无法连接云同步服务，请检查网络或服务端 HTTPS 证书'
  return '云同步失败，无法处理同步数据'
}

// This is local metadata only. The API still receives the existing flat snapshot.
const SYNC_BASE_KEY = 'dashboard-sync-base'
const CONFLICT = '本机与云端数据都可能有变化。请先导出备份，再手动选择同步方向。'

interface SyncBase {
  remoteAt: number
  localAt: number
}

function readBase(): SyncBase | null {
  try {
    const stored = JSON.parse(localStorage.getItem(SYNC_BASE_KEY) ?? 'null') as SyncBase | null
    return stored && validTime(stored.remoteAt) && validTime(stored.localAt) ? stored : null
  } catch {
    return null
  }
}

function rememberBase(remoteAt: number, localAt: number) {
  try {
    localStorage.setItem(SYNC_BASE_KEY, JSON.stringify({ remoteAt, localAt }))
  } catch {
    // Failed observation will make the next automatic push conservative.
  }
}

function validTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

async function readRemote(res: Response) {
  const payload: unknown = await res.json()
  const snapshot = normalizeSnapshot(payload)
  const { _updatedAt } = payload as Record<string, unknown>
  const remoteAt = typeof _updatedAt === 'string' && /^\d+$/.test(_updatedAt)
    ? Number(_updatedAt)
    : _updatedAt ?? 0
  if (!validTime(remoteAt)) throw new SnapshotError('云端数据时间戳无效')
  return { snapshot, remoteAt }
}

function sameSnapshot(a: Record<string, unknown>, b: Record<string, unknown>) {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length
    && keys.every((key) => JSON.stringify(a[key]) === JSON.stringify(b[key]))
}

export async function pushToCloud({ replaceRemote = false } = {}): Promise<SyncResult> {
  try {
    let remoteAt = 0
    let remoteSnapshot: Record<string, unknown> | undefined
    if (!replaceRemote) {
      const preflight = await apiFetch('/data')
      if (!preflight.ok) return { ok: false, error: statusError(preflight.status) }
      const remote = await readRemote(preflight)
      remoteAt = remote.remoteAt
      remoteSnapshot = remote.snapshot
    }

    const data = collectLocalData()
    if (!Object.keys(data).length) return { ok: false, error: '没有可推送的本地数据' }
    const localAt = readTimestamp()
    const base = readBase()
    if (remoteSnapshot) {
      if (sameSnapshot(data, remoteSnapshot)) {
        rememberBase(remoteAt, localAt)
        return { ok: true }
      }
      if (base ? remoteAt !== base.remoteAt : Object.keys(remoteSnapshot).length > 0) {
        return { ok: false, error: CONFLICT }
      }
      if (base?.localAt === localAt && Object.keys(remoteSnapshot).length) {
        return { ok: true }
      }
    }
    const updatedAt = Math.max(localAt, Date.now(), remoteAt + 1, (base?.remoteAt ?? 0) + 1)
    const res = await apiFetch('/data', {
      method: 'POST',
      body: JSON.stringify({ ...data, _updatedAt: updatedAt }),
    })
    if (!res.ok) return { ok: false, error: statusError(res.status) }
    rememberBase(updatedAt, localAt)
    return { ok: true }
  } catch (error) {
    return { ok: false, error: requestError(error) }
  }
}

export async function pullFromCloud({ replaceLocal = false } = {}): Promise<SyncResult> {
  try {
    const startedAt = readTimestamp()
    const res = await apiFetch('/data')
    if (!res.ok) return { ok: false, error: statusError(res.status) }
    const { snapshot, remoteAt } = await readRemote(res)
    const localAt = readTimestamp()
    if (localAt !== startedAt) {
      return { ok: false, error: '拉取期间本地数据已修改，请重新拉取' }
    }
    if (!Object.keys(snapshot).length) {
      if (replaceLocal) return { ok: false, error: '云端没有可恢复的工作台数据' }
      rememberBase(remoteAt, localAt)
      return { ok: true, changed: false }
    }

    if (!replaceLocal) {
      const local = collectLocalData()
      if (sameSnapshot(local, snapshot)) {
        rememberBase(remoteAt, localAt)
        return { ok: true, changed: false }
      }
      const base = readBase()
      if (base && base.localAt !== localAt) {
        return { ok: false, error: base.remoteAt === remoteAt
          ? '此设备上有未同步的修改，已保留。你可以手动推送。'
          : CONFLICT }
      }
      if (!base && Object.keys(local).length && localAt >= remoteAt) {
        return { ok: false, error: CONFLICT }
      }
    }

    const keys = applySnapshot(snapshot, remoteAt)
    rememberBase(remoteAt, readTimestamp())
    notifySnapshotChanges(keys, false)
    return { ok: true, changed: keys.length > 0 }
  } catch (error) {
    return { ok: false, error: requestError(error) }
  }
}
