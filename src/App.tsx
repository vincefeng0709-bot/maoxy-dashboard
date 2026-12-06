import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, MotionConfig } from 'framer-motion'
import { Settings as SettingsIcon, Menu, X, Command, LayoutGrid, Link2, ListChecks } from 'lucide-react'
import {
  Bot,
  Code2,
  FlaskConical,
  BookMarked,
} from 'lucide-react'

import Sidebar, { MobileNavigation } from './components/layout/Sidebar'
import QuickLauncher from './components/modules/QuickLauncher'
import HeroSection from './components/modules/HeroSection'
import SearchCenter from './components/modules/SearchCenter'
import LinkGrid from './components/modules/LinkGrid'
import CustomSectionAddButton, {
  useCustomSections,
  getIconComponent,
} from './components/modules/CustomSectionManager'
import TodoModule from './components/modules/TodoModule'
import MusicPlayer from './components/modules/MusicPlayer'
import PomodoroTimer from './components/modules/PomodoroTimer'
import CountdownList from './components/modules/CountdownList'
import ArxivFeed from './components/modules/ArxivFeed'
import FloatingTranslator from './components/modules/FloatingTranslator'
import AuroraBackground from './components/ui/AuroraBackground'
import QuickNotes from './components/modules/QuickNotes'
import GitHubContrib from './components/modules/GitHubContrib'
import WeatherModule from './components/modules/WeatherModule'
import ReadingList from './components/modules/ReadingList'
import SettingsPanel from './components/modules/SettingsPanel'
import { pullFromCloud, pushToCloud, type SyncResult } from './hooks/useCloudSync'

import { useLocalStorage, DATA_CHANGED_EVENT } from './hooks/useLocalStorage'
import { DUR, EASE_OUT } from './lib/motion'
import { useTheme } from './hooks/useTheme'

import {
  DEFAULT_AI_TOOLS,
  DEFAULT_DEV_LINKS,
  DEFAULT_RESEARCH_LINKS,
  DEFAULT_BLOG_LINKS,
} from './data/defaults'

import type { Settings } from './types'

const views = [
  { id: 'all', label: '总览', icon: LayoutGrid },
  { id: 'work', label: '专注', icon: ListChecks },
  { id: 'links', label: '资源', icon: Link2 },
] as const
type View = typeof views[number]['id']

function initialView(): View {
  try {
    const value = localStorage.getItem('dashboard-view')
    if (value === 'work' || value === 'links') return value
  } catch { /* storage unavailable */ }
  return 'all'
}

const DEFAULT_SETTINGS: Settings = {
  userName: '毛心颖',
  theme: 'system',
  githubUsername: '',
  weatherCity: '',
  wallpaper: 'aurora',
  enabledModules: {
    search: true,
    aiTools: true,
    devCenter: true,
    research: true,
    blog: true,
    todo: true,
    notes: true,
    github: true,
    weather: true,
    reading: true,
    music: true,
    pomodoro: true,
    countdown: true,
    arxiv: true,
    translator: true,
  },
}

