import { apiFetch } from '../../core/api/client.js';

export const friendsApi = {
  list: () => apiFetch('/friends'),
  search: (q) => apiFetch(`/friends/search?q=${encodeURIComponent(q)}`),
  add: (friendId) => apiFetch('/friends', { method: 'POST', body: { friendId } }),
  remove: (friendId) => apiFetch(`/friends/${friendId}`, { method: 'DELETE' }),
  updateProfile: (body) =>
    apiFetch('/auth/me/profile', { method: 'PATCH', body }),
};
