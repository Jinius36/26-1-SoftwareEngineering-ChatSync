import { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { getSocket } from './socket.js';
import { useChatStore } from './store.js';
import Lobby from './Lobby.jsx';
import Room from './Room.jsx';

export default function ChatPage() {
  const setOnline = useChatStore((s) => s.setOnline);
  const setUserOnline = useChatStore((s) => s.setUserOnline);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const onList = ({ userIds }) => setOnline(userIds);
    const onUpdate = ({ userId, online }) => setUserOnline(userId, online);
    socket.on('presence:list', onList);
    socket.on('presence:update', onUpdate);
    return () => {
      socket.off('presence:list', onList);
      socket.off('presence:update', onUpdate);
    };
  }, [setOnline, setUserOnline]);

  return (
    <Routes>
      <Route index element={<Lobby />} />
      <Route path=":roomId" element={<Room />} />
    </Routes>
  );
}
