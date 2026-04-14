import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { chatApi } from './api.js';
import { getSocket } from './socket.js';
import Avatar from '../friends/Avatar.jsx';

function formatRelTime(iso) {
  if (!iso) return '';
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
  const now = new Date();
  const same = d.toDateString() === now.toDateString();
  return same
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString();
}

export default function Lobby() {
  const [friends, setFriends] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);
  const [menuFor, setMenuFor] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const loadRooms = useCallback(async () => {
    const { rooms } = await chatApi.rooms();
    setRooms(rooms);
  }, []);

  useEffect(() => {
    chatApi.friends().then(({ friends }) => setFriends(friends)).catch(() => {});
    loadRooms().catch(() => {});
  }, [loadRooms]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const refresh = () => loadRooms();
    socket.on('room:created', refresh);
    socket.on('message:new', refresh);
    socket.on('room:read', refresh);
    socket.on('room:removed', refresh);
    return () => {
      socket.off('room:created', refresh);
      socket.off('message:new', refresh);
      socket.off('room:read', refresh);
      socket.off('room:removed', refresh);
    };
  }, [loadRooms]);

  function toggle(id) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function createGroup() {
    if (selected.size === 0) return;
    setCreating(true);
    setError('');
    try {
      const { room } = await chatApi.createRoom(groupName, [...selected]);
      setSelected(new Set());
      setGroupName('');
      navigate(`/chat/${room.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  function leave(roomId) {
    if (!confirm('Leave this chat?')) return;
    const socket = getSocket();
    socket?.emit('room:leave', { roomId });
    setMenuFor(null);
  }

  return (
    <div className="mx-auto grid h-full max-w-5xl gap-4 md:grid-cols-[280px_1fr]">
      <aside className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Start a chat
        </h2>
        <ul className="max-h-[40vh] space-y-1 overflow-y-auto md:max-h-[55vh]">
          {friends.map((f) => (
            <li key={f.id}>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-700">
                <input
                  type="checkbox"
                  checked={selected.has(f.id)}
                  onChange={() => toggle(f.id)}
                />
                <Avatar user={f} size={28} />
                <span className="text-sm text-slate-800 dark:text-slate-100">
                  {f.username}
                </span>
              </label>
            </li>
          ))}
          {friends.length === 0 && (
            <li className="text-sm text-slate-400">
              Add friends first (Friends tab).
            </li>
          )}
        </ul>

        <div className="mt-4 space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
          <input
            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm dark:border-slate-600 dark:bg-slate-900"
            placeholder="Group name (optional)"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
          />
          <button
            onClick={createGroup}
            disabled={selected.size === 0 || creating}
            className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {creating
              ? 'Creating…'
              : `Create chat${selected.size > 0 ? ` (${selected.size})` : ''}`}
          </button>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      </aside>

      <section className="rounded-2xl bg-white p-2 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
        <h2 className="mb-1 px-2 pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Rooms
        </h2>
        <ul>
          {rooms.map((r) => (
            <li key={r.id} className="relative">
              <button
                onClick={() => navigate(`/chat/${r.id}`)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setMenuFor(menuFor === r.id ? null : r.id);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                  {r.type === 'GROUP' ? '👥' : r.name?.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                      {r.name}
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {formatRelTime(r.lastAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {r.lastMessage || 'No messages yet'}
                    </span>
                    {r.unread > 0 && (
                      <span className="shrink-0 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {r.unread}
                      </span>
                    )}
                  </div>
                </div>
                <span
                  role="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuFor(menuFor === r.id ? null : r.id);
                  }}
                  className="ml-1 rounded px-2 py-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-600"
                >
                  ⋯
                </span>
              </button>
              {menuFor === r.id && (
                <div className="absolute right-2 top-12 z-10 rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-600 dark:bg-slate-800">
                  <button
                    onClick={() => leave(r.id)}
                    className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    Leave chat
                  </button>
                </div>
              )}
            </li>
          ))}
          {rooms.length === 0 && (
            <li className="py-8 text-center text-sm text-slate-400">
              No rooms yet. Pick friends on the left to start one.
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
