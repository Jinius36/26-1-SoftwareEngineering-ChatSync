import { useEffect, useState } from 'react';
import { friendsApi } from './api.js';
import Avatar from './Avatar.jsx';

export default function AddFriendModal({ onClose, onAdded }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const { users } = await friendsApi.search(q.trim());
        setResults(users);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  async function add(user) {
    try {
      await friendsApi.add(user.id);
      setResults((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, isFriend: true } : u))
      );
      onAdded?.();
    } catch {}
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          Add friend
        </h2>
        <input
          autoFocus
          className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
          placeholder="Search by username or email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto">
          {loading && <li className="text-sm text-slate-400">Searching…</li>}
          {!loading && q && results.length === 0 && (
            <li className="text-sm text-slate-400">No users found.</li>
          )}
          {results.map((u) => (
            <li
              key={u.id}
              className="flex items-center gap-3 rounded-lg p-2 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <Avatar user={u} size={36} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                  {u.username}
                </div>
                <div className="truncate text-xs text-slate-500">{u.email}</div>
              </div>
              {u.isFriend ? (
                <span className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-500 dark:bg-slate-700">
                  Added
                </span>
              ) : (
                <button
                  onClick={() => add(u)}
                  className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Add
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4 text-right">
          <button
            onClick={onClose}
            className="rounded-lg px-3 py-1 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
