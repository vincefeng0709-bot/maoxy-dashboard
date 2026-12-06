import { useState, useEffect, useRef, useCallback } from 'react'
import { Timer, Play, Pause, RotateCcw, SkipForward } from 'lucide-react'
import GlassCard from '../ui/GlassCard'
import { useCalendarDay } from '../../hooks/useCalendarDay'
import {
  BREAK_MINUTES, INITIAL_TIMER, POMODORO_KEY, WORK_PRESETS, finishPhase,
  parsePomodoro, phaseDuration, remainingTime, startPhase, type PomodoroState,
} from '../../lib/pomodoro'

function readTimer() {
  try {
    return parsePomodoro(localStorage.getItem(POMODORO_KEY))
  } catch {
    return INITIAL_TIMER
  }
}

function notifyPhaseComplete(mode: PomodoroState['mode'], audio: AudioContext | null) {
  if (audio?.state === 'running') {
    try {
      const oscillator = audio.createOscillator()
      const volume = audio.createGain()
      oscillator.connect(volume).connect(audio.destination)
      oscillator.frequency.value = 660
      volume.gain.setValueAtTime(0.25, audio.currentTime)
      volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.8)
      oscillator.onended = () => { oscillator.disconnect(); volume.disconnect() }
      oscillator.start()
      oscillator.stop(audio.currentTime + 0.8)
    } catch { /* Notification still works if audio playback fails. */ }
  }

  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification('Maoxy Dashboard', {
        body: mode === 'work' ? '专注结束，可以休息 5 分钟' : '休息结束，可以开始下一轮专注',
      })
    } catch { /* Some browsers only support service worker notifications. */ }
  }
}

