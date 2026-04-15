import { useEffect, useState } from 'react';

function toInputValue(iso, allDay) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  if (allDay) return date.toISOString().slice(0, 10);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function toPayloadDate(value, allDay, isEnd = false) {
  if (!value) return '';
  if (allDay) {
    return new Date(`${value}T${isEnd ? '23:59:59.999' : '00:00:00.000'}Z`).toISOString();
  }
  return new Date(value).toISOString();
}

export default function EventFormModal({ initialEvent, onClose, onSubmit }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const nextAllDay = !!initialEvent?.allDay;
    setTitle(initialEvent?.title || '');
    setDescription(initialEvent?.description || '');
    setAllDay(nextAllDay);
    setStartAt(toInputValue(initialEvent?.startAt, nextAllDay));
    setEndAt(toInputValue(initialEvent?.endAt, nextAllDay));
  }, [initialEvent]);

  useEffect(() => {
    setError('');
  }, [title, description, allDay, startAt, endAt]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const nextTitle = title.trim();
    const nextDescription = description.trim();
    const payload = {
      title: nextTitle,
      description: nextDescription,
      allDay,
      startAt: toPayloadDate(startAt, allDay, false),
      endAt: toPayloadDate(endAt, allDay, true),
    };

    if (!nextTitle) {
      setError('Title is required.');
      return;
    }
    if (!payload.startAt || !payload.endAt) {
      setError('Start and end time are required.');
      return;
    }
    if (new Date(payload.startAt).getTime() > new Date(payload.endAt).getTime()) {
      setError('Start time must be before end time.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit(payload);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-800"
      >
        <div>
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
            {initialEvent ? 'Edit event' : 'New event'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Share a room schedule with everyone in this chat.
          </p>
        </div>

        <label className="block space-y-1">
          <span className="text-sm text-slate-600 dark:text-slate-300">Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-900"
            required
          />
        </label>

        <label className="block space-y-1">
          <span className="text-sm text-slate-600 dark:text-slate-300">Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-900"
          />
        </label>

        <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => {
              const nextAllDay = e.target.checked;
              setAllDay(nextAllDay);
              setStartAt((current) => {
                if (!current) return '';
                if (nextAllDay) return current.slice(0, 10);
                return `${current}T09:00`;
              });
              setEndAt((current) => {
                if (!current) return '';
                if (nextAllDay) return current.slice(0, 10);
                return `${current}T10:00`;
              });
            }}
          />
          All-day event
        </label>

        {!allDay && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Times use your local timezone.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-sm text-slate-600 dark:text-slate-300">Start</span>
            <input
              type={allDay ? 'date' : 'datetime-local'}
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-900"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm text-slate-600 dark:text-slate-300">End</span>
            <input
              type={allDay ? 'date' : 'datetime-local'}
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-900"
              required
            />
          </label>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : initialEvent ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </div>
  );
}
