import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { BookOpen, Check, Circle, Plus, Pencil, Trash2, ExternalLink, FileText, Rss, Play } from 'lucide-react'
import GlassCard from '../ui/GlassCard'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { normalizeWebUrl } from '../../lib/collectionUrls'
import { generateId } from '../../utils'
import type { ReadingItem } from '../../types'

const typeConfig = {
  paper: { label: '论文', icon: FileText, color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' },
  blog: { label: '博客', icon: Rss, color: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400' },
  video: { label: '视频', icon: Play, color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400' },
}
const readingTypes = ['paper', 'blog', 'video'] as const
const statuses = [{ id: 'all', label: '全部' }, { id: 'unread', label: '待读' }, { id: 'read', label: '已读' }] as const
type ReadingType = ReadingItem['type']
type ReadingStatus = typeof statuses[number]['id']
type CollectionItem = ReadingItem & { read?: boolean }

const initialForm = { title: '', url: '', type: 'paper' as ReadingType }
const inputClass = 'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:ring-2 focus:ring-claude-400/40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100'
const actionClass = 'grid size-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'

export default function ReadingList() {
  const [items, setItems] = useLocalStorage<CollectionItem[]>('reading-list', [])
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CollectionItem | null>(null)
  const [deleting, setDeleting] = useState<CollectionItem | null>(null)
  const [typeFilter, setTypeFilter] = useState<ReadingType | 'all'>('all')
  const [status, setStatus] = useState<ReadingStatus>('all')
  const [form, setForm] = useState(initialForm)
  const [error, setError] = useState('')
  const errorId = useId()

  const unreadCount = items.filter((item) => !item.read).length
  const visibleItems = items.filter((item) =>
    (typeFilter === 'all' || item.type === typeFilter) &&
    (status === 'all' || Boolean(item.read) === (status === 'read'))
  )

  const openEditor = (item: CollectionItem | null) => {
    setEditing(item)
    setForm(item ? { title: item.title, url: item.url, type: item.type } : initialForm)
    setError('')
    setModalOpen(true)
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const title = form.title.trim()
    if (!title) return
    const url = normalizeWebUrl(form.url)
    if (!url) {
      setError('请输入有效的网址，例如 https://example.com。')
      return
    }
    const originalUrl = editing && normalizeWebUrl(editing.url)
    if (originalUrl !== url && items.some((item) => normalizeWebUrl(item.url) === url)) {
      setError('该网址已在阅读清单中。')
      return
    }
    const updated = { ...form, title, url }
    if (editing) {
      setItems((prev) => prev.map((item) => item.id === editing.id ? { ...item, ...updated } : item))
    } else {
      const item = { ...updated, id: generateId(), createdAt: new Date().toISOString() }
      setItems((prev) => [item, ...prev])
      if (status === 'read') setStatus('all')
    }
    if (typeFilter !== 'all' && typeFilter !== form.type) setTypeFilter('all')
    setModalOpen(false)
  }

  const toggleRead = (id: string) => {
    setItems((prev) => prev.map((item) => item.id === id ? { ...item, read: !item.read } : item))
  }

  return (
    <>
      <GlassCard id="reading" className="p-4 md:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen size={16} className="text-zinc-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">阅读清单</h2>
            {items.length > 0 && <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400" aria-live="polite">{unreadCount} 项待读</span>}
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => openEditor(null)} className="min-h-9">
            <Plus size={14} aria-hidden="true" />
            添加
          </Button>
        </div>

        {items.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="阅读状态" className="flex gap-1 rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
              {statuses.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={status === id} onClick={() => setStatus(id)}
                  className={`min-h-8 rounded-md px-2.5 text-xs font-medium ${status === id
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'}`}>{label}</button>
              ))}
            </div>
            <select aria-label="内容类型" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as typeof typeFilter)}
              className="min-h-9 rounded-lg bg-zinc-100 px-2 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
              <option value="all">全部类型</option>
              {readingTypes.map((type) => <option key={type} value={type}>{typeConfig[type].label}</option>)}
            </select>
          </div>
        )}

        {visibleItems.length === 0 ? (
          <p className="py-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {items.length ? '没有匹配的内容' : '暂无收藏'}
          </p>
        ) : (
          <ul className="max-h-80 space-y-1 overflow-y-auto pr-1">
            {visibleItems.map((item) => {
              const config = typeConfig[item.type] ?? typeConfig.paper
              const Icon = config.icon
              const url = normalizeWebUrl(item.url)
              return (
                <li key={item.id} className="flex items-start gap-1 rounded-xl px-1 py-1 sm:gap-2">
                  <span aria-hidden="true" className={`mt-1 grid size-6 shrink-0 place-items-center rounded-md ${config.color}`}>
                    <Icon size={13} />
                  </span>
                  <div className="min-w-0 flex-1 py-0.5">
                    {url ? (
                      <a href={url} target="_blank" rel="noopener noreferrer"
                        className="flex items-start gap-1.5 text-sm font-medium text-zinc-800 hover:text-claude-600 dark:text-zinc-200 dark:hover:text-claude-400">
                        <span className="break-words line-clamp-2">{item.title}</span>
                        <ExternalLink size={12} aria-hidden="true" className="mt-1 shrink-0 text-zinc-400" />
                      </a>
                    ) : <span className="break-words text-sm text-zinc-600 dark:text-zinc-300">{item.title}</span>}
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {config.label} · {item.read ? '已读' : '待读'}{!url && ' · 网址无效'}
                    </p>
                  </div>
                  <button type="button" title={item.read ? '设为待读' : '标为已读'} aria-label={`${item.read ? '设为待读' : '标为已读'}：${item.title}`}
                    onClick={() => toggleRead(item.id)} className={`${actionClass} ${item.read ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                    {item.read ? <Check size={15} aria-hidden="true" /> : <Circle size={15} aria-hidden="true" />}
                  </button>
                  <button type="button" title="编辑" aria-label={`编辑 ${item.title}`} onClick={() => openEditor(item)} className={actionClass}>
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                  <button type="button" title="删除" aria-label={`删除 ${item.title}`} onClick={() => setDeleting(item)} className={`${actionClass} hover:text-red-600`}>
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </GlassCard>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? '编辑收藏' : '添加收藏'}>
        <form onSubmit={save} className="flex flex-col gap-3">
          <label className="text-xs text-zinc-600 dark:text-zinc-300">
            标题
            <input required autoFocus value={form.title} onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              placeholder="内容标题" className={`${inputClass} mt-1`} />
          </label>
          <label className="text-xs text-zinc-600 dark:text-zinc-300">
            网址
            <input type="text" inputMode="url" autoCapitalize="off" spellCheck={false} required value={form.url}
              onChange={(event) => { setForm((prev) => ({ ...prev, url: event.target.value })); setError('') }}
              aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
              placeholder="example.com" className={`${inputClass} mt-1`} />
          </label>
          {error && <p id={errorId} role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <label className="text-xs text-zinc-600 dark:text-zinc-300">
            内容类型
            <select value={form.type} onChange={(event) => {
              const type = event.target.value as ReadingType
              setForm((prev) => ({ ...prev, type }))
            }} className={`${inputClass} mt-1`}>
              {readingTypes.map((type) => <option key={type} value={type}>{typeConfig[type].label}</option>)}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setModalOpen(false)}>取消</Button>
            <Button type="submit" variant="primary" disabled={!form.title.trim() || !form.url.trim()}>保存</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(deleting)} onClose={() => setDeleting(null)} title="删除收藏">
        <div className="space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">删除「{deleting?.title}」？</p>
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setDeleting(null)}>取消</Button>
            <Button type="button" variant="danger" onClick={() => {
              if (!deleting) return
              setItems((prev) => prev.filter((item) => item.id !== deleting.id))
              setDeleting(null)
            }}>删除</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
