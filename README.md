# Modular Base App Shell

Extensible boilerplate with plugin-style feature modules, shared auth, and dynamic tab navigation.

## Structure
- `backend/` — Express + SQLite + JWT auth API
- `frontend/` — React + Vite + Tailwind + Zustand (mobile-first, tab-based)

## Run
```bash
# Backend (http://localhost:4000)
cd backend && npm install && npm run dev

# Frontend (http://localhost:5173)
cd frontend && npm install && npm run dev
```

## Adding a new feature tab
1. Create a component in `frontend/src/features/<name>/`.
2. Register it in `frontend/src/config/tabs.config.js` — the tab bar and router pick it up automatically.
