import { Routes, Route, Navigate } from 'react-router-dom';
import Header from './Header.jsx';
import TabBar from './TabBar.jsx';
import { tabs } from '../../config/tabs.config.js';

export default function MainLayout() {
  const defaultPath = tabs[0]?.path ?? '/';
  return (
    <div className="flex h-full flex-col sm:flex-row">
      <div className="flex h-full flex-1 flex-col">
        <Header />
        <main className="flex-1 overflow-y-auto px-4 pb-20 pt-4 sm:pb-4">
          <Routes>
            {tabs.map((tab) => (
              <Route key={tab.path} path={tab.path} element={<tab.component />} />
            ))}
            <Route path="*" element={<Navigate to={defaultPath} replace />} />
          </Routes>
        </main>
      </div>
      <TabBar />
    </div>
  );
}
