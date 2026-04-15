import { useMemo, useState } from 'react';
import { useAuthStore } from '../../core/store/authStore.js';
import Avatar from '../friends/Avatar.jsx';
import EventFormModal from './EventFormModal.jsx';

function formatEventRange(event) {
  const start = new Date(event.startAt);
  const end = new Date(event.endAt);
  if (event.allDay) {
    const sameDay = start.toDateString() === end.toDateString();
    return sameDay
      ? start.toLocaleDateString()
      : `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`;
  }

  const sameDay = start.toDateString() === end.toDateString();
  if (sameDay) {
    return `${start.toLocaleDateString()} ${start.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })} - ${end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return `${start.toLocaleString()} - ${end.toLocaleString()}`;
}

function groupKey(event) {
  return new Date(event.startAt).toISOString().slice(0, 10);
}

export default function RoomCalendarPanel({
  events,
  loading,
  error,
  onCreate,
  onUpdate,
  onDelete,
}) {
  const me = useAuthStore((s) => s.user);
  const [editingEvent, setEditingEvent] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const groups = useMemo(() => {
    const map = new Map();
    for (const event of events) {
      const key = groupKey(event);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(event);
    }
    return [...map.entries()];
  }, [events]);

  async function removeEvent(eventId) {
    if (!confirm('Delete this event?')) return;
    setBusyId(eventId);
    try {
      await onDelete(eventId);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Calendar
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Shared events for this room.
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            New event
          </button>
        </div>

        {loading && (
          <div className="rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-400 dark:bg-slate-900/50">
            Loading events...
          </div>
        )}
        {!loading && error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </div>
        )}
        {!loading && !error && groups.length === 0 && (
          <div className="rounded-xl bg-slate-50 px-3 py-6 text-center text-sm text-slate-400 dark:bg-slate-900/50">
            No events yet. Add one to start planning in this room.
          </div>
        )}

        {!loading &&
          !error &&
          groups.map(([date, items]) => (
            <section key={date} className="space-y-2">
              <div className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                {new Date(`${date}T00:00:00Z`).toLocaleDateString()}
              </div>
              {items.map((event) => {
                const canEdit = event.createdBy === me?.id;
                return (
                  <article
                    key={event.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 dark:text-slate-100">
                          {event.title}
                        </div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {formatEventRange(event)}
                        </div>
                      </div>
                      {canEdit && (
                        <div className="flex shrink-0 gap-2">
                          <button
                            onClick={() => setEditingEvent(event)}
                            className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => removeEvent(event.id)}
                            disabled={busyId === event.id}
                            className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>

                    {event.description && (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
                        {event.description}
                      </p>
                    )}

                    <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <Avatar user={event.creator} size={24} />
                      <span>{event.creator.username}</span>
                    </div>
                  </article>
                );
              })}
            </section>
          ))}
      </div>

      {showCreate && (
        <EventFormModal onClose={() => setShowCreate(false)} onSubmit={onCreate} />
      )}
      {editingEvent && (
        <EventFormModal
          initialEvent={editingEvent}
          onClose={() => setEditingEvent(null)}
          onSubmit={(payload) => onUpdate(editingEvent.id, payload)}
        />
      )}
    </>
  );
}
