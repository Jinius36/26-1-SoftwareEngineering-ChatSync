import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../core/store/authStore.js';
import { friendsApi } from './api.js';
import { chatApi } from '../chat/api.js';
import Avatar from './Avatar.jsx';

function isValidAvatarUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function ProfileModal({ user, isMe, onClose, onUpdated }) {
  const [editing, setEditing] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');
  const [statusMessage, setStatusMessage] = useState(user.statusMessage || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const setMe = useAuthStore((s) => s.setUser);
  const navigate = useNavigate();

  async function save() {
    const nextAvatarUrl = avatarUrl.trim();
    const nextStatusMessage = statusMessage.trim();

    if (!isValidAvatarUrl(nextAvatarUrl)) {
      setError('Avatar URL must start with http:// or https://');
      return;
    }
    if (nextStatusMessage.length > 80) {
      setError('Status message must be 80 characters or less');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const { user: updated } = await friendsApi.updateProfile({
        avatarUrl: nextAvatarUrl,
        statusMessage: nextStatusMessage,
      });
      setMe(updated);
      onUpdated?.(updated);
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function startDm() {
    const { room } = await chatApi.createRoom('', [user.id]);
    onClose();
    navigate(`/chat/${room.id}`);
  }

  async function unfriend() {
    if (!confirm(`Remove ${user.username} from friends?`)) return;
    await friendsApi.remove(user.id);
    onClose();
    onUpdated?.();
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
        <div className="flex flex-col items-center gap-3">
          <Avatar user={editing ? { ...user, avatarUrl } : user} size={96} />
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
            {user.username}
          </h2>
          {!editing && (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {user.statusMessage || (isMe ? 'Set your status message' : 'No status message')}
            </p>
          )}
          {user.email && <p className="text-xs text-slate-400">{user.email}</p>}
        </div>

        {editing && (
          <div className="mt-4 space-y-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Avatar URL</span>
              <input
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://example.com/avatar.png"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">Status message</span>
              <input
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                value={statusMessage}
                onChange={(e) => setStatusMessage(e.target.value)}
                maxLength={80}
              />
            </label>
            {error && <p className="text-sm text-red-600">{error}</p>}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2">
          {isMe ? (
            editing ? (
              <>
                <button
                  onClick={save}
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
                <button
                  onClick={() => setEditing(false)}
                  className="rounded-lg border border-slate-300 py-2 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                onClick={() => setEditing(true)}
                className="rounded-lg bg-indigo-600 py-2 font-medium text-white hover:bg-indigo-700"
              >
                Edit profile
              </button>
            )
          ) : (
            <>
              <button
                onClick={startDm}
                className="rounded-lg bg-indigo-600 py-2 font-medium text-white hover:bg-indigo-700"
              >
                1:1 Chat
              </button>
              <button
                onClick={unfriend}
                className="rounded-lg border border-red-200 bg-red-50 py-2 text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
              >
                Remove friend
              </button>
            </>
          )}
          <button
            onClick={onClose}
            className="rounded-lg py-2 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
