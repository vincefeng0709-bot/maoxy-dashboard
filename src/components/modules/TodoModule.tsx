import { useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { DUR, EASE_OUT } from '../../lib/motion'
import { CheckSquare, Plus, Trash2, Circle, CheckCircle2, Pencil, X } from 'lucide-react'
import GlassCard from '../ui/GlassCard'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { generateId } from '../../utils'
import type { TodoItem } from '../../types'

const FILTERS = [
  { id: 'all', label: '全部', empty: '暂无待办事项' },
  { id: 'pending', label: '未完成', empty: '没有未完成的任务' },
  { id: 'completed', label: '已完成', empty: '暂无已完成的任务' },
] as const

export default function TodoModule() {
  const [todos, setTodos] = useLocalStorage<TodoItem[]>('todos', [])
  const [input, setInput] = useState('')

  const [filter, setFilter] = useState<typeof FILTERS[number]['id']>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const formInput = useRef<HTMLInputElement>(null)
  const editing = editingId !== null

  const cancelEdit = () => {
    setEditingId(null)
    setInput('')
  }

  const beginEdit = (todo: TodoItem) => {
    setEditingId(todo.id)
    setInput(todo.text)
    formInput.current?.focus()
  }

  const saveTodo = () => {
    const value = input.trim()
    if (!value) return
    if (editing) {
      setTodos((prev) => prev.map((todo) => todo.id === editingId ? { ...todo, text: value } : todo))
    } else {
      setTodos((prev) => [
        { id: generateId(), text: value, completed: false, createdAt: new Date().toISOString() },
        ...prev,
      ])
      if (filter === 'completed') setFilter('pending')
    }
    cancelEdit()
  }

  const toggleTodo = (id: string) => {
    setTodos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    )
  }

  const deleteTodo = (id: string) => {
    setTodos((prev) => prev.filter((t) => t.id !== id))
    if (editingId === id) cancelEdit()
  }

  const clearCompleted = () => {
    if (todos.some((todo) => todo.id === editingId && todo.completed)) cancelEdit()
    setTodos((prev) => prev.filter((t) => !t.completed))
    setConfirmClear(false)
  }

  const completedCount = todos.filter((t) => t.completed).length

  const visibleTodos = filter === 'all'
    ? todos
    : todos.filter((todo) => todo.completed === (filter === 'completed'))

  return (
    <>
      <GlassCard id="todo" className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CheckSquare size={16} className="text-zinc-400" />
            <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">
              待办清单
            </h2>
            {todos.length > 0 && (
              <span className="text-xs text-zinc-400 dark:text-zinc-500">
                {completedCount}/{todos.length}
              </span>
            )}
          </div>
          {completedCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
              清除已完成
            </Button>
          )}
        </div>

        <form className="flex gap-2 mb-4" onSubmit={(event) => { event.preventDefault(); saveTodo() }}>
          <input
            ref={formInput}
            type="text"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Escape' && editing) cancelEdit() }}
            aria-label={editing ? '编辑任务内容' : '新任务内容'}
            placeholder={editing ? '编辑任务' : '添加新任务...'}
            className="min-w-0 flex-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white/80 dark:bg-zinc-800/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-claude-400/40 text-zinc-800 dark:text-zinc-100 placeholder-zinc-400"
          />
          {editing && (
            <Button variant="ghost" type="button" size="sm" onClick={cancelEdit} aria-label="取消编辑">
              <X size={15} />
            </Button>
          )}
          <Button variant="primary" type="submit" size="sm" disabled={!input.trim()}>
            {editing ? '保存' : <><Plus size={13} />添加</>}
          </Button>
        </form>

        <div className="flex gap-1.5 mb-3" role="group" aria-label="筛选待办">
          {FILTERS.map(({ id, label }) => (
            <button
              key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${filter === id
                ? 'bg-claude-100 text-claude-800 dark:bg-claude-900/60 dark:text-claude-200'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Progress bar */}
        {todos.length > 0 && (
          <div className="mb-3 h-1 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden"
            role="progressbar" aria-label="任务完成进度" aria-valuemin={0}
            aria-valuemax={todos.length} aria-valuenow={completedCount}
          >
            <motion.div
              className="h-full rounded-full bg-claude-500"
              initial={{ width: 0 }}
              animate={{ width: `${(completedCount / todos.length) * 100}%` }}
              transition={{ duration: DUR.slow, ease: EASE_OUT }}
            />
          </div>
        )}

        {/* Todo list */}
        <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
          <AnimatePresence mode="popLayout">
            {visibleTodos.length === 0 && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: DUR.fast, ease: EASE_OUT }}
                className="text-center text-sm text-zinc-400 dark:text-zinc-600 py-6"
              >
                {FILTERS.find(({ id }) => id === filter)?.empty}
              </motion.p>
            )}
            {visibleTodos.map((todo) => (
              <motion.div
                key={todo.id}
                layout
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10, height: 0 }}
                transition={{ duration: DUR.base, ease: EASE_OUT }}
                className="flex items-center gap-2 group rounded-xl px-2 py-1.5 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/50 transition-colors"
              >
                <button
                  onClick={() => toggleTodo(todo.id)}
                  aria-pressed={todo.completed}
                  aria-label={`完成状态：${todo.text}`}
                  className="flex-shrink-0 text-zinc-400 hover:text-claude-500 transition-colors"
                >
                  {todo.completed ? (
                    <CheckCircle2 size={16} className="text-claude-500" />
                  ) : (
                    <Circle size={16} />
                  )}
                </button>
                <span
                  className={[
                    'min-w-0 flex-1 break-words text-sm transition-colors',
                    todo.completed
                      ? 'line-through text-zinc-400 dark:text-zinc-600'
                      : 'text-zinc-700 dark:text-zinc-200',
                  ].join(' ')}
                >
                  {todo.text}
                </span>
                <button
                  type="button" onClick={() => beginEdit(todo)} title="编辑任务" aria-label={`编辑：${todo.text}`}
                  className="shrink-0 rounded p-1.5 text-zinc-500 hover:text-claude-500 dark:text-zinc-400"
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button" onClick={() => deleteTodo(todo.id)} title="删除任务" aria-label={`删除：${todo.text}`}
                  className="shrink-0 rounded p-1.5 text-zinc-500 hover:text-red-500 dark:text-zinc-400"
                >
                  <Trash2 size={13} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </GlassCard>
      <Modal title="清除已完成任务" isOpen={confirmClear} onClose={() => setConfirmClear(false)}>
        <div className="space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">确定删除 {completedCount} 项已完成任务？</p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setConfirmClear(false)}>取消</Button>
            <Button variant="danger" onClick={clearCompleted} disabled={completedCount === 0}>清除</Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
