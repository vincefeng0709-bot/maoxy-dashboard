import { useTime } from '../../hooks/useTime'
import { getGreeting, formatDate, formatTime } from '../../utils'

interface Props {
  userName: string
}

export default function HeroSection({ userName }: Props) {
  const now = useTime()
  const greeting = getGreeting(now.getHours())

  return (
    <section id="hero" className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-1 pb-5 pt-7 sm:pt-10">
      <div>
        <p className="flex items-center gap-2 text-xs font-medium text-claude-700 dark:text-claude-300">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-claude-500" />
          {formatDate(now)}
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-4xl">
          {greeting}，{userName}
        </h1>
      </div>
      <time dateTime={now.toISOString()} className="font-mono text-3xl font-medium tabular-nums tracking-tight text-zinc-700 dark:text-zinc-200 sm:text-5xl">
        {formatTime(now)}
      </time>
    </section>
  )
}
