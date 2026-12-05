import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Clock, X, Trash2 } from 'lucide-react'
import GlassCard from '../ui/GlassCard'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { DUR, EASE_OUT } from '../../lib/motion'
import type { SearchEngine, SearchEngineConfig } from '../../types'

const ENGINES: SearchEngineConfig[] = [
  {
    id: 'google',
    name: 'Google',
    url: 'https://www.google.com/search?q=',
    placeholder: '用 Google 搜索...',
    color: '#4285F4',
  },
  {
    id: 'baidu',
    name: '百度',
    url: 'https://www.baidu.com/s?wd=',
    placeholder: '百度一下...',
    color: '#2932E1',
  },
  {
    id: 'github',
    name: 'GitHub',
    url: 'https://github.com/search?q=',
    placeholder: '搜索 GitHub...',
    color: '#24292f',
  },
  {
    id: 'scholar',
    name: 'Scholar',
    url: 'https://scholar.google.com/scholar?q=',
    placeholder: '搜索学术论文...',
    color: '#1967D2',
  },
  {
    id: 'pubmed',
    name: 'PubMed',
    url: 'https://pubmed.ncbi.nlm.nih.gov/?term=',
    placeholder: '搜索 PubMed...',
    color: '#326599',
  },
]

const HISTORY_MAX = 15

/** 通过 JSONP 请求联想接口（suggest API 不带 CORS 头，浏览器无法直接 fetch） */
function jsonp(buildUrl: (cb: string) => string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const cbName = `__sug_cb_${Date.now()}_${Math.floor(Math.random() * 1e4)}`
    const w = window as unknown as Record<string, unknown>
    const script = document.createElement('script')
    const cleanup = () => {
      delete w[cbName]
      script.remove()
    }
    w[cbName] = (data: unknown) => {
      cleanup()
      resolve(data)
    }
    script.src = buildUrl(cbName)
    script.onerror = () => {
      cleanup()
      reject(new Error('jsonp failed'))
    }
    document.body.appendChild(script)
    setTimeout(() => {
      if (w[cbName]) {
        cleanup()
        reject(new Error('jsonp timeout'))
      }
    }, 5000)
  })
}

async function fetchSuggestions(engine: SearchEngine, q: string): Promise<string[]> {
  try {
    if (engine === 'baidu') {
      const data = (await jsonp(
        (cb) => `https://suggestion.baidu.com/su?wd=${encodeURIComponent(q)}&cb=${cb}`
      )) as { s?: string[] }
      return data.s ?? []
    }
    // 其余引擎统一用 Google 联想
    const data = (await jsonp(
      (cb) =>
        `https://suggestqueries.google.com/complete/search?client=youtube&q=${encodeURIComponent(q)}&jsonp=${cb}`
    )) as [string, [string, ...unknown[]][]]
    return (data[1] ?? []).map((item) => (Array.isArray(item) ? String(item[0]) : String(item)))
  } catch {
    return []
  }
}

