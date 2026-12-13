import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/lib/theme';

export interface ThemeModeToggleProps {
  className?: string;
}

export function ThemeModeToggle({ className = '' }: ThemeModeToggleProps) {
  const { theme, setTheme } = useTheme();
  const isLight = theme === 'light';

  return (
    <div
      role="group"
      aria-label="Chế độ giao diện"
      className={`inline-flex items-center rounded-full border p-0.5 transition-colors ${
        isLight
          ? 'border-[#cbd5e1] bg-[#e2e8f0]'
          : 'border-[#242e42] bg-[#171d29]'
      } ${className}`.trim()}
    >
      <button
        type="button"
        onClick={() => setTheme('light')}
        aria-pressed={isLight}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-all duration-150 ${
          isLight
            ? 'border border-[#84cc16] bg-white font-bold text-[#090b10] shadow-xs'
            : 'border border-transparent font-medium text-[#94a3b8] hover:text-[#f8fafc]'
        }`}
      >
        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Sáng</span>
      </button>

      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-pressed={!isLight}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-all duration-150 ${
          !isLight
            ? 'border border-[#a3e635] bg-[#a3e635] font-bold text-[#090b10] shadow-xs'
            : 'border border-transparent font-medium text-[#475569] hover:text-[#0f172a]'
        }`}
      >
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Tối</span>
      </button>
    </div>
  );
}
