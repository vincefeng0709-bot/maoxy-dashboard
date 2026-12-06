import { motion } from 'framer-motion'
import {
  LayoutDashboard,
  Search,
  Bot,
  Code2,
  FlaskConical,
  BookMarked,
  CheckSquare,
  FileText,
  Github,
  Cloud,
  BookOpen,
  Settings,
  Timer,
  Hourglass,
  Music,
  Newspaper,
} from 'lucide-react'
import { useCustomSections, getIconComponent } from '../modules/CustomSectionManager'
import type { Settings as DashboardSettings } from '../../types'
import { DUR, EASE_OUT } from '../../lib/motion'

interface NavItem {
  id: string
  label: string
  icon: typeof LayoutDashboard
  anchor: string
}

const navItems: NavItem[] = [
  { id: 'hero', label: '主页', icon: LayoutDashboard, anchor: '#hero' },
  { id: 'search', label: '搜索', icon: Search, anchor: '#search' },
  { id: 'ai', label: 'AI 工具', icon: Bot, anchor: '#ai-tools' },
  { id: 'dev', label: '开发', icon: Code2, anchor: '#dev-center' },
  { id: 'research', label: '科研', icon: FlaskConical, anchor: '#research' },
  { id: 'blog', label: '博客', icon: BookMarked, anchor: '#blog' },
  { id: 'pomodoro', label: '番茄钟', icon: Timer, anchor: '#pomodoro' },
  { id: 'countdown', label: '倒计时', icon: Hourglass, anchor: '#countdown' },
  { id: 'music', label: '音乐', icon: Music, anchor: '#music' },
  { id: 'arxiv', label: '论文', icon: Newspaper, anchor: '#arxiv' },
  { id: 'todo', label: '待办', icon: CheckSquare, anchor: '#todo' },
  { id: 'notes', label: '笔记', icon: FileText, anchor: '#notes' },
  { id: 'github', label: 'GitHub', icon: Github, anchor: '#github' },
  { id: 'weather', label: '天气', icon: Cloud, anchor: '#weather' },
  { id: 'reading', label: '阅读', icon: BookOpen, anchor: '#reading' },
]

const moduleKeys: Record<string, keyof DashboardSettings['enabledModules']> = {
  ai: 'aiTools', dev: 'devCenter', search: 'search', research: 'research', blog: 'blog',
  pomodoro: 'pomodoro', countdown: 'countdown', music: 'music', arxiv: 'arxiv',
  todo: 'todo', notes: 'notes', github: 'github', weather: 'weather', reading: 'reading',
}

export function getNavigation(enabledModules: DashboardSettings['enabledModules'], customSections: ReturnType<typeof useCustomSections>[0]) {
  return [
    ...navItems.filter(({ id }) => id === 'hero' || enabledModules[moduleKeys[id]] !== false),
    ...customSections.map((s) => ({
      id: `custom-${s.id}`,
      label: s.title,
      icon: getIconComponent(s.iconName),
      anchor: `#custom-${s.id}`,
    })),
  ]
}

export function MobileNavigation({ enabledModules, onClose, onNavigate }: {
  enabledModules: DashboardSettings['enabledModules']
  onClose: () => void
  onNavigate: () => void
}) {
  const [customSections] = useCustomSections()
  const items = getNavigation(enabledModules, customSections)
  return (
    <nav id="mobile-navigation" aria-label="模块导航"
      className="md:hidden fixed top-14 inset-x-0 z-30 max-h-[70vh] overflow-auto bg-white dark:bg-zinc-900 shadow-lg p-3 grid grid-cols-2 gap-1">
      {items.map(({ id, label, icon: Icon, anchor }) => (
        <a key={id} href={anchor} onClick={(event) => {
          event.preventDefault()
          onNavigate()
          onClose()
          requestAnimationFrame(() => document.getElementById(anchor.slice(1))?.scrollIntoView())
        }}
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800">
          <Icon size={15} aria-hidden="true" />
          <span className="truncate">{label}</span>
        </a>
      ))}
    </nav>
  )
}