export default function PomodoroTimer() {
  const [timer, setTimer] = useState(readTimer)
  const [now, setNow] = useState(Date.now)
  const currentTimer = useRef(timer)
  const audio = useRef<AudioContext | null>(null)
  const today = useCalendarDay()
  const { workMinutes, mode, deadline } = timer
  const running = deadline !== null
  const secondsLeft = Math.ceil(remainingTime(timer, now) / 1000)
  const progress = 1 - secondsLeft * 1000 / phaseDuration(mode, workMinutes)
  const rounds = timer.completedOn === today ? timer.completedCount : 0

  const updateTimer = useCallback((next: PomodoroState, timestamp: number) => {
    currentTimer.current = next
    setTimer(next)
    setNow(timestamp)
    try {
      localStorage.setItem(POMODORO_KEY, JSON.stringify(next))
    } catch { /* Stay usable when storage is unavailable. */ }
  }, [])

  const finishIfDue = useCallback((timestamp: number) => {
    const active = currentTimer.current
    if (active.deadline === null || active.deadline > timestamp) return false

    const finished = finishPhase(active)
    updateTimer(finished, timestamp)
    notifyPhaseComplete(active.mode, audio.current)
    return true
  }, [updateTimer])

  useEffect(() => {
    if (deadline === null) return
    const tick = () => {
      const timestamp = Date.now()
      if (finishIfDue(timestamp)) return
      const active = currentTimer.current
      const nextSeconds = Math.ceil(remainingTime(active, timestamp) / 1000)
      setNow((previous) => Math.ceil(remainingTime(active, previous) / 1000) === nextSeconds
        ? previous
        : timestamp)
    }
    tick()
    const interval = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('pageshow', tick)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('pageshow', tick)
    }
  }, [deadline, finishIfDue])

  useEffect(() => {
    const syncTab = (event: StorageEvent) => {
      if (event.key !== POMODORO_KEY) return
      const next = readTimer()
      currentTimer.current = next
      setTimer(next)
      setNow(Date.now())
    }
    window.addEventListener('storage', syncTab)
    return () => {
      window.removeEventListener('storage', syncTab)
      void audio.current?.close().catch(() => undefined)
      audio.current = null
    }
  }, [])

  const handleStart = () => {
    const timestamp = Date.now()
    if (finishIfDue(timestamp)) return
    const active = currentTimer.current
    if (active.deadline !== null) {
      updateTimer({ ...active, remainingMs: remainingTime(active, timestamp), deadline: null }, timestamp)
      return
    }

    try {
      audio.current ??= new AudioContext()
      void audio.current.resume().catch(() => undefined)
    } catch { /* The countdown still works when audio is unavailable. */ }
    try {
      if ('Notification' in window && Notification.permission === 'default') {
        void Notification.requestPermission().catch(() => undefined)
      }
    } catch { /* Notifications are optional. */ }
    updateTimer({ ...active, deadline: timestamp + active.remainingMs }, timestamp)
  }

  const changePhase = (nextMode: PomodoroState['mode'], minutes?: typeof WORK_PRESETS[number]) => {
    const timestamp = Date.now()
    finishIfDue(timestamp)
    updateTimer(startPhase(currentTimer.current, nextMode, minutes), timestamp)
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const ss = String(secondsLeft % 60).padStart(2, '0')
  useEffect(() => {
    if (!running) return
    const originalTitle = document.title
    document.title = `${mm}:${ss} · ${mode === 'work' ? '专注中' : '休息中'}`
    return () => { document.title = originalTitle }
  }, [running, mm, ss, mode])

  const R = 54
  const CIRC = 2 * Math.PI * R

  return (
    <GlassCard id="pomodoro" className="p-4 md:p-5">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Timer size={15} className="text-zinc-400" />
          <h2 className="text-[13px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
            番茄钟
          </h2>
        </div>
        <div className="flex rounded-lg bg-zinc-100 dark:bg-zinc-800 p-0.5">
          {WORK_PRESETS.map((m) => (
            <button
              key={m}
              onClick={() => changePhase('work', m)}
              aria-label={`专注 ${m} 分钟`}
              aria-pressed={workMinutes === m}
              className={[
                'px-2 py-1 rounded-md text-xs font-medium transition-colors',
                workMinutes === m
                  ? 'bg-white dark:bg-zinc-700 text-zinc-800 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300',
              ].join(' ')}
            >
              {m}′
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col items-center py-2">
        <div className="relative">
          <svg aria-hidden="true" viewBox="0 0 120 120" className="w-44 h-44 -rotate-90">
            <circle
              cx="60" cy="60" r={R} fill="none" strokeWidth="5"
              className="stroke-zinc-100 dark:stroke-zinc-800"
            />
            <circle
              cx="60" cy="60" r={R} fill="none" strokeWidth="5" strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - progress)}
              className={`motion-safe:transition-[stroke-dashoffset] motion-safe:duration-1000 motion-safe:ease-linear ${mode === 'work' ? 'stroke-claude-500' : 'stroke-emerald-500'}`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
              {mm}:{ss}
            </span>
            <span className={`text-xs font-medium mt-1 ${mode === 'work' ? 'text-claude-500' : 'text-emerald-500'}`}>
              {mode === 'work' ? '专注' : '休息'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-3">
          <button
            onClick={() => changePhase('work')}
            aria-label="重置番茄钟"
            title="重置"
            className="rounded-xl p-2.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <RotateCcw size={15} />
          </button>
          <button
            onClick={handleStart}
            title={running ? '暂停' : '开始'}
            aria-label={running ? '暂停' : '开始'}
            className="rounded-2xl px-6 py-2.5 bg-claude-500 hover:bg-claude-600 text-white shadow-sm shadow-claude-500/20 transition-colors"
          >
            {running ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button
            onClick={() => changePhase(mode === 'work' ? 'break' : 'work')}
            aria-label="跳过当前阶段"
            title="跳过当前阶段"
            className="rounded-xl p-2.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <SkipForward size={15} />
          </button>
        </div>

        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-3" aria-live="polite">
          今日专注 {rounds} 轮 · 休息 {BREAK_MINUTES} 分钟
        </p>
      </div>
    </GlassCard>
  )
}
