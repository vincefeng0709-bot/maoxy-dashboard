import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Search, Settings as SettingsIcon, X } from 'lucide-react'
import { getNavigation } from '../layout/Sidebar'
import { DEFAULT_AI_TOOLS, DEFAULT_BLOG_LINKS, DEFAULT_DEV_LINKS, DEFAULT_RESEARCH_LINKS } from '../../data/defaults'
import { normalizeWebUrl } from '../../lib/collectionUrls'
import type { CustomSection, LinkItem, Settings } from '../../types'

interface Props {
  enabledModules: Settings['enabledModules']
  customSections: CustomSection[]
  onClose: () => void
  onNavigate: () => void
  onSettings: () => void
}

function readLinks(key: string, defaults: LinkItem[]): LinkItem[] {
  try {
    const raw = localStorage.getItem(key)
    const value: unknown = raw ? JSON.parse(raw) : defaults
    if (Array.isArray(value)) return value
  } catch { /* fall back to the built-in links */ }
  return defaults
}

export default function QuickLauncher({ enabledModules, customSections, onClose, onNavigate, onSettings }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const [links] = useState(() => {
    const sections = [
      { enabled: enabledModules.aiTools, title: 'AI 工具', key: 'ai-tools', defaults: DEFAULT_AI_TOOLS },
      { enabled: enabledModules.devCenter, title: '开发', key: 'dev-links', defaults: DEFAULT_DEV_LINKS },
      { enabled: enabledModules.research, title: '科研', key: 'research-links', defaults: DEFAULT_RESEARCH_LINKS },
      { enabled: enabledModules.blog, title: '博客', key: 'blog-links', defaults: DEFAULT_BLOG_LINKS },
      ...customSections.map(({ title, storageKey }) => ({ enabled: true, title, key: storageKey, defaults: [] })),
    ]
    return sections.flatMap(({ enabled, title, key, defaults }) => {
      if (!enabled) return []
      return readLinks(key, defaults).flatMap((link) => {
        if (!link || typeof link.name !== 'string' || typeof link.url !== 'string') return []
        const url = normalizeWebUrl(link.url)
        return url ? [{ id: `${key}:${link.id}`, label: link.name, detail: title, url }] : []
      })
    })
  })

  useEffect(() => {
    const element = dialog.current
    const previous = document.activeElement
    element?.showModal()
    search.current?.focus()
    return () => {
      element?.close()
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }, [])

  const modules = getNavigation(enabledModules, customSections).map(({ id, label, icon, anchor }) => ({
    id, label, icon, detail: '模块', activate: () => {
      onNavigate()
      requestAnimationFrame(() => document.getElementById(anchor.slice(1))?.scrollIntoView())
    },
  }))
  const actions = [
    ...modules,
    { id: 'settings', label: '设置', icon: SettingsIcon, detail: '工作台', activate: onSettings },
    ...links.map(({ id, label, detail, url }) => ({
      id, label, icon: ArrowUpRight, detail, searchText: url,
      activate: () => window.open(url, '_blank', 'noopener,noreferrer'),
    })),
  ]
  const term = query.trim().toLocaleLowerCase()
  const results = actions.filter((action) => {
    const url = 'searchText' in action ? action.searchText : ''
    return `${action.label} ${action.detail} ${url}`.toLocaleLowerCase().includes(term)
  })
  const active = Math.min(selected, results.length - 1)
  const activate = (index: number) => {
    if (!results[index]) return
    results[index].activate()
    onClose()
  }

  return (
    <dialog id="quick-launcher" ref={dialog} aria-label="快速打开" onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-0 mt-[min(14vh,6rem)] mx-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/45 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
      <div className="flex items-center gap-3 border-b border-zinc-100 p-3 dark:border-zinc-800">
        <Search aria-hidden="true" size={18} className="text-zinc-500" />
        <input ref={search} value={query} aria-label="搜索模块和链接" placeholder="搜索模块、链接或网址"
          className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
          onChange={(event) => { setQuery(event.target.value); setSelected(0) }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || results.length === 0) return
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              const delta = event.key === 'ArrowDown' ? 1 : -1
              const next = (active + delta + results.length) % results.length
              setSelected(next)
              document.getElementById(`launcher-result-${next}`)?.scrollIntoView({ block: 'nearest' })
            } else if (event.key === 'Enter') {
              event.preventDefault()
              activate(active)
            }
          }} />
        <button type="button" aria-label="关闭快速打开" onClick={onClose} className="rounded-lg p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800"><X size={17} /></button>
      </div>
      <ul className="max-h-[55dvh] overflow-y-auto p-2" aria-label="搜索结果">
        {results.map(({ id, label, icon: Icon, detail }, index) => (
          <li key={id}>
            <button id={`launcher-result-${index}`} type="button" onClick={() => activate(index)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 ${active === index ? 'bg-zinc-100 dark:bg-zinc-800' : ''}`}>
              <Icon size={16} aria-hidden="true" className="shrink-0 text-claude-600 dark:text-claude-400" />
              <span className="flex-1 truncate">{label}</span><span className="max-w-32 truncate text-xs text-zinc-500 dark:text-zinc-400">{detail}</span>
            </button>
          </li>
        ))}
        {!results.length && <li className="px-4 py-8 text-center text-sm text-zinc-500">没有找到匹配的模块或链接</li>}
      </ul>
    </dialog>
  )
}
