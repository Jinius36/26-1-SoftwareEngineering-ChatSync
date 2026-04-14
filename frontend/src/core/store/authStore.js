import { create } from 'zustand';
import { apiFetch } from '../api/client.js';

export const useAuthStore = create((set, get) => ({
  token: localStorage.getItem('token'),
  user: null,
  status: 'idle', // 'idle' | 'loading' | 'authed' | 'anon'

  async hydrate() {
    const token = get().token;
    if (!token) {
      set({ status: 'anon' });
      return;
    }
    set({ status: 'loading' });
    try {
      const { user } = await apiFetch('/auth/me');
      set({ user, status: 'authed' });
    } catch {
      localStorage.removeItem('token');
      set({ token: null, user: null, status: 'anon' });
    }
  },

  async login(identifier, password) {
    const { token, user } = await apiFetch('/auth/login', {
      method: 'POST',
      auth: false,
      body: { identifier, password },
    });
    localStorage.setItem('token', token);
    set({ token, user, status: 'authed' });
  },

  async register(username, email, password) {
    const { token, user } = await apiFetch('/auth/register', {
      method: 'POST',
      auth: false,
      body: { username, email, password },
    });
    localStorage.setItem('token', token);
    set({ token, user, status: 'authed' });
  },

  logout() {
    localStorage.removeItem('token');
    set({ token: null, user: null, status: 'anon' });
  },

  setUser(user) {
    set({ user });
  },
}));
