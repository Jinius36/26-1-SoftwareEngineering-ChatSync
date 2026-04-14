import { create } from 'zustand';

export const useChatStore = create((set) => ({
  onlineUserIds: new Set(),
  setOnline: (ids) => set({ onlineUserIds: new Set(ids) }),
  setUserOnline: (id, online) =>
    set((s) => {
      const next = new Set(s.onlineUserIds);
      if (online) next.add(id);
      else next.delete(id);
      return { onlineUserIds: next };
    }),
}));
