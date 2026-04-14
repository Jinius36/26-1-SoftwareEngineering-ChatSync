import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { useAuthStore } from './core/store/authStore.js';
import AuthGuard from './core/guards/AuthGuard.jsx';
import MainLayout from './core/layout/MainLayout.jsx';
import LoginPage from './features/auth/LoginPage.jsx';
import RegisterPage from './features/auth/RegisterPage.jsx';
import { disconnectSocket } from './features/chat/socket.js';

export default function App() {
  const hydrate = useAuthStore((s) => s.hydrate);
  const status = useAuthStore((s) => s.status);
  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Tear down realtime connection whenever auth goes anon.
  useEffect(() => {
    if (status === 'anon') disconnectSocket();
  }, [status]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/*"
        element={
          <AuthGuard>
            <MainLayout />
          </AuthGuard>
        }
      />
    </Routes>
  );
}
