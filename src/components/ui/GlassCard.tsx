import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { DUR, EASE_OUT } from '../../lib/motion'

interface Props {
  children: ReactNode
  className?: string
  id?: string
  hover?: boolean
  onClick?: () => void
}

export default function GlassCard({
  children,
  className = '',
  id,
  hover = false,
  onClick,
}: Props) {
  return (
    <motion.div
      id={id}
      onClick={onClick}
      whileHover={hover ? { y: -2 } : undefined}
      transition={{ duration: DUR.fast, ease: EASE_OUT }}
      className={[
        'rounded-2xl border',
        'bg-white dark:bg-zinc-900',
        'border-zinc-200/80 dark:border-zinc-800',
        'shadow-[0_1px_3px_rgba(0,0,0,0.04)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.3)]',
        'hover:border-zinc-300/80 dark:hover:border-zinc-700',
        'hover:shadow-[0_4px_12px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_4px_12px_rgba(0,0,0,0.4)]',
        'transition-[border-color,box-shadow] duration-fast',
        onClick ? 'cursor-pointer' : '',
        className,
      ].join(' ')}
    >
      {children}
    </motion.div>
  )
}
