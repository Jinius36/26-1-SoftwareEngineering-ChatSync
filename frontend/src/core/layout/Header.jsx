import { useAuthStore } from '../store/authStore.js';
import { useThemeStore } from '../store/themeStore.js';

export default function Header() {
  const user = useAuthStore((s) => s.user);
  const { theme, toggle } = useThemeStore();
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex items-center gap-2">
        <div className="h-8 w-8 rounded-lg bg-indigo-600" />
        <span className="font-semibold text-slate-800 dark:text-slate-100">App Shell</span>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={toggle}
          title="Toggle theme"
          className="rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
        {user && (
          <div className="flex items-center gap-2 text-sm">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt=""
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700">
                {user.username.slice(0, 1).toUpperCase()}
              </div>
            )}
            <span className="hidden text-slate-700 dark:text-slate-200 sm:inline">
              {user.username}
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
