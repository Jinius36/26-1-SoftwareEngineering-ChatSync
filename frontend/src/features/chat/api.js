import { apiFetch } from '../../core/api/client.js';

export const chatApi = {
  rooms: () => apiFetch('/chat/rooms'),
  room: (roomId) => apiFetch(`/chat/rooms/${roomId}`),
  createRoom: (name, participantIds) =>
    apiFetch('/chat/rooms', { method: 'POST', body: { name, participantIds } }),
  messages: (roomId) => apiFetch(`/chat/rooms/${roomId}/messages`),
  participants: (roomId) => apiFetch(`/chat/rooms/${roomId}/participants`),
  invite: (roomId, userIds) =>
    apiFetch(`/chat/rooms/${roomId}/invite`, { method: 'POST', body: { userIds } }),
  friends: () => apiFetch('/friends'),
};
