import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { signToken, requireAuth, publicUser } from '../auth.js';

const router = Router();

router.post('/register', async (req, res) => {
  const { username, email, password } = req.body || {};
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'username, email, password required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'password must be at least 6 characters' });
  }
  const exists = db
    .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
    .get(username, email);
  if (exists) return res.status(409).json({ error: 'username or email already in use' });

  const id = uuid();
  const hash = await bcrypt.hash(password, 10);
  db.prepare(
    'INSERT INTO users (id, username, email, password_hash, role) VALUES (?, ?, ?, ?, ?)'
  ).run(id, username, email, hash, 'USER');

  const user = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  const token = signToken({ sub: user.id, role: user.role });
  res.status(201).json({ token, user });
});

router.post('/login', async (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ error: 'identifier and password required' });
  }
  const row = db
    .prepare('SELECT * FROM users WHERE username = ? OR email = ?')
    .get(identifier, identifier);
  if (!row) return res.status(401).json({ error: 'invalid credentials' });
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) return res.status(401).json({ error: 'invalid credentials' });

  const user = publicUser(row);
  const token = signToken({ sub: user.id, role: user.role });
  res.json({ token, user });
});

router.get('/me', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.sub);
  if (!row) return res.status(404).json({ error: 'user not found' });
  res.json({ user: publicUser(row) });
});

router.patch('/me', requireAuth, (req, res) => {
  const { username, email } = req.body || {};
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.sub);
  if (!row) return res.status(404).json({ error: 'user not found' });

  const nextUsername = username ?? row.username;
  const nextEmail = email ?? row.email;
  const clash = db
    .prepare('SELECT id FROM users WHERE (username = ? OR email = ?) AND id != ?')
    .get(nextUsername, nextEmail, row.id);
  if (clash) return res.status(409).json({ error: 'username or email already in use' });

  db.prepare('UPDATE users SET username = ?, email = ? WHERE id = ?').run(
    nextUsername,
    nextEmail,
    row.id
  );
  const updated = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.id));
  res.json({ user: updated });
});

router.patch('/me/profile', requireAuth, (req, res) => {
  const { avatarUrl, statusMessage } = req.body || {};
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.sub);
  if (!row) return res.status(404).json({ error: 'user not found' });

  db.prepare(
    'UPDATE users SET avatar_url = ?, status_message = ? WHERE id = ?'
  ).run(
    avatarUrl ?? row.avatar_url,
    statusMessage ?? row.status_message,
    row.id
  );
  const updated = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.id));
  res.json({ user: updated });
});

router.patch('/me/password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'currentPassword and newPassword required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'new password must be at least 6 characters' });
  }
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.sub);
  if (!row) return res.status(404).json({ error: 'user not found' });
  const ok = await bcrypt.compare(currentPassword, row.password_hash);
  if (!ok) return res.status(401).json({ error: 'current password incorrect' });
  const hash = await bcrypt.hash(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, row.id);
  res.json({ ok: true });
});

router.delete('/me', requireAuth, async (req, res) => {
  const { password } = req.body || {};
  if (!password) return res.status(400).json({ error: 'password required' });
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.sub);
  if (!row) return res.status(404).json({ error: 'user not found' });
  const ok = await bcrypt.compare(password, row.password_hash);
  if (!ok) return res.status(401).json({ error: 'password incorrect' });
  db.prepare('DELETE FROM users WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

export default router;
