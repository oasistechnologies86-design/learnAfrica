import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { publicFetch, safeJson } from '../lib/api'

const ThemeContext = createContext()

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('theme')
      if (stored === 'light' || stored === 'dark') return stored
      return 'light'
    }
    return 'light'
  })
  const [christmasMode, setChristmasMode] = useState(false)

  const refreshChristmasMode = useCallback(async () => {
    try {
      const response = await publicFetch('/api/platform/christmas-mode', {
        cache: 'no-store',
      })
      const data = await safeJson(response)
      setChristmasMode(data.enabled === true)
    } catch {
      // Fail closed: a missing or unavailable seasonal setting never blocks
      // the app and never enables decorations unexpectedly.
      setChristmasMode(false)
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.remove('light', 'dark')
    root.classList.add(theme)
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    refreshChristmasMode()
    const interval = window.setInterval(refreshChristmasMode, 60000)
    const onModeChanged = () => refreshChristmasMode()
    window.addEventListener('learnafrica:christmas-mode-changed', onModeChanged)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('learnafrica:christmas-mode-changed', onModeChanged)
    }
  }, [refreshChristmasMode])

  useEffect(() => {
    document.documentElement.classList.toggle('christmas-mode', christmasMode)
  }, [christmasMode])

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light')
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme, christmasMode, refreshChristmasMode }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