export default function App() {
  const [settings, setSettings] = useLocalStorage<Settings>(
    'dashboard-settings',
    DEFAULT_SETTINGS
  )
  const [customSections, setCustomSections] = useCustomSections()
  const [syncState, setSyncState] = useState<{
    status: 'idle' | 'syncing' | 'ok' | 'error'
    retry?: 'push' | 'pull'
    error?: string
    lastSync?: Date
  }>({ status: 'idle' })

  const syncQueue = useRef<Promise<void>>(Promise.resolve())
  const startedSync = useRef(false)
  const runSync = useCallback((operation: () => Promise<SyncResult>, action: 'push' | 'pull' = 'push') => {
    const job = syncQueue.current.then(async () => {
      setSyncState((s) => ({ ...s, status: 'syncing' }))
      const result = await operation()
      setSyncState((s) => ({
        status: result.ok ? 'ok' : 'error',
        retry: action,
        error: result.error,
        lastSync: result.ok ? new Date() : s.lastSync,
      }))
    })
    syncQueue.current = job
  }, [])

  useEffect(() => {
    if (startedSync.current) return
    startedSync.current = true
    runSync(pullFromCloud, 'pull')
  }, [runSync])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onChange = () => {
      clearTimeout(timer)
      timer = setTimeout(() => runSync(pushToCloud), 2000)
    }
    window.addEventListener(DATA_CHANGED_EVENT, onChange)
    return () => {
      window.removeEventListener(DATA_CHANGED_EVENT, onChange)
      clearTimeout(timer)
    }
  }, [runSync])

  const handlePush = () => runSync(() => pushToCloud({ replaceRemote: true }))
  const handlePull = () => runSync(() => pullFromCloud({ replaceLocal: true }), 'pull')

  const deleteCustomSection = (id: string, storageKey: string) => {
    setCustomSections((prev) => prev.filter((s) => s.id !== id))
    localStorage.removeItem(storageKey)
  }
  const [view, setView] = useState<View>(initialView)
  const [launcherOpen, setLauncherOpen] = useState(false)
  const chooseView = (next: View) => {
    setView(next)
    try { localStorage.setItem('dashboard-view', next) } catch { /* storage unavailable */ }
  }
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
      if (document.querySelector('dialog[open]:not(#quick-launcher)')) return
      event.preventDefault()
      setLauncherOpen((open) => !open)
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('hero')
  const mainRef = useRef<HTMLElement>(null)

  useTheme(settings.theme)

  // Intersection observer for active nav highlight
  useEffect(() => {
    const sections = document.querySelectorAll('[data-section]')
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.getAttribute('data-section') ?? '')
          }
        })
      },
      { threshold: 0.3 }
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [settings.enabledModules, customSections, view])

  // 旧版本存储的设置可能缺少新增的模块开关，用默认值补齐
  const em = { ...DEFAULT_SETTINGS.enabledModules, ...settings.enabledModules }
  const workClass = view === 'links' ? 'hidden' : 'contents'
  const resourcesClass = view === 'work' ? 'hidden' : 'contents'
  const wallpaper = settings.wallpaper ?? 'aurora'

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 transition-colors duration-slow">
      {wallpaper === 'aurora' && <AuroraBackground />}

      {/* Sidebar */}
      <Sidebar
        enabledModules={em}
        onNavigate={() => chooseView('all')}
        onSettingsOpen={() => setSettingsOpen(true)}
        activeSection={activeSection}
        syncStatus={syncState.status}
        lastSync={syncState.lastSync}
      />

      {/* Mobile header */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-4 h-14 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-xl border-b border-zinc-100 dark:border-zinc-800">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-claude-400 to-claude-600 flex items-center justify-center">
          <span className="text-white text-xs font-bold">M</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setSettingsOpen(true)}
            aria-label="打开设置"
            className="p-2 rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <SettingsIcon size={16} />
          </button>
          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls={mobileMenuOpen ? 'mobile-navigation' : undefined}
            aria-label={mobileMenuOpen ? '关闭模块导航' : '打开模块导航'}
            className="p-2 rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </header>
      {mobileMenuOpen && <MobileNavigation enabledModules={em} onClose={() => setMobileMenuOpen(false)} onNavigate={() => chooseView('all')} />}

      {/* Main content */}
      <main
        ref={mainRef}
        className="md:pl-16 pt-14 md:pt-0 min-h-screen"
      >
        <div className="relative max-w-6xl mx-auto px-4 md:px-6 lg:px-8 pb-20">

          {/* Hero */}
          <div data-section="hero">
            <HeroSection userName={settings.userName} />
          </div>

          <div className="flex flex-col gap-4">
            {/* Search */}
            {em.search && (
              <div data-section="search">
                <SearchCenter />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <nav aria-label="工作台视图" className="inline-flex gap-1 rounded-xl border border-zinc-200 bg-white/90 dark:border-zinc-800 dark:bg-zinc-900 p-1 shadow-sm">
                {views.map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" aria-pressed={view === id} onClick={() => chooseView(id)}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${view === id ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900' : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'}`}>
                    <Icon size={15} />{label}
                  </button>
                ))}
              </nav>
              <button type="button" onClick={() => setLauncherOpen(true)}
                className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white/90 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800">
                <Command size={15} /> 快速打开 <kbd className="hidden sm:inline text-xs text-zinc-500">Ctrl / ⌘ K</kbd>
              </button>
            </div>

            <div className={workClass}>
              {(em.todo || em.countdown) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {em.todo && <div data-section="todo"><TodoModule /></div>}
                  {em.countdown && <div data-section="countdown"><CountdownList /></div>}
                </div>
              )}
            </div>

            <div className={resourcesClass}>
            {/* 快捷链接 */}
            <div className={em.aiTools || em.devCenter || em.research || em.blog ? "grid grid-cols-1 lg:grid-cols-2 gap-4" : "hidden"}>
              {em.aiTools && (
                <div data-section="ai">
                  <LinkGrid
                    id="ai-tools"
                    title="AI 工具中心"
                    icon={Bot}
                    storageKey="ai-tools"
                    defaults={DEFAULT_AI_TOOLS}
                  />
                </div>
              )}

              {em.devCenter && (
                <div data-section="dev">
                  <LinkGrid
                    id="dev-center"
                    title="开发中心"
                    icon={Code2}
                    storageKey="dev-links"
                    defaults={DEFAULT_DEV_LINKS}
                  />
                </div>
              )}

              {em.research && (
                <div data-section="research">
                  <LinkGrid
                    id="research"
                    title="科研中心"
                    icon={FlaskConical}
                    storageKey="research-links"
                    defaults={DEFAULT_RESEARCH_LINKS}
                  />
                </div>
              )}

              {em.blog && (
                <div data-section="blog">
                  <LinkGrid
                    id="blog"
                    title="博客中心"
                    icon={BookMarked}
                    storageKey="blog-links"
                    defaults={DEFAULT_BLOG_LINKS}
                  />
                </div>
              )}
            </div>

            {/* Custom sections */}
            {customSections.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {customSections.map((section) => {
                  const Icon = getIconComponent(section.iconName)
                  return (
                    <div key={section.id} data-section={`custom-${section.id}`}>
                      <LinkGrid
                        id={`custom-${section.id}`}
                        title={section.title}
                        icon={Icon}
                        storageKey={section.storageKey}
                        defaults={[]}
                        onDeleteSection={() => deleteCustomSection(section.id, section.storageKey)}
                      />
                    </div>
                  )
                })}
              </div>
            )}

            {/* Add custom section button */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <CustomSectionAddButton />
            </div>

            </div>

            <div className={workClass}>
              {(em.pomodoro || em.weather) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {em.pomodoro && <div data-section="pomodoro"><PomodoroTimer /></div>}
                  {em.weather && <div data-section="weather"><WeatherModule /></div>}
                </div>
              )}
              {em.notes && <div data-section="notes"><QuickNotes /></div>}
            </div>

            <div className={resourcesClass}>
              {(em.reading || em.arxiv || em.github || em.music) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {em.reading && <div data-section="reading"><ReadingList /></div>}
                  {em.arxiv && <div data-section="arxiv"><ArxivFeed /></div>}
                  {em.github && <div data-section="github"><GitHubContrib /></div>}
                  {em.music && <div data-section="music"><MusicPlayer /></div>}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <motion.footer
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: DUR.slow, ease: EASE_OUT }}
            className="mt-16 pb-4 text-center font-mono text-[11px] tracking-wide text-zinc-300 dark:text-zinc-700"
          >
            MAOXY DASHBOARD · {new Date().getFullYear()}
            {syncState.lastSync && ` · synced ${syncState.lastSync.toLocaleTimeString('zh-CN', { hour12: false })}`}
          </motion.footer>
        </div>
      </main>

      {launcherOpen && <QuickLauncher
        enabledModules={em}
        customSections={customSections}
        onClose={() => setLauncherOpen(false)}
        onNavigate={() => chooseView('all')}
        onSettings={() => setSettingsOpen(true)}
      />}

      {/* Settings panel */}
      <SettingsPanel
        settings={settings}
        onUpdate={setSettings}
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        syncState={syncState}
        onPush={handlePush}
        onPull={handlePull}
      />

      {/* 悬浮翻译 */}
      {em.translator && <FloatingTranslator />}
    </div>
    </MotionConfig>
  )
}
