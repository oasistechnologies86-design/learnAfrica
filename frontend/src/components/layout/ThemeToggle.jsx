import { useTheme } from '@/context/ThemeContext'
import { Sun, Moon } from 'lucide-react'

export function ThemeToggle({ compact = false, responsive = false, iconOnlyOnMobile = false, iconOnly = false }) {
  const { theme, toggleTheme } = useTheme()

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle theme"
      aria-pressed={theme === 'dark'}
      className={`group flex ${responsive ? 'h-11 min-w-[44px] px-3 lg:min-w-0 lg:px-4' : compact ? 'h-11 min-w-[44px] px-2 relative z-[75]' : 'md:h-9 h-14 px-3'} shrink-0 cursor-pointer items-center justify-center rounded-xl bg-card/75 border border-border/80 shadow-lg shadow-black/5 backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary/10 hover:shadow-primary/10 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      <div className="flex shrink-0 items-center justify-center scale-110 text-muted-foreground transition-colors duration-200 group-hover:text-primary">
        {theme === 'light' ? (
          <Sun className="h-[18px] w-[18px] rotate-0 scale-100 dark:-rotate-90 dark:scale-0" />
        ) : (
          <Moon className="h-[18px] w-[18px] rotate-90 scale-0 dark:rotate-0 dark:scale-100" />
        )}
      </div>

      <span className={`${iconOnly ? 'sr-only' : iconOnlyOnMobile ? 'hidden sm:inline ml-1.5 text-xs lg:ml-2 lg:text-sm' : responsive ? 'ml-1.5 text-xs lg:ml-2 lg:text-sm' : compact ? 'inline ml-1.5 text-xs' : 'ml-2 text-xs sm:text-sm'} font-semibold text-foreground/80 transition-colors duration-200 group-hover:text-primary whitespace-nowrap`}>
        Toggle Theme
      </span>
    </button>
  )
}
