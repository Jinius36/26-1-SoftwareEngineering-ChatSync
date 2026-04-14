import { NavLink, useLocation } from 'react-router-dom';
import { tabs } from '../../config/tabs.config.js';

export default function TabBar() {
  const location = useLocation();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 sm:static sm:inset-auto sm:h-full sm:w-56 sm:flex-col sm:border-r sm:border-t-0"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {tabs.map((tab) => {
        const base = tab.path.replace('/*', '') || '/';
        const active =
          base === '/' ? location.pathname === '/' : location.pathname.startsWith(base);
        return (
          <NavLink
            key={tab.path}
            to={base}
            className={`flex flex-1 flex-col items-center justify-center gap-1 py-2 text-xs transition sm:flex-none sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-3 sm:text-sm ${
              active
                ? 'text-indigo-600 sm:bg-indigo-50 dark:sm:bg-indigo-950/40'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <span className="text-lg sm:text-base">{tab.icon}</span>
            <span>{tab.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
