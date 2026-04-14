import { useCallback, useEffect, useState } from 'react';
import { useAuthStore } from '../../core/store/authStore.js';
import { useChatStore } from '../chat/store.js';
import { getSocket } from '../chat/socket.js';
import { friendsApi } from './api.js';
import Avatar from './Avatar.jsx';
import ProfileModal from './ProfileModal.jsx';
import AddFriendModal from './AddFriendModal.jsx';

export default function FriendsPage() {
  const me = useAuthStore((s) => s.user);
  const onlineSet = useChatStore((s) => s.onlineUserIds);
  const setOnline = useChatStore((s) => s.setOnline);
  const setUserOnline = useChatStore((s) => s.setUserOnline);

  const [friends, setFriends] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showAdd, setShowAdd] = useState(false);

  const load = useCallback(async () => {
    try {
      const { friends } = await friendsApi.list();
      setFriends(friends);
    } catch {}
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onList = ({ userIds }) => setOnline(userIds);
    const onUpdate = ({ userId, online }) => setUserOnline(userId, online);
    const onAdded = () => load();
    const onRemoved = () => load();
    socket.on('presence:list', onList);
    socket.on('presence:update', onUpdate);
    socket.on('friend:added', onAdded);
    socket.on('friend:removed', onRemoved);
    return () => {
      socket.off('presence:list', onList);
      socket.off('presence:update', onUpdate);
      socket.off('friend:added', onAdded);
      socket.off('friend:removed', onRemoved);
    };
  }, [load, setOnline, setUserOnline]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {me && (
        <button
          onClick={() => setSelected(me)}
          className="flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:ring-slate-700 dark:hover:bg-slate-700"
        >
          <Avatar user={me} size={56} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold text-slate-800 dark:text-slate-100">
              {me.username}
            </div>
            <div className="truncate text-sm text-slate-500 dark:text-slate-400">
              {me.statusMessage || 'Set your status message'}
            </div>
          </div>
        </button>
      )}

      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Friends · {friends.length}
        </h2>
        <button
          onClick={() => setShowAdd(true)}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          + Add
        </button>
      </div>

      <ul className="space-y-1 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
        {friends.map((f) => {
          const online = onlineSet.has(f.id) || f.isOnline;
          return (
            <li key={f.id}>
              <button
                onClick={() => setSelected(f)}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <div className="relative">
                  <Avatar user={f} size={44} />
                  <span
                    className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white dark:ring-slate-800 ${
                      online ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-slate-800 dark:text-slate-100">
                    {f.username}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {f.statusMessage || ''}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
        {friends.length === 0 && (
          <li className="py-8 text-center text-sm text-slate-400">
            Add friends to start chatting.
          </li>
        )}
      </ul>

      {selected && (
        <ProfileModal
          user={selected}
          isMe={selected.id === me?.id}
          onClose={() => setSelected(null)}
          onUpdated={load}
        />
      )}
      {showAdd && (
        <AddFriendModal onClose={() => setShowAdd(false)} onAdded={load} />
      )}
    </div>
  );
}
