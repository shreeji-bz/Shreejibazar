import { Menu, Sun, Moon } from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useThemeStore } from '../store/themeStore';

export const TopBar = ({ title }: { title: string }) => {
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const setSidebarOpen = useAppStore((s) => s.setSidebarOpen);
  const isDark = useThemeStore((s) => s.isDark);
  const toggleTheme = useThemeStore((s) => s.toggle);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center border-b border-border bg-background-secondary px-3 sm:h-16 sm:px-6">
      <button aria-label="Toggle navigation menu" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)} className="inline-flex items-center justify-center rounded-lg p-2 text-text-secondary hover:bg-card-secondary">
        <Menu size={20} />
      </button>
      <h2 className="ml-2 truncate text-base font-semibold text-text-primary sm:ml-4 sm:text-lg">{title}</h2>
      <div className="ml-auto">
        <button
          onClick={toggleTheme}
          aria-label="Toggle dark mode"
          className="inline-flex items-center justify-center rounded-lg p-2 text-text-secondary transition-colors hover:bg-card-secondary hover:text-text-primary"
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  );
};
