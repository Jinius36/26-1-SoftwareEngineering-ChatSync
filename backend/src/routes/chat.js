import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { requireAuth } from '../auth.js';
import '../features/chat/schema.js';
import { onlineUserIds } from '../features/chat/presence.js';
import { notifyRoomCreated, notifyInvite } from '../features/chat/socket.js';

export function chatRouter(io) {
  const router = Router();
  router.use(requireAuth);

  router.get('/rooms', (req, res) => {
    const rows = db
      .prepare(
        `
        SELECT r.id, r.name, r.type, rp.last_read_at,
          (SELECT content FROM messages WHERE room_id = r.id ORDER BY created_at DESC LIMIT 1) AS last_content,
          (SELECT created_at FROM messages WHERE room_id = r.id ORDER BY created_at DESC LIMIT 1) AS last_at,
          (SELECT COUNT(*) FROM messages
             WHERE room_id = r.id
               AND type = 'TEXT'
               AND sender_id != ?
               AND created_at > rp.last_read_at) AS unread
        FROM rooms r
        JOIN room_participants rp ON rp.room_id = r.id
        WHERE rp.user_id = ?
        ORDER BY COALESCE(last_at, r.created_at) DESC
        `
      )
      .all(req.user.sub, req.user.sub);
    res.json({
      rooms: rows.map((r) => ({
        id: r.id,
        name: r.name,
        type: r.type,
        lastMessage: r.last_content,
        lastAt: r.last_at,
        unread: r.unread || 0,
      })),
    });
  });

  router.post('/rooms', (req, res) => {
    const { name, participantIds } = req.body || {};
    if (!Array.isArray(participantIds) || participantIds.length < 1) {
      return res.status(400).json({ error: 'participantIds required' });
    }
    const memberIds = Array.from(new Set([req.user.sub, ...participantIds]));
    const members = db
      .prepare(
        `SELECT id, username, avatar_url FROM users WHERE id IN (${memberIds.map(() => '?').join(',')})`
      )
      .all(...memberIds);
    if (members.length !== memberIds.length) {
      return res.status(400).json({ error: 'some users not found' });
    }

    const type = memberIds.length === 2 ? 'DIRECT' : 'GROUP';
    const roomName =
      name?.trim() ||
      members
        .filter((m) => m.id !== req.user.sub)
        .map((m) => m.username)
        .join(', ');
    const roomId = uuid();

    const tx = db.transaction(() => {
      db.prepare('INSERT INTO rooms (id, name, type) VALUES (?, ?, ?)').run(
        roomId,
        roomName,
        type
      );
      const insertP = db.prepare(
        'INSERT INTO room_participants (room_id, user_id) VALUES (?, ?)'
      );
      for (const uid of memberIds) insertP.run(roomId, uid);
      db.prepare(
        'INSERT INTO messages (id, room_id, sender_id, type, content) VALUES (?, ?, ?, ?, ?)'
      ).run(uuid(), roomId, null, 'SYSTEM', `Room created`);
    });
    tx();

    const room = db.prepare('SELECT id, name, type FROM rooms WHERE id = ?').get(roomId);
    notifyRoomCreated(io, room, members);
    res.status(201).json({ room, participants: members });
  });

  router.get('/rooms/:id', (req, res) => {
    const roomId = req.params.id;
    const part = db
      .prepare('SELECT 1 FROM room_participants WHERE room_id = ? AND user_id = ?')
      .get(roomId, req.user.sub);
    if (!part) return res.status(403).json({ error: 'forbidden' });
    const room = db.prepare('SELECT id, name, type FROM rooms WHERE id = ?').get(roomId);
    res.json({ room });
  });

  router.get('/rooms/:id/messages', (req, res) => {
    const roomId = req.params.id;
    const part = db
      .prepare('SELECT 1 FROM room_participants WHERE room_id = ? AND user_id = ?')
      .get(roomId, req.user.sub);
    if (!part) return res.status(403).json({ error: 'forbidden' });
    const rows = db
      .prepare(
        `SELECT m.id, m.room_id, m.sender_id, m.type, m.content, m.created_at,
                u.username AS sender_username, u.avatar_url AS sender_avatar
         FROM messages m LEFT JOIN users u ON u.id = m.sender_id
         WHERE m.room_id = ?
         ORDER BY m.created_at ASC
         LIMIT 200`
      )
      .all(roomId);
    const reads = db
      .prepare('SELECT user_id, last_read_at FROM room_participants WHERE room_id = ?')
      .all(roomId);
    res.json({
      messages: rows.map((r) => ({
        id: r.id,
        roomId: r.room_id,
        senderId: r.sender_id,
        type: r.type,
        content: r.content,
        createdAt: r.created_at,
        sender: r.sender_id
          ? { id: r.sender_id, username: r.sender_username, avatarUrl: r.sender_avatar }
          : null,
      })),
      reads: reads.map((r) => ({ userId: r.user_id, lastReadAt: r.last_read_at })),
    });
  });

  router.get('/rooms/:id/participants', (req, res) => {
    const roomId = req.params.id;
    const part = db
      .prepare('SELECT 1 FROM room_participants WHERE room_id = ? AND user_id = ?')
      .get(roomId, req.user.sub);
    if (!part) return res.status(403).json({ error: 'forbidden' });
    const rows = db
      .prepare(
        `SELECT u.id, u.username, u.avatar_url, u.status_message, rp.joined_at
         FROM room_participants rp JOIN users u ON u.id = rp.user_id
         WHERE rp.room_id = ? ORDER BY rp.joined_at`
      )
      .all(roomId);
    const online = new Set(onlineUserIds());
    res.json({
      participants: rows.map((r) => ({
        id: r.id,
        username: r.username,
        avatarUrl: r.avatar_url,
        statusMessage: r.status_message,
        joinedAt: r.joined_at,
        isOnline: online.has(r.id),
      })),
    });
  });

  router.post('/rooms/:id/invite', (req, res) => {
    const roomId = req.params.id;
    const { userIds } = req.body || {};
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ error: 'userIds required' });
    }
    const part = db
      .prepare('SELECT 1 FROM room_participants WHERE room_id = ? AND user_id = ?')
      .get(roomId, req.user.sub);
    if (!part) return res.status(403).json({ error: 'forbidden' });

    const existing = new Set(
      db
        .prepare('SELECT user_id FROM room_participants WHERE room_id = ?')
        .all(roomId)
        .map((r) => r.user_id)
    );
    const newIds = userIds.filter((id) => !existing.has(id));
    if (newIds.length === 0) return res.json({ added: [] });

    const tx = db.transaction(() => {
      const insertP = db.prepare(
        'INSERT INTO room_participants (room_id, user_id) VALUES (?, ?)'
      );
      for (const uid of newIds) insertP.run(roomId, uid);
    });
    tx();

    const room = db.prepare('SELECT id, name, type FROM rooms WHERE id = ?').get(roomId);
    const inviter = db
      .prepare('SELECT id, username FROM users WHERE id = ?')
      .get(req.user.sub);
    notifyInvite(io, room, inviter, newIds);
    res.json({ added: newIds });
  });

  return router;
}
