/**
 * 全站动效 token（framer-motion 侧）。
 * Tailwind 侧对应 tailwind.config.js 的 transitionDuration：fast/base/slow。
 * 特例豁免（有功能理由，不走 token）：
 * - SettingsPanel 抽屉的 spring（手势型抽屉）
 * - PomodoroTimer 进度环的 1s linear（恒速进度）
 */
export const DUR = {
  /** hover、按压、淡入淡出、列表微动效 */
  fast: 0.15,
  /** 弹窗、列表项进出、内容展开 */
  base: 0.2,
  /** 主题切换、一次性入场 */
  slow: 0.3,
} as const

/** UI 进出场统一缓动 */
export const EASE_OUT = 'easeOut' as const
