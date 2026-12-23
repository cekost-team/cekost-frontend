import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const THEME_KEY = 'cekost_theme_v2'

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light'
  const stored = window.localStorage.getItem(THEME_KEY)
  if (stored === 'dark' || stored === 'light') return stored
  // Default selalu terang; gelap hanya bila pengguna memilihnya sendiri.
  return 'light'
}

export default function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState(getInitialTheme)
  const isDark = theme === 'dark'

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', isDark)
    try {
      window.localStorage.setItem(THEME_KEY, theme)
    } catch {
      // localStorage bisa diblokir; abaikan.
    }
  }, [theme, isDark])

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      title={isDark ? 'Mode terang' : 'Mode gelap'}
      className={`min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 p-2 rounded-xl text-muted hover:bg-surface-container-high hover:text-ink transition-colors flex items-center justify-center cursor-pointer ${className}`}
    >
      {isDark ? (
        <Sun className="w-[22px] h-[22px]" aria-hidden="true" />
      ) : (
        <Moon className="w-[22px] h-[22px]" aria-hidden="true" />
      )}
    </button>
  )
}