interface Props {
  enabledModules: DashboardSettings['enabledModules']
  onNavigate: () => void
  onSettingsOpen: () => void
  activeSection?: string
  syncStatus?: 'idle' | 'syncing' | 'ok' | 'error'
  lastSync?: Date
}

const syncDotStyle: Record<string, string> = {
  idle: 'bg-zinc-300 dark:bg-zinc-600',
  syncing: 'bg-amber-400 animate-pulse',
  ok: 'bg-emerald-500',
  error: 'bg-red-500',
}

const syncDotLabel: Record<string, string> = {
  idle: '等待同步',
  syncing: '同步中...',
  ok: '已同步',
  error: '同步失败',
}

export default function Sidebar({ onSettingsOpen, activeSection, syncStatus = 'idle', lastSync, enabledModules, onNavigate }: Props) {
  const [customSections] = useCustomSections()
  const items = getNavigation(enabledModules, customSections)

  const scrollTo = (anchor: string) => {
    onNavigate()
    requestAnimationFrame(() => document.getElementById(anchor.slice(1))?.scrollIntoView())
  }

  return (
    <motion.aside
      initial={{ x: -20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: DUR.slow, ease: EASE_OUT }}
      className="hidden md:flex flex-col w-16 fixed left-0 top-0 h-full z-40
        bg-white/80 dark:bg-zinc-950/80 backdrop-blur-xl
        border-r border-zinc-100 dark:border-zinc-800/60"
    >
      {/* Logo */}
      <div className="flex items-center justify-center h-14 border-b border-zinc-100 dark:border-zinc-800/60">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-claude-400 to-claude-600 flex items-center justify-center">
          <span className="text-white text-xs font-bold">M</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 flex flex-col items-center gap-1 py-3 overflow-y-auto">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = activeSection === item.id
          return (
            <button
              key={item.id}
              onClick={() => scrollTo(item.anchor)}
              title={item.label}
              className={[
                'group relative flex flex-col items-center justify-center w-10 h-10 rounded-xl transition-colors duration-fast',
                isActive
                  ? 'bg-claude-50 dark:bg-claude-900/30 text-claude-600 dark:text-claude-400'
                  : 'text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 hover:text-zinc-700 dark:hover:text-zinc-200',
              ].join(' ')}
            >
              <Icon size={16} />
              {isActive && (
                <motion.div
                  layoutId="nav-indicator"
                  transition={{ duration: DUR.fast, ease: EASE_OUT }}
                  className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full bg-claude-500"
                />
              )}
              {/* Tooltip */}
              <span className="absolute left-full ml-2 px-2 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-700 text-white text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
                {item.label}
              </span>
            </button>
          )
        })}
      </nav>

      {/* Sync status */}
      <div
        className="group relative flex items-center justify-center py-2"
        title={syncDotLabel[syncStatus]}
      >
        <span className={`w-1.5 h-1.5 rounded-full transition-colors duration-slow ${syncDotStyle[syncStatus]}`} />
        <span className="absolute left-full ml-2 px-2 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-700 text-white text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
          {syncDotLabel[syncStatus]}
          {lastSync && ` · ${lastSync.toLocaleTimeString('zh-CN', { hour12: false })}`}
        </span>
      </div>

      {/* Settings */}
      <div className="flex items-center justify-center h-14 border-t border-zinc-100 dark:border-zinc-800/60">
        <button
          onClick={onSettingsOpen}
          title="设置"
          className="group relative flex items-center justify-center w-10 h-10 rounded-xl text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors"
        >
          <Settings size={16} />
          <span className="absolute left-full ml-2 px-2 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-700 text-white text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50">
            设置
          </span>
        </button>
      </div>
    </motion.aside>
  )
}
