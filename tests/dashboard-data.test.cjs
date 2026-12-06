const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')
const ts = require('typescript')

function loadSource(file, globals = {}) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  vm.runInNewContext(outputText, { exports, URL, ...globals }, { filename: file })
  return exports
}

const data = loadSource('src/lib/dashboardSnapshot.ts')
const customSection = { id: 'test', title: 'Tools', iconName: 'Folder', storageKey: 'custom-links-test', createdAt: '2026-12-06' }
const settings = { userName: 'M', theme: 'system', enabledModules: { search: true } }

function makeStorage(entries = {}, failKey) {
  const state = new Map(Object.entries(entries))
  return {
    getItem: (key) => state.get(key) ?? null,
    setItem(key, value) {
      if (key === failKey) throw new Error('quota')
      state.set(key, value)
    },
    removeItem: (key) => state.delete(key),
  }
}

test('versioned export round trips every stored field and custom category', () => {
  const values = {
    'custom-sections': [customSection],
    'custom-links-test': [{ id: 'favorite', name: 'Favorite', url: 'https://example.test' }],
    'countdowns': [],
    'quick-note': 'a note',
    'search-history': ['a query'],
    'reading-list': [{ id: 'paper', title: 'Paper', url: 'https://example.test', createdAt: '2026-12-06', type: 'paper', read: true }],
  }
  const storage = makeStorage(Object.fromEntries(Object.entries(values).map(([key, val]) => [key, JSON.stringify(val)])))
  const backup = data.createBackup(settings, storage)
  assert.equal(backup.version, 1)
  const result = JSON.parse(JSON.stringify(data.parseBackup(JSON.stringify(backup))))
  assert.deepEqual(result, { ...values, 'dashboard-settings': settings })
})

test('legacy backup imports settings and ignores unrelated storage keys', () => {
  const result = JSON.parse(JSON.stringify(data.parseBackup(JSON.stringify({
    settings,
    'quick-note': 'old note',
    'api-base-preferred': 'untrusted',
  }))))
  assert.deepEqual(result, { 'dashboard-settings': settings, 'quick-note': 'old note' })
  assert.throws(() => data.parseBackup('{"format":"maoxy-dashboard","version":2}'), /版本/)
})

test('validation fails before any update, including for unsafe link protocols', () => {
  const storage = makeStorage({ 'quick-note': '"original"' })
  assert.throws(() => data.applySnapshot({
    'quick-note': 'new',
    'custom-links-test': [{ id: 'x', name: 'x', url: 'file:///not-a-bookmark' }],
  }, 12, storage), /格式/)
  assert.equal(storage.getItem('quick-note'), '"original"')
  assert.equal(storage.getItem(data.LOCAL_UPDATED_AT_KEY), null)
})

test('quota failure rolls back changes and preserves unrelated data', () => {
  const storage = makeStorage({ 'quick-note': '"original"', 'local-updated-at': '5', 'unrelated': 'keep' }, 'search-history')
  assert.throws(() => data.applySnapshot({
    'quick-note': 'x',
    'search-history': ['a very long search query'],
  }, 12, storage), /原有数据/)
  assert.equal(storage.getItem('quick-note'), '"original"')
  assert.equal(storage.getItem('local-updated-at'), '5')
  assert.equal(storage.getItem('unrelated'), 'keep')
})

function makeCloud(entries, getRemote) {
  const storage = makeStorage(entries)
  let posted = null
  const changes = []
  const actualData = loadSource('src/lib/dashboardSnapshot.ts', {
    localStorage: storage,
    window: { dispatchEvent: (event) => changes.push(event) },
    CustomEvent,
  })
  const sync = loadSource('src/hooks/useCloudSync.ts', {
    require: () => actualData, localStorage: storage, AbortSignal, Headers, DOMException,
    fetch: async (_url, options) => {
      if (options?.method === 'POST') {
        posted = JSON.parse(options.body)
        return new Response('{}')
      }
      return Response.json(await getRemote(storage))
    },
  })
  return { storage, sync, changes, posted: () => posted }
}

test('remote change blocks automatic push, but confirmed push supports a large snapshot', async () => {
  const note = '字'.repeat(30000)
  const cloud = makeCloud({
    'quick-note': JSON.stringify(note),
    'local-updated-at': '20',
    'dashboard-sync-base': '{"remoteAt":10,"localAt":10}',
  }, () => ({ 'quick-note': 'other device', _updatedAt: 21 }))
  assert.equal((await cloud.sync.pushToCloud()).ok, false)
  assert.equal(cloud.posted(), null)
  assert.equal((await cloud.sync.pushToCloud({ replaceRemote: true })).ok, true)
  assert.equal(cloud.posted()['quick-note'], note)
  assert(Buffer.byteLength(JSON.stringify(cloud.posted())) > 65536)
})

test('successful pull updates in-page storage without another upload', async () => {
  const cloud = makeCloud({
    'local-updated-at': '10',
    'quick-note': '"old"',
    'dashboard-sync-base': '{"remoteAt":10,"localAt":10}',
  }, () => ({ 'quick-note': 'new', _updatedAt: 20 }))
  const result = await cloud.sync.pullFromCloud()
  assert.equal(result.ok && result.changed, true)
  assert.equal(cloud.storage.getItem('quick-note'), '"new"')
  assert.equal(cloud.changes.length, 1)
  assert.equal(cloud.changes[0].type, data.STORAGE_EVENT)
  assert.equal(cloud.posted(), null)
})

test('a local edit during even a confirmed pull remains intact', async () => {
  const cloud = makeCloud({ 'local-updated-at': '10', 'quick-note': '"old"' }, (storage) => {
    storage.setItem('local-updated-at', '30')
    storage.setItem('quick-note', '"local edit"')
    return { 'quick-note': 'remote', _updatedAt: 20 }
  })
  assert.equal((await cloud.sync.pullFromCloud({ replaceLocal: true })).ok, false)
  assert.equal(cloud.storage.getItem('quick-note'), '"local edit"')
  assert.equal(cloud.posted(), null)
})
