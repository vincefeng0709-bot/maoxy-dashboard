import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Languages, X, ArrowRightLeft, Copy, Check, Eraser, ExternalLink } from 'lucide-react'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { DUR, EASE_OUT } from '../../lib/motion'
import {
  translate,
  googleTranslateUrl,
  langLabel,
  SOURCE_LANGS,
  TARGET_LANGS,
  MAX_LENGTH,
} from '../../lib/translate'

interface LangPair {
  from: string
  to: string
}

const DEFAULT_PAIR: LangPair = { from: 'auto', to: 'zh-CN' }

export default function FloatingTranslator() {
  const [pair, setPair] = useLocalStorage<LangPair>('translator-langs', DEFAULT_PAIR)
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [result, setResult] = useState('')
  const [detected, setDetected] = useState('')
  const [provider, setProvider] = useState<'google' | 'mymemory' | ''>('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'fail'>('idle')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  /** 只渲染最后一次请求的结果，避免快速输入时旧结果覆盖新结果 */
  const reqIdRef = useRef(0)

  const from = pair.from ?? 'auto'
  const to = pair.to ?? 'zh-CN'

  const run = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed) {
        setResult('')
        setDetected('')
        setProvider('')
        setError('')
        setLoading(false)
        return
      }
      const id = ++reqIdRef.current
      setLoading(true)
      setError('')
      try {
        const r = await translate(trimmed, from, to)
        if (id !== reqIdRef.current) return
        setResult(r.text)
        setDetected(r.detected ?? '')
        setProvider(r.provider)
      } catch (e) {
        if (id !== reqIdRef.current) return
        setResult('')
        setError(e instanceof Error ? e.message : '翻译失败，请稍后重试')
      } finally {
        if (id === reqIdRef.current) setLoading(false)
      }
    },
    [from, to]
  )

  // 输入防抖翻译；切换语言时对已有内容重新翻译
  useEffect(() => {
    if (!open) {
      setLoading(false)
      return
    }
    const timer = setTimeout(() => run(input), 500)
    return () => {
      clearTimeout(timer)
      reqIdRef.current++
    }
  }, [input, open, run])

  // 打开面板后聚焦输入框，方便直接粘贴
  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => textareaRef.current?.focus(), 50)
      return () => clearTimeout(timer)
    }
  }, [open])

  // 全局快捷键 Alt+T 开关面板
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 't' || e.key === 'T')) {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const swap = () => {
    // 源语言为自动检测时，用检测结果作为新的目标语言
    const nextTo = from === 'auto' ? detected || 'en' : from
    setPair({ from: to, to: nextTo })
    setInput(result)
    setResult(input)
  }

  const handleCopy = async () => {
    if (!result) return
    let ok = false
    try {
      await navigator.clipboard.writeText(result)
      ok = true
    } catch {
      // 非安全上下文或权限被拒时退回传统方式
      try {
        const tmp = document.createElement('textarea')
        tmp.value = result
        tmp.style.position = 'fixed'
        tmp.style.opacity = '0'
        document.body.appendChild(tmp)
        tmp.select()
        ok = document.execCommand('copy')
        tmp.remove()
      } catch {
        ok = false
      }
    }
    // 复制结果只反馈在按钮上，不覆盖译文区域
    setCopyState(ok ? 'ok' : 'fail')
    setTimeout(() => setCopyState('idle'), 1500)
  }

  const clear = () => {
    reqIdRef.current++
    setLoading(false)
    setInput('')
    setResult('')
    setError('')
    setDetected('')
    setProvider('')
    textareaRef.current?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false)
      return
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      run(input)
    }
  }

  const selectClass =
    'rounded-lg bg-zinc-100 dark:bg-zinc-800 px-2 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 outline-none focus:ring-2 focus:ring-claude-400/40 cursor-pointer'

  return (
    <>
      {/* 悬浮按钮 */}
      <button
        onClick={() => setOpen((v) => !v)}
        title="翻译（Alt+T）"
        aria-label="打开翻译面板"
        className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-2xl bg-claude-500 text-white shadow-lg shadow-claude-500/25 hover:bg-claude-600 active:scale-[0.96] transition-[background-color,transform] duration-fast"
      >
        <Languages size={20} />
      </button>

      {/* 翻译面板 */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: DUR.fast, ease: EASE_OUT } }}
            transition={{ duration: DUR.base, ease: EASE_OUT }}
            onKeyDown={handleKeyDown}
            className="fixed bottom-20 right-4 left-4 sm:left-auto sm:w-[400px] z-50 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden"
          >
            {/* 头部：语言选择 */}
            <div className="flex items-center gap-2 border-b border-zinc-100 dark:border-zinc-800 px-4 py-3">
              <select
                value={from}
                onChange={(e) => setPair({ from: e.target.value, to })}
                className={selectClass}
              >
                {SOURCE_LANGS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>

              <button
                onClick={swap}
                title="交换语言"
                className="rounded-lg p-1 text-zinc-400 hover:text-claude-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <ArrowRightLeft size={13} />
              </button>

              <select
                value={to}
                onChange={(e) => setPair({ from, to: e.target.value })}
                className={selectClass}
              >
                {TARGET_LANGS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setOpen(false)}
                title="关闭"
                className="ml-auto rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            {/* 原文输入 */}
            <div className="relative">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="粘贴或输入要翻译的内容..."
                rows={4}
                maxLength={MAX_LENGTH}
                className="w-full resize-none bg-transparent px-4 py-3 text-sm text-zinc-800 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-600 outline-none"
              />
              {input && (
                <button
                  onClick={clear}
                  title="清空"
                  className="absolute right-3 top-2.5 rounded-lg p-1 text-zinc-300 dark:text-zinc-600 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
                >
                  <Eraser size={13} />
                </button>
              )}
            </div>

            {/* 译文 */}
            <div className="border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30">
              <div className="min-h-[76px] px-4 py-3">
                {error ? (
                  <p className="text-sm text-red-500">{error}</p>
                ) : result ? (
                  <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-100 whitespace-pre-wrap break-words">
                    {result}
                  </p>
                ) : (
                  <p className="text-sm text-zinc-300 dark:text-zinc-600">
                    {loading ? '翻译中...' : '译文会显示在这里'}
                  </p>
                )}
              </div>

              {/* 底部状态栏 */}
              <div className="flex items-center gap-2 px-4 pb-3">
                <span className="font-mono text-[11px] text-zinc-400 dark:text-zinc-600">
                  {loading && '翻译中...'}
                  {!loading && provider === 'google' && `Google${detected ? ` · 检测为${langLabel(detected)}` : ''}`}
                  {!loading && provider === 'mymemory' && 'MyMemory 备用服务'}
                  {!loading && !provider && !error && `Alt+T 快速开关`}
                </span>

                <div className="ml-auto flex items-center gap-1">
                  {input.trim() && (
                    <a
                      href={googleTranslateUrl(input, from, to)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="在 Google 翻译中打开"
                      className="rounded-lg p-1.5 text-zinc-400 hover:text-claude-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      <ExternalLink size={13} />
                    </a>
                  )}
                  <button
                    onClick={handleCopy}
                    disabled={!result}
                    title="复制译文"
                    className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {copyState === 'ok' ? (
                      <Check size={13} className="text-emerald-500" />
                    ) : (
                      <Copy size={13} />
                    )}
                    {copyState === 'ok' ? '已复制' : copyState === 'fail' ? '复制失败' : '复制'}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
