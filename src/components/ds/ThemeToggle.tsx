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
      aria-label={isDark ? 'Switch to light Warm Print theme' : 'Switch to dark Warm Ink theme'}
      aria-pressed={isDark}
      title={isDark ? 'Warm Print (Light)' : 'Warm Ink (Dark)'}
      className={`ds-pill-button min-h-[38px] ${compact ? 'px-3' : 'px-3.5'} py-1.5 text-[12px] ${className}`.trim()}
    >
      {isDark ? (
        <Sun className="h-3.5 w-3.5 text-[var(--orange)]" aria-hidden="true" strokeWidth={2.2} />
      ) : (
        <Moon className="h-3.5 w-3.5" aria-hidden="true" strokeWidth={2.2} />
      )}
      {!compact && <span>{isDark ? 'Warm Ink' : 'Warm Print'}</span>}
    </button>
  );
}
