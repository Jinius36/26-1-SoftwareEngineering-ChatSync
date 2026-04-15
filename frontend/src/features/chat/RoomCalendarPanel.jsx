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

function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export default function RoomCalendarPanel({
  events,
  loading,
  error,
  onCreate,
  onUpdate,
  onDelete,
  notice,
  mobile = false,
  onCloseMobile,
}) {
  const me = useAuthStore((s) => s.user);
  const [editingEvent, setEditingEvent] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState('upcoming');

  const filteredEvents = useMemo(() => {
    const today = startOfToday().getTime();
    if (filter === 'all') return events;
    if (filter === 'past') {
      return events.filter((event) => new Date(event.endAt).getTime() < today);
    }
    return events.filter((event) => new Date(event.endAt).getTime() >= today);
  }, [events, filter]);

  const groups = useMemo(() => {
    const map = new Map();
    for (const event of filteredEvents) {
      const key = groupKey(event);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(event);
    }
    return [...map.entries()];
  }, [filteredEvents]);

  const upcoming = useMemo(() => {
    const now = Date.now();
    return events.find((event) => new Date(event.endAt).getTime() >= now) || null;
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
          <div className="flex items-center gap-2">
            {mobile && (
              <button
                onClick={onCloseMobile}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700 md:hidden"
              >
                Close
              </button>
            )}
            <button
              onClick={() => setShowCreate(true)}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              New event
            </button>
          </div>
        </div>

        {notice && (
          <div
            className={`rounded-xl px-3 py-2 text-sm ${
              notice.type === 'error'
                ? 'border border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300'
                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300'
            }`}
          >
            {notice.message}
          </div>
        )}

        {upcoming && !loading && !error && (
          <div className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900 ring-1 ring-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-100 dark:ring-indigo-900/60">
            <div className="text-xs font-semibold uppercase tracking-wide text-indigo-500 dark:text-indigo-300">
              Next up
            </div>
            <div className="mt-1 font-medium">{upcoming.title}</div>
            <div className="mt-1 text-xs text-indigo-700 dark:text-indigo-200">
              {formatEventRange(upcoming)}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilter('upcoming')}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              filter === 'upcoming'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600'
            }`}
          >
            Upcoming
          </button>
          <button
            onClick={() => setFilter('all')}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              filter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setFilter('past')}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              filter === 'past'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600'
            }`}
          >
            Past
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
            {filter === 'all'
              ? 'No events yet. Add one to start planning in this room.'
              : `No ${filter} events right now.`}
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
