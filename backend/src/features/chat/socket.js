import jwt from 'jsonwebtoken';
import { v4 as uuid } from 'uuid';
import db from '../../db.js';
import { addSocket, removeSocket, onlineUserIds, isOnline } from './presence.js';

const SECRET = () => process.env.JWT_SECRET || 'dev-secret';

function userRoomIds(userId) {
  return db
    .prepare('SELECT room_id FROM room_participants WHERE user_id = ?')
    .all(userId)
    .map((r) => r.room_id);
}

function isParticipant(roomId, userId) {
  return !!db
    .prepare('SELECT 1 FROM room_participants WHERE room_id = ? AND user_id = ?')
    .get(roomId, userId);
}

function insertMessage({ roomId, senderId, type, content }) {
  const id = uuid();
  const createdAt = new Date().toISOString();
  db.prepare(
    'INSERT INTO messages (id, room_id, sender_id, type, content, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, roomId, senderId, type, content, createdAt);
  return { id, roomId, senderId, type, content, createdAt };
}

function markRead(roomId, userId) {
  const now = new Date().toISOString();
  db.prepare(
    'UPDATE room_participants SET last_read_at = ? WHERE room_id = ? AND user_id = ?'
  ).run(now, roomId, userId);
  return now;
}

export function attachChatSocket(io) {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('unauthorized'));
    try {
      const payload = jwt.verify(token, SECRET());
      socket.data.userId = payload.sub;
      const user = db
        .prepare('SELECT id, username FROM users WHERE id = ?')
        .get(payload.sub);
      if (!user) return next(new Error('user not found'));
      socket.data.username = user.username;
      next();
    } catch {
      next(new Error('invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { userId, username } = socket.data;

    for (const roomId of userRoomIds(userId)) socket.join(`room:${roomId}`);

    const becameOnline = addSocket(userId, socket.id);
    socket.emit('presence:list', { userIds: onlineUserIds() });
    if (becameOnline) {
      socket.broadcast.emit('presence:update', { userId, username, online: true });
    }

    socket.on('message:send', ({ roomId, content }, ack) => {
      if (typeof content !== 'string' || !content.trim()) {
        return ack?.({ error: 'empty content' });
      }
      if (!isParticipant(roomId, userId)) {
        return ack?.({ error: 'not a participant' });
      }
      const msg = insertMessage({
        roomId,
        senderId: userId,
        type: 'TEXT',
        content: content.trim(),
      });
      const payload = { ...msg, sender: { id: userId, username } };
      io.to(`room:${roomId}`).emit('message:new', payload);
      // Sender auto-reads their own message.
      const lastReadAt = markRead(roomId, userId);
      io.to(`room:${roomId}`).emit('room:read', { roomId, userId, lastReadAt });
      ack?.({ ok: true, message: payload });
    });

    socket.on('room:read', ({ roomId }, ack) => {
      if (!isParticipant(roomId, userId)) return ack?.({ error: 'not a participant' });
      const lastReadAt = markRead(roomId, userId);
      io.to(`room:${roomId}`).emit('room:read', { roomId, userId, lastReadAt });
      ack?.({ ok: true, lastReadAt });
    });

    socket.on('room:leave', ({ roomId }, ack) => {
      if (!isParticipant(roomId, userId)) return ack?.({ error: 'not a participant' });
      db.prepare(
        'DELETE FROM room_participants WHERE room_id = ? AND user_id = ?'
      ).run(roomId, userId);

      const sys = insertMessage({
        roomId,
        senderId: null,
        type: 'SYSTEM',
        content: `${username} left the room`,
      });
      io.to(`room:${roomId}`).emit('message:new', sys);
      io.to(`room:${roomId}`).emit('room:participants-changed', { roomId });
      socket.leave(`room:${roomId}`);
      socket.emit('room:removed', { roomId });
      ack?.({ ok: true });
    });

    socket.on('disconnect', () => {
      const becameOffline = removeSocket(userId, socket.id);
      if (becameOffline) {
        socket.broadcast.emit('presence:update', { userId, username, online: false });
      }
    });
  });
}

export function notifyRoomCreated(io, room, participants) {
  for (const p of participants) {
    const sockets = [...io.sockets.sockets.values()].filter(
      (s) => s.data?.userId === p.id
    );
    for (const s of sockets) s.join(`room:${room.id}`);
  }
  io.to(`room:${room.id}`).emit('room:created', { room, participants });
}

export function notifyInvite(io, room, inviter, newUserIds) {
  for (const uid of newUserIds) {
    const sockets = [...io.sockets.sockets.values()].filter(
      (s) => s.data?.userId === uid
    );
    for (const s of sockets) s.join(`room:${room.id}`);
  }
  const invitedNames = newUserIds
    .map((id) => db.prepare('SELECT username FROM users WHERE id = ?').get(id)?.username)
    .filter(Boolean)
    .join(', ');
  const sys = insertMessage({
    roomId: room.id,
    senderId: null,
    type: 'SYSTEM',
    content: `${inviter.username} invited ${invitedNames}`,
  });
  io.to(`room:${room.id}`).emit('message:new', sys);
  io.to(`room:${room.id}`).emit('room:participants-changed', { roomId: room.id });
  for (const uid of newUserIds) {
    const sockets = [...io.sockets.sockets.values()].filter(
      (s) => s.data?.userId === uid
    );
    for (const s of sockets) s.emit('room:created', { room });
  }
}

export { isOnline };
