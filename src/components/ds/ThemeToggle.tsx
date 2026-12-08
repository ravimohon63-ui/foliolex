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
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to Warm Vellum light theme' : 'Switch to Nocturnal dark theme'}
      aria-pressed={isDark}
      title={isDark ? 'Warm Vellum (Light)' : 'Nocturnal Study (Dark)'}
      className={`ds-pill-button ${compact ? 'px-3' : 'px-4'} ${className}`.trim()}
    >
      {isDark ? (
        <Sun className="h-4 w-4 text-[var(--orange-ink)]" aria-hidden="true" strokeWidth={2} />
      ) : (
        <Moon className="h-4 w-4 text-[var(--ink-2)]" aria-hidden="true" strokeWidth={2} />
      )}
      {!compact && <span>{isDark ? 'Nocturnal' : 'Vellum'}</span>}
    </button>
  );
}
