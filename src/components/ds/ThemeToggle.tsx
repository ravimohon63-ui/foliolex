import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';

interface ThemeToggleProps {
  className?: string;
  compact?: boolean;
}

export function ThemeToggle({ className = '', compact = false }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        toggleTheme({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
      }}
      aria-label={
        compact
          ? isDark
            ? 'Switch to Day press light theme'
            : 'Switch to Night press dark theme'
          : isDark
            ? 'Night press — switch to Day press light theme'
            : 'Day press — switch to Night press dark theme'
      }
      aria-pressed={isDark}
      title={isDark ? 'Night press (Dark)' : 'Day press (Light)'}
      className={`ds-pill-button ${compact ? 'px-3' : 'px-4'} ${className}`.trim()}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[var(--plate-ink)]" aria-hidden="true" strokeWidth={1.75} />
      ) : (
        <Moon className="h-4 w-4 text-[var(--ink-2)]" aria-hidden="true" strokeWidth={1.75} />
      )}
      {!compact && <span>{isDark ? 'Night press' : 'Day press'}</span>}
    </button>
  );
}
