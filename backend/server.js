import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server as IOServer } from 'socket.io';
import authRoutes from './src/routes/auth.js';
import { chatRouter } from './src/routes/chat.js';
import { calendarRouter } from './src/routes/calendar.js';
import { friendsRouter } from './src/routes/friends.js';
import { attachChatSocket } from './src/features/chat/socket.js';

const app = express();
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
app.use(cors({ origin: corsOrigin }));
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);

const server = http.createServer(app);
const io = new IOServer(server, { cors: { origin: corsOrigin } });
attachChatSocket(io);

app.use('/api/chat', chatRouter(io));
app.use('/api/calendar', calendarRouter(io));
app.use('/api/friends', friendsRouter(io));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'internal server error' });
});

const port = process.env.PORT || 4000;
server.listen(port, () => console.log(`API+WS listening on http://localhost:${port}`));
