import { calendarDay } from '../hooks/useCalendarDay'

export const WORK_PRESETS = [25, 45, 60] as const
export const BREAK_MINUTES = 5
export const POMODORO_KEY = 'pomodoro-timer-v1'

type WorkMinutes = typeof WORK_PRESETS[number]
type Phase = 'work' | 'break'

export interface PomodoroState {
  workMinutes: WorkMinutes
  mode: Phase
  remainingMs: number
  deadline: number | null
  completedOn: string
  completedCount: number
}

export const INITIAL_TIMER: PomodoroState = {
  workMinutes: 25,
  mode: 'work',
  remainingMs: 25 * 60_000,
  deadline: null,
  completedOn: '',
  completedCount: 0,
}

export function phaseDuration(mode: Phase, workMinutes: WorkMinutes) {
  return (mode === 'work' ? workMinutes : BREAK_MINUTES) * 60_000
}

export function startPhase(state: PomodoroState, mode: Phase, workMinutes = state.workMinutes): PomodoroState {
  return { ...state, workMinutes, mode, deadline: null, remainingMs: phaseDuration(mode, workMinutes) }
}

export function finishPhase(state: PomodoroState): PomodoroState {
  const next = startPhase(state, state.mode === 'work' ? 'break' : 'work')
  if (state.mode === 'break' || state.deadline === null) return next

  const day = calendarDay(new Date(state.deadline))
  return {
    ...next,
    completedOn: day,
    completedCount: state.completedOn === day ? state.completedCount + 1 : 1,
  }
}

export function remainingTime(state: PomodoroState, now: number): number {
  return state.deadline === null
    ? state.remainingMs
    : Math.max(0, Math.min(state.deadline - now, state.remainingMs))
}

export function parsePomodoro(raw: string | null): PomodoroState {
  if (!raw) return INITIAL_TIMER
  try {
    const saved = JSON.parse(raw) as Partial<PomodoroState>
    const { workMinutes, mode, deadline, remainingMs, completedOn, completedCount } = saved
    if (
      workMinutes === undefined || !WORK_PRESETS.includes(workMinutes) ||
      (mode !== 'work' && mode !== 'break') ||
      (deadline !== null && (typeof deadline !== 'number' || !Number.isFinite(deadline) || deadline <= 0 || deadline > 8.64e15)) ||
      typeof remainingMs !== 'number' || !Number.isFinite(remainingMs) ||
      remainingMs <= 0 || remainingMs > phaseDuration(mode, workMinutes) ||
      typeof completedOn !== 'string' ||
      (completedOn !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(completedOn)) ||
      typeof completedCount !== 'number' || !Number.isSafeInteger(completedCount) || completedCount < 0
    ) return INITIAL_TIMER

    return { workMinutes, mode, deadline, remainingMs, completedOn, completedCount }
  } catch {
    return INITIAL_TIMER
  }
}