export default function SearchCenter() {
  const [engine, setEngine] = useState<SearchEngine>('google')
  const [query, setQuery] = useState('')
  const [history, setHistory] = useLocalStorage<string[]>('search-history', [])
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  const current = ENGINES.find((e) => e.id === engine)!

  // 输入为空时下拉展示历史，否则展示联想
  const isHistoryMode = query.trim() === ''
  const items = isHistoryMode ? history : suggestions
  const showDropdown = open && items.length > 0

  // 防抖拉取联想
  useEffect(() => {
    const q = query.trim()
    if (!q) {
      setSuggestions([])
      return
    }
    let current = true
    setSuggestions([])
    const timer = setTimeout(() => {
      fetchSuggestions(engine, q).then((list) => {
        if (current) setSuggestions(list.slice(0, 8))
      })
    }, 200)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [query, engine])

  // 列表变化时重置键盘选中项
  useEffect(() => {
    setActiveIndex(-1)
  }, [items.length, isHistoryMode])

  // 点击组件外部关闭下拉
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const addHistory = useCallback(
    (q: string) => {
      setHistory((prev) => [q, ...prev.filter((h) => h !== q)].slice(0, HISTORY_MAX))
    },
    [setHistory]
  )

  const doSearch = (raw: string) => {
    const q = raw.trim()
    if (!q) return
    window.open(current.url + encodeURIComponent(q), '_blank', 'noopener,noreferrer')
    addHistory(q)
    setQuery('')
    setOpen(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false)
      return
    }
    if (showDropdown && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      const delta = e.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((i) => {
        const next = i + delta
        if (next < -1) return items.length - 1
        if (next >= items.length) return -1
        return next
      })
      return
    }
    if (e.key === 'Enter') {
      if (showDropdown && activeIndex >= 0 && activeIndex < items.length) {
        doSearch(items[activeIndex])
      } else {
        doSearch(query)
      }
    }
  }

  const removeHistoryItem = (q: string) => {
    setHistory((prev) => prev.filter((h) => h !== q))
  }

  return (
    <GlassCard id="search" className="p-5">
      <div className="flex items-center gap-2 mb-4">
        <Search size={16} className="text-zinc-400" />
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
          搜索中心
        </h2>
      </div>

      {/* Engine switcher */}
      <div className="flex gap-1.5 flex-wrap mb-4">
        {ENGINES.map((eng) => (
          <motion.button
            key={eng.id}
            onClick={() => {
              setEngine(eng.id)
              inputRef.current?.focus()
            }}
            whileTap={{ scale: 0.95 }}
            transition={{ duration: DUR.fast, ease: EASE_OUT }}
            className={[
              'px-3 py-1.5 rounded-xl text-xs font-medium transition-colors duration-fast',
              engine === eng.id
                ? 'text-white shadow-sm'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700',
            ].join(' ')}
            style={
              engine === eng.id
                ? { backgroundColor: eng.color }
                : undefined
            }
          >
            {eng.name}
          </motion.button>
        ))}
      </div>

      {/* Search input + dropdown */}
      <div className="relative" ref={boxRef}>
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder={current.placeholder}
            className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white/80 dark:bg-zinc-800/80 px-4 py-2.5 text-sm text-zinc-800 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 outline-none focus:ring-2 focus:ring-claude-400/40 transition-shadow"
          />
          <button
            onClick={() => doSearch(query)}
            className="px-4 py-2.5 rounded-xl text-white text-sm font-medium shadow-sm active:scale-[0.98] transition-[background-color,transform] duration-fast"
            style={{ backgroundColor: current.color }}
          >
            搜索
          </button>
        </div>

        <AnimatePresence>
          {showDropdown && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: DUR.fast, ease: EASE_OUT } }}
              transition={{ duration: DUR.fast, ease: EASE_OUT }}
              className="absolute left-0 right-0 top-full mt-2 z-30 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg overflow-hidden"
            >
              {isHistoryMode && (
                <div className="flex items-center justify-between px-3 pt-2.5 pb-1">
                  <span className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                    最近搜索
                  </span>
                  <button
                    onClick={() => setHistory([])}
                    className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-red-500 transition-colors"
                  >
                    <Trash2 size={11} />
                    清空
                  </button>
                </div>
              )}
              <ul className="py-1">
                {items.map((item, i) => (
                  <li key={`${item}-${i}`} className="group">
                    <button
                      onClick={() => doSearch(item)}
                      onMouseEnter={() => setActiveIndex(i)}
                      className={[
                        'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors duration-fast',
                        i === activeIndex
                          ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-50'
                          : 'text-zinc-600 dark:text-zinc-300',
                      ].join(' ')}
                    >
                      {isHistoryMode ? (
                        <Clock size={13} className="text-zinc-300 dark:text-zinc-600 flex-shrink-0" />
                      ) : (
                        <Search size={13} className="text-zinc-300 dark:text-zinc-600 flex-shrink-0" />
                      )}
                      <span className="truncate flex-1">{item}</span>
                      {isHistoryMode && (
                        <span
                          role="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.stopPropagation()
                            removeHistoryItem(item)
                          }}
                          title="删除这条记录"
                          className="rounded-md p-1 text-zinc-300 dark:text-zinc-600 opacity-0 group-hover:opacity-100 hover:text-red-500 transition-[opacity,color] flex-shrink-0"
                        >
                          <X size={12} />
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </GlassCard>
  )
}
