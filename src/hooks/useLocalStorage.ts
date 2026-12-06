import { useState, useCallback, useEffect, useRef } from 'react'
import {
  DATA_CHANGED_EVENT, LOCAL_UPDATED_AT_KEY, STORAGE_EVENT, readStoredValue, readTimestamp,
} from '../lib/dashboardSnapshot'

export { DATA_CHANGED_EVENT, LOCAL_UPDATED_AT_KEY }

export function useLocalStorage<T>(key: string, initialValue: T, { sync = true } = {}) {
  const initialRef = useRef(initialValue)
  const [storedValue, setStoredValue] = useState<T>(() => readStoredValue(key, initialRef.current))

  useEffect(() => {
    const refresh = () => setStoredValue(readStoredValue(key, initialRef.current))
    const onLocalChange = (e: Event) => {
      if ((e as CustomEvent<{ key: string }>).detail?.key === key) refresh()
    }
    const onOtherTabChange = (e: StorageEvent) => {
      if (e.storageArea === localStorage && (e.key === key || e.key === null)) refresh()
    }
    window.addEventListener(STORAGE_EVENT, onLocalChange)
    window.addEventListener('storage', onOtherTabChange)
    return () => {
      window.removeEventListener(STORAGE_EVENT, onLocalChange)
      window.removeEventListener('storage', onOtherTabChange)
    }
  }, [key])

  const setValue = useCallback((value: T | ((val: T) => T)) => {
    try {
      // Read the newest value in case another component or browser tab updated the same key.
      const next = value instanceof Function ? value(readStoredValue(key, initialRef.current)) : value
      const bytes = JSON.stringify(next)
      if (localStorage.getItem(key) === bytes) return
      localStorage.setItem(key, bytes)
      if (sync) {
        try {
          localStorage.setItem(LOCAL_UPDATED_AT_KEY, String(Math.max(Date.now(), readTimestamp() + 1)))
        } catch {
          // A full quota can prevent metadata writes even when data itself was saved.
        }
      }
      setStoredValue(next)
      window.dispatchEvent(new CustomEvent(STORAGE_EVENT, { detail: { key } }))
      if (sync) window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: { key } }))
    } catch {
      // Keep the last saved value visible if browser storage is unavailable.
    }
  }, [key, sync])

  return [storedValue, setValue] as const
}
