import { Router } from 'express';
import db from '../db.js';
import { requireAuth, publicUser } from '../auth.js';
import '../features/friends/schema.js';
import { onlineUserIds } from '../features/chat/presence.js';

export function friendsRouter(io) {
  const router = Router();
  router.use(requireAuth);

  router.get('/', (req, res) => {
    const rows = db
      .prepare(
        `SELECT u.* FROM friendships f
         JOIN users u ON u.id = f.friend_id
         WHERE f.user_id = ?
         ORDER BY LOWER(u.username) ASC`
      )
      .all(req.user.sub);
    const online = new Set(onlineUserIds());
    res.json({
      friends: rows.map((r) => ({
        ...publicUser(r),
        isOnline: online.has(r.id),
      })),
    });
  });

  router.get('/search', (req, res) => {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ users: [] });
    const rows = db
      .prepare(
        `SELECT * FROM users
         WHERE id != ? AND (LOWER(username) LIKE LOWER(?) OR LOWER(email) LIKE LOWER(?))
         ORDER BY LOWER(username) LIMIT 20`
      )
      .all(req.user.sub, `%${q}%`, `%${q}%`);
    const friendIds = new Set(
      db
        .prepare('SELECT friend_id FROM friendships WHERE user_id = ?')
        .all(req.user.sub)
        .map((r) => r.friend_id)
    );
    res.json({
      users: rows.map((r) => ({
        ...publicUser(r),
        isFriend: friendIds.has(r.id),
      })),
    });
  });

  router.post('/', (req, res) => {
    const { friendId } = req.body || {};
    if (!friendId || friendId === req.user.sub) {
      return res.status(400).json({ error: 'invalid friendId' });
    }
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(friendId);
    if (!target) return res.status(404).json({ error: 'user not found' });

    const tx = db.transaction(() => {
      const ins = db.prepare(
        'INSERT OR IGNORE INTO friendships (user_id, friend_id) VALUES (?, ?)'
      );
      ins.run(req.user.sub, friendId);
      ins.run(friendId, req.user.sub);
    });
    tx();

    const friend = { ...publicUser(target) };
    // Push live update to the new friend if online.
    for (const s of io.sockets.sockets.values()) {
      if (s.data?.userId === friendId) {
        const me = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.sub);
        s.emit('friend:added', { friend: publicUser(me) });
      }
    }
    res.status(201).json({ friend });
  });

  router.delete('/:id', (req, res) => {
    const friendId = req.params.id;
    const tx = db.transaction(() => {
      db.prepare(
        'DELETE FROM friendships WHERE user_id = ? AND friend_id = ?'
      ).run(req.user.sub, friendId);
      db.prepare(
        'DELETE FROM friendships WHERE user_id = ? AND friend_id = ?'
      ).run(friendId, req.user.sub);
    });
    tx();
    for (const s of io.sockets.sockets.values()) {
      if (s.data?.userId === friendId) {
        s.emit('friend:removed', { userId: req.user.sub });
      }
    }
    res.json({ ok: true });
  });

  return router;
}
