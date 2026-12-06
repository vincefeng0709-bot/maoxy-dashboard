import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Plus, Pencil, Trash2, ExternalLink, Globe, Search, SlidersHorizontal, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import GlassCard from '../ui/GlassCard'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { CustomSectionEditor } from './CustomSectionManager'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { normalizeWebUrl } from '../../lib/collectionUrls'
import { generateId } from '../../utils'
import type { LinkItem } from '../../types'

const inputClass = 'w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:ring-2 focus:ring-claude-400/40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100'
const actionClass = 'grid min-h-9 min-w-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
const emptyForm = { name: '', url: '', emoji: '' }

function SiteIcon({ url, emoji }: { url: string | null; emoji?: string }) {
  const [failed, setFailed] = useState(false)
  const domain = url ? new URL(url).hostname : ''
  const publicDomain = domain.includes('.') && !/^\d+\.\d+\.\d+\.\d+$/.test(domain)
  return (
    <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-md bg-zinc-100 dark:bg-zinc-800">
      {emoji ? (
        <span className="text-sm leading-none">{emoji}</span>
      ) : !publicDomain || failed ? (
        <Globe size={13} className="text-zinc-400" />
      ) : (
        <img
          src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`}
          alt=""
          width={16}
          height={16}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="size-4 rounded-sm object-contain"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  )
}

interface Props {
  id: string
  title: string
  icon: LucideIcon
  storageKey: string
  defaults: LinkItem[]
  onDeleteSection?: () => void
}

type ConfirmTarget = { type: 'section' } | { type: 'link'; id: string; name: string }

export default function LinkGrid({ id, title, icon: Icon, storageKey, defaults, onDeleteSection }: Props) {
  const [links, setLinks] = useLocalStorage<LinkItem[]>(storageKey, defaults)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [manage, setManage] = useState(false)
  const [sectionEditorOpen, setSectionEditorOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<LinkItem | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null)
  const formId = useId()
  const filter = query.trim().toLocaleLowerCase()
  const visibleLinks = filter
    ? links.filter((link) => link.name.toLocaleLowerCase().includes(filter) || link.url.toLocaleLowerCase().includes(filter))
    : links
  const sectionId = onDeleteSection && id.startsWith('custom-') ? id.slice('custom-'.length) : undefined

  const openEditor = (item: LinkItem | null) => {
    setEditTarget(item)
    setForm(item ? { name: item.name, url: item.url, emoji: item.emoji ?? '' } : emptyForm)
    setFormError('')
    setModalOpen(true)
  }

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = form.name.trim()
    const url = normalizeWebUrl(form.url)
    if (!name) return
    if (!url) {
      setFormError('请输入有效的网址，例如 https://example.com。')
      return
    }
    const originalUrl = editTarget && normalizeWebUrl(editTarget.url)
    if (originalUrl !== url && links.some((link) => normalizeWebUrl(link.url) === url)) {
      setFormError('该链接已存在于此分类。')
      return
    }
    const next = { name, url, emoji: form.emoji.trim() }
    if (editTarget) {
      setLinks((prev) => prev.map((link) => link.id === editTarget.id ? { ...link, ...next } : link))
    } else {
      const newItem = { id: generateId(), ...next }
      setLinks((prev) => [...prev, newItem])
      setQuery('')
    }
    setModalOpen(false)
  }

  const handleConfirm = () => {
    if (!confirmTarget) return
    if (confirmTarget.type === 'section') {
      onDeleteSection?.()
    } else {
      setLinks((prev) => prev.filter((link) => link.id !== confirmTarget.id))
    }
    setConfirmTarget(null)
  }

  const toggleSearch = () => {
    if (searchOpen) setQuery('')
    setSearchOpen(!searchOpen)
  }

  return (
    <>
      <GlassCard id={id} className="p-4 md:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <Icon size={16} className="shrink-0 text-zinc-400" aria-hidden="true" />
            <h2 className="break-all text-sm font-semibold text-zinc-800 dark:text-zinc-200">{title}</h2>
            {links.length > 0 && <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">{links.length}</span>}
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {links.length > 0 && (
              <button type="button" onClick={toggleSearch} title="筛选链接" aria-label={`筛选${title}的链接`} aria-expanded={searchOpen} className={actionClass}>
                {searchOpen ? <X size={15} aria-hidden="true" /> : <Search size={15} aria-hidden="true" />}
              </button>
            )}
            {(links.length > 0 || sectionId) && (
              <button type="button" onClick={() => setManage(!manage)} title={manage ? '完成管理' : '管理链接'} aria-label={`管理${title}`} aria-pressed={manage}
                className={`${actionClass} ${manage ? 'bg-zinc-100 dark:bg-zinc-800' : ''}`}>
                <SlidersHorizontal size={15} aria-hidden="true" />
              </button>
            )}
            <Button type="button" variant="ghost" size="sm" onClick={() => openEditor(null)} className="min-h-9">
              <Plus size={14} aria-hidden="true" />
              添加
            </Button>
          </div>
        </div>

        {searchOpen && (
          <input type="search" aria-label={`筛选${title}的链接`} value={query} onChange={(event) => setQuery(event.target.value)}
            autoFocus placeholder="按名称或网址筛选" className={`${inputClass} mb-3`} />
        )}

        {manage && sectionId && (
          <div className="mb-3 flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setSectionEditorOpen(true)}><Pencil size={13} aria-hidden="true" />编辑分类</Button>
            <Button type="button" variant="danger" size="sm" onClick={() => setConfirmTarget({ type: 'section' })}><Trash2 size={13} aria-hidden="true" />删除分类</Button>
          </div>
        )}

        {visibleLinks.length === 0 ? (
          <p className="py-5 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {filter ? '没有匹配的链接' : '暂无链接'}
          </p>
        ) : (
          <ul className={`grid gap-2 ${manage ? 'grid-cols-1' : 'grid-cols-2 xl:grid-cols-3'}`}>
            {visibleLinks.map((link) => {
              const url = normalizeWebUrl(link.url)
              const content = (
                <>
                  <SiteIcon key={link.url} url={url} emoji={link.emoji} />
                  <span className="min-w-0 flex-1 truncate">{link.name}</span>
                  {url && <ExternalLink size={12} aria-hidden="true" className="shrink-0 text-zinc-400" />}
                </>
              )
              const tileClass = 'flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-transparent bg-zinc-50 px-2.5 py-2 text-sm font-medium text-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-200'
              return (
                <li key={link.id} className="flex min-w-0 items-center gap-1">
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" title={link.name}
                      className={`${tileClass} transition-colors hover:border-zinc-200 hover:bg-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-800`}>
                      {content}
                    </a>
                  ) : (
                    <span title="此网址无效，请编辑链接" className={`${tileClass} opacity-70`}>{content}</span>
                  )}
                  {manage && (
                    <>
                      <button type="button" onClick={() => openEditor(link)} title="编辑链接" aria-label={`编辑 ${link.name}`} className={actionClass}><Pencil size={14} aria-hidden="true" /></button>
                      <button type="button" onClick={() => setConfirmTarget({ type: 'link', id: link.id, name: link.name })}
                        title="删除链接" aria-label={`删除 ${link.name}`} className={`${actionClass} hover:text-red-600`}><Trash2 size={14} aria-hidden="true" /></button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </GlassCard>

      {sectionEditorOpen && sectionId && <CustomSectionEditor id={sectionId} onClose={() => setSectionEditorOpen(false)} />}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editTarget ? '编辑链接' : '添加链接'}>
        <form onSubmit={handleSave} className="flex flex-col gap-3">
          <div className="flex gap-2">
            <label className="w-24 text-xs text-zinc-600 dark:text-zinc-300">
              图标（可选）
              <input value={form.emoji} onChange={(event) => setForm((prev) => ({ ...prev, emoji: event.target.value }))}
                maxLength={16} placeholder="Emoji" className={`${inputClass} mt-1`} />
            </label>
            <label className="min-w-0 flex-1 text-xs text-zinc-600 dark:text-zinc-300">
              名称
              <input autoFocus required value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="网站名称" className={`${inputClass} mt-1`} />
            </label>
          </div>
          <label className="text-xs text-zinc-600 dark:text-zinc-300">
            网址
            <input type="text" inputMode="url" autoCapitalize="off" spellCheck={false} required value={form.url}
              onChange={(event) => { setForm((prev) => ({ ...prev, url: event.target.value })); setFormError('') }}
              aria-invalid={Boolean(formError)} aria-describedby={formError ? `${formId}-error` : undefined}
              placeholder="example.com" className={`${inputClass} mt-1`} />
          </label>
          {formError && <p id={`${formId}-error`} role="alert" className="text-xs text-red-600 dark:text-red-400">{formError}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setModalOpen(false)}>取消</Button>
            <Button type="submit" variant="primary" disabled={!form.name.trim() || !form.url.trim()}>保存</Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={confirmTarget !== null} onClose={() => setConfirmTarget(null)}
        title={confirmTarget?.type === 'section' ? '删除分类' : '删除链接'}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            {confirmTarget?.type === 'section'
              ? `删除「${title}」及其中的所有链接？`
              : `删除「${confirmTarget?.type === 'link' ? confirmTarget.name : ''}」？`}
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" onClick={() => setConfirmTarget(null)}>取消</Button>
            <Button type="button" variant="danger" onClick={handleConfirm}>删除</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
