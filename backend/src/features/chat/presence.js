// In-memory presence: userId -> Set<socketId>.
// Chose memory over DB column per CLAUDE.md (no users table modifications)
// and because presence is transient, not a source of truth.
const userSockets = new Map();

export function addSocket(userId, socketId) {
  if (!userSockets.has(userId)) userSockets.set(userId, new Set());
  userSockets.get(userId).add(socketId);
  return userSockets.get(userId).size === 1; // becameOnline
}

export function removeSocket(userId, socketId) {
  const set = userSockets.get(userId);
  if (!set) return false;
  set.delete(socketId);
  if (set.size === 0) {
    userSockets.delete(userId);
    return true; // becameOffline
  }
  return false;
}

export function onlineUserIds() {
  return [...userSockets.keys()];
}

export function isOnline(userId) {
  return userSockets.has(userId);
}

export function socketIdsFor(userId) {
  return userSockets.get(userId) ? [...userSockets.get(userId)] : [];
}
