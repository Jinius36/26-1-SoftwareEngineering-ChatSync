import { useState } from 'react';
import { useAuthStore } from '../../core/store/authStore.js';
import { useThemeStore } from '../../core/store/themeStore.js';
import { apiFetch } from '../../core/api/client.js';

export default function SettingsPage() {
  const { user, logout } = useAuthStore();
  const { theme, setTheme } = useThemeStore();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMessage, setPwMessage] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  async function changePassword(e) {
    e.preventDefault();
    setPwSaving(true);
    setPwMessage('');
    setPwError('');
    try {
      await apiFetch('/auth/me/password', {
        method: 'PATCH',
        body: { currentPassword, newPassword },
      });
      setPwMessage('Password updated.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwError(err.message);
    } finally {
      setPwSaving(false);
    }
  }

  async function deleteAccount(e) {
    e.preventDefault();
    if (!confirm('Delete your account permanently? This cannot be undone.')) return;
    setDeleteError('');
    try {
      await apiFetch('/auth/me', {
        method: 'DELETE',
        body: { password: deletePassword },
      });
      logout();
    } catch (err) {
      setDeleteError(err.message);
    }
  }

  const card = 'rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700';
  const input =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900';

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className={card}>
        <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Account</h1>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <dt className="text-slate-500">Username</dt>
          <dd className="col-span-2 text-slate-800 dark:text-slate-100">{user?.username}</dd>
          <dt className="text-slate-500">Email</dt>
          <dd className="col-span-2 text-slate-800 dark:text-slate-100">{user?.email}</dd>
        </dl>
      </div>

      <div className={card}>
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Theme</h2>
        <div className="mt-3 inline-flex overflow-hidden rounded-lg border border-slate-300 dark:border-slate-600">
          {['light', 'dark'].map((t) => (
            <button
              key={t}
              onClick={() => setTheme(t)}
              className={`px-4 py-2 text-sm ${
                theme === t
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-700 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t === 'light' ? '☀️ Light' : '🌙 Dark'}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={changePassword} className={`${card} space-y-3`}>
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          Change password
        </h2>
        <input
          type="password"
          placeholder="Current password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className={input}
          required
        />
        <input
          type="password"
          placeholder="New password (min 6)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          minLength={6}
          className={input}
          required
        />
        {pwMessage && <p className="text-sm text-emerald-600">{pwMessage}</p>}
        {pwError && <p className="text-sm text-red-600">{pwError}</p>}
        <button
          type="submit"
          disabled={pwSaving}
          className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {pwSaving ? 'Saving…' : 'Update password'}
        </button>
      </form>

      <div className={card}>
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Session</h2>
        <button
          onClick={logout}
          className="mt-3 rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          Log out
        </button>
      </div>

      <form onSubmit={deleteAccount} className={`${card} space-y-3 ring-red-200 dark:ring-red-900`}>
        <h2 className="text-lg font-semibold text-red-700 dark:text-red-400">Delete account</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Your account, friendships, rooms, and messages will be permanently removed.
        </p>
        <input
          type="password"
          placeholder="Confirm with your password"
          value={deletePassword}
          onChange={(e) => setDeletePassword(e.target.value)}
          className={input}
          required
        />
        {deleteError && <p className="text-sm text-red-600">{deleteError}</p>}
        <button
          type="submit"
          className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 font-medium text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
        >
          Delete my account
        </button>
      </form>
    </div>
  );
}
