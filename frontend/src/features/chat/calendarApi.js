import { apiFetch } from '../../core/api/client.js';

export const calendarApi = {
  list: (roomId) => apiFetch(`/calendar/rooms/${roomId}/events`),
  create: (roomId, body) =>
    apiFetch(`/calendar/rooms/${roomId}/events`, { method: 'POST', body }),
  update: (eventId, body) =>
    apiFetch(`/calendar/events/${eventId}`, { method: 'PATCH', body }),
  remove: (eventId) => apiFetch(`/calendar/events/${eventId}`, { method: 'DELETE' }),
};
