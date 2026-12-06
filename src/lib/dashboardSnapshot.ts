export const LOCAL_UPDATED_AT_KEY = 'local-updated-at'
export const STORAGE_EVENT = 'dashboard-storage-change'
export const DATA_CHANGED_EVENT = 'dashboard-data-changed'

export type Snapshot = Record<string, unknown>
type Check = (value: unknown) => boolean

export class SnapshotError extends Error {}

function isRecord(value: unknown): value is Snapshot {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

const string: Check = (value) => typeof value === 'string'
const boolean: Check = (value) => typeof value === 'boolean'
const oneOf = (...values: string[]): Check => (value) => typeof value === 'string' && values.includes(value)
const list = (check: Check): Check => (value) => Array.isArray(value) && value.every(check)
const fields = (required: Record<string, Check>, optional: Record<string, Check> = {}): Check =>
  (value) => isRecord(value)
    && Object.entries(required).every(([key, check]) => check(value[key]))
    && Object.entries(optional).every(([key, check]) => !(key in value) || check(value[key]))

const webUrl: Check = (value) => {
  if (typeof value !== 'string') return false
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

const linkList = list(fields({ id: string, name: string, url: webUrl }, { emoji: string, color: string }))
const moduleSwitches: Check = (value) => isRecord(value) && Object.values(value).every(boolean)
const customKey = /^custom-links-[\w-]+$/
const checks: Record<string, Check> = {
  'dashboard-settings': fields(
    { userName: string, theme: oneOf('system', 'light', 'dark'), enabledModules: moduleSwitches },
    { githubUsername: string, weatherCity: string, wallpaper: oneOf('plain', 'aurora') },
  ),
  'todos': list(fields({ id: string, text: string, completed: boolean, createdAt: string })),
  'quick-note': string,
  'reading-list': list(fields(
    { id: string, title: string, url: webUrl, type: oneOf('paper', 'blog', 'video'), createdAt: string },
    { read: boolean },
  )),
  'ai-tools': linkList,
  'dev-links': linkList,
  'research-links': linkList,
  'blog-links': linkList,
  'custom-sections': list((value) => isRecord(value)
    && typeof value.id === 'string'
    && /^[\w-]+$/.test(value.id)
    && value.storageKey === `custom-links-${value.id}`
    && typeof value.title === 'string'
    && typeof value.iconName === 'string'
    && typeof value.createdAt === 'string'),
  'github-username': string,
  'weather-city': string,
  'music-config': fields(
    { platform: oneOf('apple', 'spotify') },
    { appleUrl: string, spotifyUrl: string },
  ),
  'countdowns': list(fields({
    id: string,
    title: string,
    date: (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value),
    createdAt: string,
  })),
  'arxiv-config': fields({ query: string }),
  'search-history': list(string),
  'translator-langs': fields({ from: string, to: string }),
}

function checkFor(key: string): Check | undefined {
  if (Object.prototype.hasOwnProperty.call(checks, key)) return checks[key]
  return customKey.test(key) ? linkList : undefined
}

export function readStoredValue<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    const value: unknown = JSON.parse(raw)
    const check = checkFor(key)
    return check && !check(value) ? fallback : value as T
  } catch {
    return fallback
  }
}

export function normalizeSnapshot(value: unknown): Snapshot {
  if (!isRecord(value)) throw new SnapshotError('数据格式不正确，应为 JSON 对象。')
  const snapshot: Snapshot = {}
  for (const [key, field] of Object.entries(value)) {
    const check = checkFor(key)
    if (!check) continue
    if (!check(field)) throw new SnapshotError(`数据项「${key}」格式不正确。`)
    snapshot[key] = field
  }
  return snapshot
}

export function collectLocalData(storage: Storage = localStorage): Snapshot {
  const snapshot: Snapshot = {}
  const keys = Object.keys(checks)
  for (const key of keys) {
    const raw = storage.getItem(key)
    if (raw === null) continue
    try {
      snapshot[key] = JSON.parse(raw)
    } catch {
      throw new SnapshotError(`本地数据项「${key}」无法读取。`)
    }
  }
  const sections = snapshot['custom-sections']
  if (Array.isArray(sections)) {
    for (const section of sections) {
      const key = section?.storageKey
      if (typeof key !== 'string' || !customKey.test(key)) continue
      const raw = storage.getItem(key)
      if (raw === null) continue
      try {
        snapshot[key] = JSON.parse(raw)
      } catch {
        throw new SnapshotError(`本地数据项「${key}」无法读取。`)
      }
    }
  }
  return normalizeSnapshot(snapshot)
}

const BACKUP_FORMAT = 'maoxy-dashboard'
const BACKUP_VERSION = 1

export function createBackup(settings: unknown, storage: Storage = localStorage) {
  const data = collectLocalData(storage)
  data['dashboard-settings'] ??= settings
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: normalizeSnapshot(data),
  }
}

export function parseBackup(text: string): Snapshot {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new SnapshotError('文件不是有效的 JSON。')
  }
  if (!isRecord(parsed)) throw new SnapshotError('这不是工作台备份文件。')
  if ('format' in parsed || 'version' in parsed) {
    if (parsed.format !== BACKUP_FORMAT || parsed.version !== BACKUP_VERSION) {
      throw new SnapshotError('此备份格式或版本不受支持。')
    }
    parsed = parsed.data
  } else if ('settings' in parsed && !('dashboard-settings' in parsed)) {
    parsed = { ...parsed, 'dashboard-settings': parsed.settings }
  }
  const snapshot = normalizeSnapshot(parsed)
  if (!Object.keys(snapshot).length) throw new SnapshotError('备份里没有可恢复的工作台数据。')
  return snapshot
}

export function readTimestamp(storage: Storage = localStorage): number {
  const value = Number(storage.getItem(LOCAL_UPDATED_AT_KEY))
  return Number.isSafeInteger(value) && value >= 0 ? value : 0
}

export function applySnapshot(snapshot: Snapshot, timestamp: number, storage: Storage = localStorage): string[] {
  const entries = Object.entries(normalizeSnapshot(snapshot))
    .map(([key, value]) => ({ key, value: JSON.stringify(value), previous: storage.getItem(key) }))
    .filter(({ value, previous }) => value !== previous)
  const changedKeys = entries.map(({ key }) => key)
  if (!changedKeys.length) return changedKeys
  const previousTimestamp = storage.getItem(LOCAL_UPDATED_AT_KEY)
  if (String(timestamp) !== previousTimestamp) {
    entries.push({ key: LOCAL_UPDATED_AT_KEY, value: String(timestamp), previous: previousTimestamp })
  }

  const applied: typeof entries = []
  try {
    // Release bytes from smaller replacements first to reduce false quota failures.
    entries.sort((a, b) => (a.value.length - (a.previous?.length ?? 0)) - (b.value.length - (b.previous?.length ?? 0)))
    for (const entry of entries) {
      storage.setItem(entry.key, entry.value)
      applied.push(entry)
    }
  } catch {
    for (const { key, previous } of applied.reverse()) {
      if (previous === null) storage.removeItem(key)
      else storage.setItem(key, previous)
    }
    throw new SnapshotError('无法写入浏览器存储，原有数据已保留。请检查剩余空间后重试。')
  }
  return changedKeys
}

export function notifySnapshotChanges(keys: string[], sync: boolean) {
  for (const key of keys) window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: { key } }))
  if (sync && keys.length) window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT))
}
