import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Plus,
  FolderOpen, Star, Heart, Bookmark, Globe,
  Zap, Coffee, Music, Gamepad2, Briefcase, GraduationCap,
  ShoppingCart, Camera, Palette, Terminal, Database, Layers,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import GlassCard from '../ui/GlassCard'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { generateId } from '../../utils'
import type { CustomSection } from '../../types'

const ICON_OPTIONS: { name: string; label: string; icon: LucideIcon }[] = [
  { name: 'FolderOpen', label: '文件夹', icon: FolderOpen },
  { name: 'Star', label: '星标', icon: Star },
  { name: 'Heart', label: '爱心', icon: Heart },
  { name: 'Bookmark', label: '书签', icon: Bookmark },
  { name: 'Globe', label: '地球', icon: Globe },
  { name: 'Zap', label: '闪电', icon: Zap },
  { name: 'Coffee', label: '咖啡', icon: Coffee },
  { name: 'Music', label: '音乐', icon: Music },
  { name: 'Gamepad2', label: '游戏', icon: Gamepad2 },
  { name: 'Briefcase', label: '公文包', icon: Briefcase },
  { name: 'GraduationCap', label: '学士帽', icon: GraduationCap },
  { name: 'ShoppingCart', label: '购物车', icon: ShoppingCart },
  { name: 'Camera', label: '相机', icon: Camera },
  { name: 'Palette', label: '调色盘', icon: Palette },
  { name: 'Terminal', label: '终端', icon: Terminal },
  { name: 'Database', label: '数据库', icon: Database },
  { name: 'Layers', label: '图层', icon: Layers },
]

export function getIconComponent(name: string): LucideIcon {
  return ICON_OPTIONS.find((o) => o.name === name)?.icon ?? FolderOpen
}

export function useCustomSections() {
  return useLocalStorage<CustomSection[]>('custom-sections', [])
}

export function CustomSectionEditor({ id, onClose }: { id?: string; onClose: () => void }) {
  const [sections, setSections] = useCustomSections()
  const section = sections.find((entry) => entry.id === id)
  const inputId = useId()
  const [title, setTitle] = useState(section?.title ?? '')
  const [iconName, setIconName] = useState(section?.iconName ?? 'FolderOpen')

  const saveSection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = title.trim()
    if (!name) return
    if (id) {
      setSections((prev) => prev.map((entry) => entry.id === id ? { ...entry, title: name, iconName } : entry))
    } else {
      const newId = generateId()
      setSections((prev) => [
        ...prev,
        { id: newId, title: name, iconName, storageKey: `custom-links-${newId}`, createdAt: new Date().toISOString() },
      ])
    }
    onClose()
  }

  return (
    <Modal isOpen onClose={onClose} title={id ? '编辑分类' : '新建分类'}>
      <form onSubmit={saveSection} className="flex flex-col gap-4">
        <div>
          <label htmlFor={inputId} className="mb-1 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
            分类名称
          </label>
          <input
            id={inputId}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：学习资料"
            required
            autoFocus
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:ring-2 focus:ring-claude-400/40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          />
        </div>
        <fieldset>
          <legend className="mb-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">图标</legend>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-6">
            {ICON_OPTIONS.map(({ name, label, icon: Icon }) => (
              <button key={name} type="button" title={label} aria-label={label} aria-pressed={iconName === name}
                onClick={() => setIconName(name)}
                className={`grid min-h-10 place-items-center rounded-lg transition-colors ${iconName === name
                  ? 'bg-claude-600 text-white'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'}`}
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>取消</Button>
          <Button type="submit" variant="primary" disabled={!title.trim()}>{id ? '保存' : '创建'}</Button>
        </div>
      </form>
    </Modal>
  )
}

export default function CustomSectionAddButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <GlassCard className="border-dashed">
        <button type="button" onClick={() => setOpen(true)}
          className="flex min-h-16 w-full items-center justify-center gap-2 rounded-2xl p-3 text-sm font-medium text-zinc-600 transition-colors hover:text-claude-600 dark:text-zinc-300 dark:hover:text-claude-400">
          <Plus size={17} aria-hidden="true" />
          添加自定义分类
        </button>
      </GlassCard>
      {open && <CustomSectionEditor onClose={() => setOpen(false)} />}
    </>
  )
}
