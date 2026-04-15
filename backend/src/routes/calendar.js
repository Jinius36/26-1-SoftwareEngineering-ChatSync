import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { requireAuth } from '../auth.js';
import '../features/chat/schema.js';
import '../features/calendar/schema.js';

function isParticipant(roomId, userId) {
  return !!db
    .prepare('SELECT 1 FROM room_participants WHERE room_id = ? AND user_id = ?')
    .get(roomId, userId);
}

function eventRowToJson(row) {
  return {
    id: row.id,
    roomId: row.room_id,
    createdBy: row.created_by,
    title: row.title,
    description: row.description || '',
    startAt: row.start_at,
    endAt: row.end_at,
    allDay: !!row.all_day,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    creator: {
      id: row.creator_id,
      username: row.creator_username,
      avatarUrl: row.creator_avatar_url || null,
    },
  };
}

function findConflictingEvent(roomId, startAt, endAt, excludeId = null) {
  return db
    .prepare(
      `SELECT id, title, start_at, end_at
       FROM calendar_events
       WHERE room_id = ?
         AND (? IS NULL OR id != ?)
         AND start_at < ?
         AND end_at > ?
       ORDER BY start_at ASC
       LIMIT 1`
    )
    .get(roomId, excludeId, excludeId, endAt, startAt);
}

function validateEventInput(body) {
  const title = `${body?.title || ''}`.trim();
  const description = `${body?.description || ''}`.trim();
  const startAt = `${body?.startAt || ''}`.trim();
  const endAt = `${body?.endAt || ''}`.trim();
  const allDay = !!body?.allDay;

  if (!title) return { error: 'title required' };
  if (title.length > 120) return { error: 'title must be 120 characters or less' };
  if (description.length > 500) return { error: 'description must be 500 characters or less' };

  const start = new Date(startAt);
  const end = new Date(endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { error: 'valid startAt and endAt required' };
  }
  if (start.getTime() > end.getTime()) {
    return { error: 'startAt must be before endAt' };
  }

  return {
    value: {
      title,
      description,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      allDay: allDay ? 1 : 0,
    },
  };
}

export function calendarRouter(io) {
  const router = Router();
  router.use(requireAuth);

  router.get('/rooms/:roomId/events', (req, res) => {
    const { roomId } = req.params;
    if (!isParticipant(roomId, req.user.sub)) {
      return res.status(403).json({ error: 'forbidden' });
    }

    const rows = db
      .prepare(
        `SELECT e.*,
                u.id AS creator_id,
                u.username AS creator_username,
                u.avatar_url AS creator_avatar_url
         FROM calendar_events e
         JOIN users u ON u.id = e.created_by
         WHERE e.room_id = ?
         ORDER BY e.start_at ASC, e.created_at ASC`
      )
      .all(roomId);
    res.json({ events: rows.map(eventRowToJson) });
  });

  router.post('/rooms/:roomId/events', (req, res) => {
    const { roomId } = req.params;
    if (!isParticipant(roomId, req.user.sub)) {
      return res.status(403).json({ error: 'forbidden' });
    }

    const parsed = validateEventInput(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const id = uuid();
    const now = new Date().toISOString();
    const conflict = findConflictingEvent(roomId, parsed.value.startAt, parsed.value.endAt);
    if (conflict) {
      return res.status(409).json({
        error: `conflicts with "${conflict.title}"`,
      });
    }

    db.prepare(
      `INSERT INTO calendar_events
       (id, room_id, created_by, title, description, start_at, end_at, all_day, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      roomId,
      req.user.sub,
      parsed.value.title,
      parsed.value.description,
      parsed.value.startAt,
      parsed.value.endAt,
      parsed.value.allDay,
      now,
      now
    );

    const row = db
      .prepare(
        `SELECT e.*,
                u.id AS creator_id,
                u.username AS creator_username,
                u.avatar_url AS creator_avatar_url
         FROM calendar_events e
         JOIN users u ON u.id = e.created_by
         WHERE e.id = ?`
      )
      .get(id);
    const event = eventRowToJson(row);
    io.to(`room:${roomId}`).emit('calendar:event-created', { event });
    res.status(201).json({ event });
  });

  router.patch('/events/:eventId', (req, res) => {
    const current = db.prepare('SELECT * FROM calendar_events WHERE id = ?').get(req.params.eventId);
    if (!current) return res.status(404).json({ error: 'event not found' });
    if (!isParticipant(current.room_id, req.user.sub)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    if (current.created_by !== req.user.sub) {
      return res.status(403).json({ error: 'only the event creator can edit this event' });
    }

    const parsed = validateEventInput(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const now = new Date().toISOString();
    const conflict = findConflictingEvent(
      current.room_id,
      parsed.value.startAt,
      parsed.value.endAt,
      current.id
    );
    if (conflict) {
      return res.status(409).json({
        error: `conflicts with "${conflict.title}"`,
      });
    }

    db.prepare(
      `UPDATE calendar_events
       SET title = ?, description = ?, start_at = ?, end_at = ?, all_day = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      parsed.value.title,
      parsed.value.description,
      parsed.value.startAt,
      parsed.value.endAt,
      parsed.value.allDay,
      now,
      current.id
    );

    const row = db
      .prepare(
        `SELECT e.*,
                u.id AS creator_id,
                u.username AS creator_username,
                u.avatar_url AS creator_avatar_url
         FROM calendar_events e
         JOIN users u ON u.id = e.created_by
         WHERE e.id = ?`
      )
      .get(current.id);
    const event = eventRowToJson(row);
    io.to(`room:${current.room_id}`).emit('calendar:event-updated', { event });
    res.json({ event });
  });

  router.delete('/events/:eventId', (req, res) => {
    const current = db.prepare('SELECT * FROM calendar_events WHERE id = ?').get(req.params.eventId);
    if (!current) return res.status(404).json({ error: 'event not found' });
    if (!isParticipant(current.room_id, req.user.sub)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    if (current.created_by !== req.user.sub) {
      return res.status(403).json({ error: 'only the event creator can delete this event' });
    }

    db.prepare('DELETE FROM calendar_events WHERE id = ?').run(current.id);
    io.to(`room:${current.room_id}`).emit('calendar:event-deleted', {
      eventId: current.id,
      roomId: current.room_id,
    });
    res.json({ ok: true });
  });

  return router;
}
