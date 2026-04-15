import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../core/store/authStore.js';
import { useChatStore } from './store.js';
import { chatApi } from './api.js';
import { calendarApi } from './calendarApi.js';
import { getSocket } from './socket.js';
import Avatar from '../friends/Avatar.jsx';
import RoomCalendarPanel from './RoomCalendarPanel.jsx';

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function sameMinute(a, b) {
  const da = new Date(a).getTime();
  const db = new Date(b).getTime();
  return Math.abs(da - db) < 60_000;
}

function sortEvents(items) {
  return [...items].sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
}

export default function Room() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.user);
  const onlineSet = useChatStore((s) => s.onlineUserIds);

  const [messages, setMessages] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [reads, setReads] = useState({});
  const [text, setText] = useState('');
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarTab, setSidebarTab] = useState('members');
  const [roomName, setRoomName] = useState('');
  const [events, setEvents] = useState([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState('');
  const [calendarNotice, setCalendarNotice] = useState(null);
  const scrollRef = useRef(null);

  const loadParticipants = useCallback(async () => {
    try {
      const { participants } = await chatApi.participants(roomId);
      setParticipants(participants);
    } catch {}
  }, [roomId]);

  const loadEvents = useCallback(async () => {
    setEventsLoading(true);
    setEventsError('');
    try {
      const { events } = await calendarApi.list(roomId);
      setEvents(sortEvents(events));
    } catch (err) {
      setEventsError(err.message);
    } finally {
      setEventsLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [msgRes, partRes, roomRes] = await Promise.all([
          chatApi.messages(roomId),
          chatApi.participants(roomId),
          chatApi.room(roomId),
        ]);
        if (cancelled) return;
        setMessages(msgRes.messages);
        setParticipants(partRes.participants);
        setReads(Object.fromEntries(msgRes.reads.map((r) => [r.userId, r.lastReadAt])));
        setRoomName(roomRes.room?.name || 'Room');
        getSocket()?.emit('room:read', { roomId });
      } catch {
        if (!cancelled) navigate('/chat', { replace: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [roomId, navigate]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (!calendarNotice) return undefined;
    const timer = setTimeout(() => setCalendarNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [calendarNotice]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onMessage = (m) => {
      if (m.roomId === roomId) {
        setMessages((prev) => [...prev, m]);
        if (m.senderId && m.senderId !== me?.id) {
          socket.emit('room:read', { roomId });
        }
      }
    };
    const onRead = ({ roomId: rid, userId, lastReadAt }) => {
      if (rid === roomId) {
        setReads((prev) => ({ ...prev, [userId]: lastReadAt }));
      }
    };
    const onPartChange = ({ roomId: rid }) => {
      if (rid === roomId) loadParticipants();
    };
    const onRemoved = ({ roomId: rid }) => {
      if (rid === roomId) navigate('/chat', { replace: true });
    };
    const onEventCreated = ({ event }) => {
      if (event.roomId === roomId) {
        setEvents((prev) => sortEvents([...prev, event]));
      }
    };
    const onEventUpdated = ({ event }) => {
      if (event.roomId === roomId) {
        setEvents((prev) => sortEvents(prev.map((item) => (item.id === event.id ? event : item))));
      }
    };
    const onEventDeleted = ({ roomId: rid, eventId }) => {
      if (rid === roomId) {
        setEvents((prev) => prev.filter((item) => item.id !== eventId));
      }
    };

    socket.on('message:new', onMessage);
    socket.on('room:read', onRead);
    socket.on('room:participants-changed', onPartChange);
    socket.on('room:removed', onRemoved);
    socket.on('calendar:event-created', onEventCreated);
    socket.on('calendar:event-updated', onEventUpdated);
    socket.on('calendar:event-deleted', onEventDeleted);
    return () => {
      socket.off('message:new', onMessage);
      socket.off('room:read', onRead);
      socket.off('room:participants-changed', onPartChange);
      socket.off('room:removed', onRemoved);
      socket.off('calendar:event-created', onEventCreated);
      socket.off('calendar:event-updated', onEventUpdated);
      socket.off('calendar:event-deleted', onEventDeleted);
    };
  }, [roomId, navigate, loadParticipants, me?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  function unreadCountFor(msg) {
    if (msg.type === 'SYSTEM' || !msg.senderId) return 0;
    let count = 0;
    for (const p of participants) {
      if (p.id === msg.senderId) continue;
      const lr = reads[p.id] || '1970-01-01T00:00:00.000Z';
      if (new Date(lr).getTime() < new Date(msg.createdAt).getTime()) count++;
    }
    return count;
  }

  const rendered = useMemo(() => {
    return messages.map((m, i) => {
      const prev = messages[i - 1];
      const grouped =
        prev &&
        prev.type === 'TEXT' &&
        m.type === 'TEXT' &&
        prev.senderId === m.senderId &&
        sameMinute(prev.createdAt, m.createdAt);
      const next = messages[i + 1];
      const lastInGroup =
        !next ||
        next.type !== 'TEXT' ||
        next.senderId !== m.senderId ||
        !sameMinute(next.createdAt, m.createdAt);
      return { ...m, grouped, lastInGroup };
    });
  }, [messages]);

  function send(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    getSocket()?.emit('message:send', { roomId, content: trimmed });
    setText('');
  }

  function leave() {
    if (!confirm('Leave this room?')) return;
    getSocket()?.emit('room:leave', { roomId });
  }

  async function createEvent(payload) {
    try {
      await calendarApi.create(roomId, payload);
      setCalendarNotice({ type: 'success', message: 'Event created.' });
    } catch (err) {
      setCalendarNotice({ type: 'error', message: err.message });
      throw err;
    }
  }

  async function updateEvent(eventId, payload) {
    try {
      await calendarApi.update(eventId, payload);
      setCalendarNotice({ type: 'success', message: 'Event updated.' });
    } catch (err) {
      setCalendarNotice({ type: 'error', message: err.message });
      throw err;
    }
  }

  async function deleteEvent(eventId) {
    try {
      await calendarApi.remove(eventId);
      setCalendarNotice({ type: 'success', message: 'Event deleted.' });
    } catch (err) {
      setCalendarNotice({ type: 'error', message: err.message });
      throw err;
    }
  }

  return (
    <div className="mx-auto flex h-full max-w-5xl gap-4">
      <div className="flex min-w-0 flex-1 flex-col rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
        <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <div className="min-w-0">
            <button
              onClick={() => navigate('/chat')}
              className="text-xs text-indigo-600 hover:underline"
            >
              Back to rooms
            </button>
            <h1 className="truncate text-base font-semibold text-slate-800 dark:text-slate-100">
              {roomName}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {participants.length} members
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setShowSidebar((visible) => (sidebarTab === 'members' ? !visible : true));
                setSidebarTab('members');
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {showSidebar && sidebarTab === 'members' ? 'Hide members' : 'Members'}
            </button>
            <button
              onClick={() => {
                setShowSidebar((visible) => (sidebarTab === 'calendar' ? !visible : true));
                setSidebarTab('calendar');
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {showSidebar && sidebarTab === 'calendar' ? 'Hide calendar' : 'Calendar'}
            </button>
            <button
              onClick={leave}
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
            >
              Leave
            </button>
          </div>
        </header>

        <div
          ref={scrollRef}
          className="flex-1 space-y-1 overflow-y-auto bg-amber-50/40 px-3 py-3 dark:bg-slate-900/40"
        >
          {rendered.map((m) => {
            if (m.type === 'SYSTEM') {
              return (
                <div key={m.id} className="my-2 text-center">
                  <span className="rounded-full bg-slate-200/60 px-3 py-1 text-xs text-slate-500 dark:bg-slate-700/60 dark:text-slate-300">
                    {m.content}
                  </span>
                </div>
              );
            }
            const mine = m.senderId === me?.id;
            const unread = unreadCountFor(m);
            return (
              <div
                key={m.id}
                className={`flex items-end gap-2 ${
                  mine ? 'justify-end' : 'justify-start'
                } ${m.grouped ? 'mt-0.5' : 'mt-2'}`}
              >
                {!mine && (
                  <div className="w-8 shrink-0">
                    {!m.grouped && <Avatar user={m.sender} size={32} />}
                  </div>
                )}
                <div
                  className={`flex max-w-[75%] flex-col ${
                    mine ? 'items-end' : 'items-start'
                  }`}
                >
                  {!mine && !m.grouped && (
                    <div className="mb-0.5 px-1 text-xs text-slate-600 dark:text-slate-300">
                      {m.sender?.username}
                    </div>
                  )}
                  <div
                    className={`flex items-end gap-1 ${
                      mine ? 'flex-row' : 'flex-row-reverse'
                    }`}
                  >
                    <div className="flex flex-col items-center text-[10px] leading-tight text-slate-400">
                      {unread > 0 && (
                        <span className="font-semibold text-amber-500">{unread}</span>
                      )}
                      {m.lastInGroup && <span>{formatTime(m.createdAt)}</span>}
                    </div>
                    <div
                      className={`inline-block whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
                        mine
                          ? 'bg-yellow-300 text-slate-900'
                          : 'bg-white text-slate-800 ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-100 dark:ring-slate-600'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {rendered.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-400">No messages yet.</p>
          )}
        </div>

        <form
          onSubmit={send}
          className="flex gap-2 border-t border-slate-200 p-3 dark:border-slate-700"
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>

      {showSidebar && (
        <>
          <div
            className="fixed inset-0 z-30 bg-black/40 md:hidden"
            onClick={() => setShowSidebar(false)}
          />
          <aside className="fixed inset-x-3 bottom-3 top-20 z-40 overflow-y-auto rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700 md:static md:block md:w-72 md:shrink-0 md:rounded-2xl md:shadow-sm">
            {sidebarTab === 'members' ? (
              <>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Participants
                  </h2>
                  <button
                    onClick={() => setShowSidebar(false)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700 md:hidden"
                  >
                    Close
                  </button>
                </div>
                <ul className="space-y-2">
                  {participants.map((p) => {
                    const online = onlineSet.has(p.id) || p.isOnline;
                    return (
                      <li key={p.id} className="flex items-center gap-2">
                        <div className="relative">
                          <Avatar user={p} size={32} />
                          <span
                            className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full ring-2 ring-white dark:ring-slate-800 ${
                              online ? 'bg-emerald-500' : 'bg-slate-300'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm text-slate-800 dark:text-slate-100">
                            {p.username}
                            {p.id === me?.id && (
                              <span className="ml-1 text-xs text-slate-400">(you)</span>
                            )}
                          </div>
                          {p.statusMessage && (
                            <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {p.statusMessage}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <RoomCalendarPanel
                events={events}
                loading={eventsLoading}
                error={eventsError}
                onCreate={createEvent}
                onUpdate={updateEvent}
                onDelete={deleteEvent}
                notice={calendarNotice}
                mobile
                onCloseMobile={() => setShowSidebar(false)}
              />
            )}
          </aside>
        </>
      )}
    </div>
  );
}
