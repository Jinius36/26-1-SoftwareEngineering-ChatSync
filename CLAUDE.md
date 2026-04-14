# CLAUDE.md — 협업 컨텍스트 가이드

이 저장소는 **여러 명이 동시에 기능 모듈을 확장**하는 공유 뼈대입니다.
AI 어시스턴트(Claude, Cursor 등)와 사람 모두 이 문서를 먼저 읽고 작업하세요.

> **현재 기반 스택 (확정):** React + Vite + Tailwind(darkMode: class) + Zustand + React Router · Express + SQLite + JWT + Socket.io
>
> **이미 존재하는 core 기능:** 인증(회원가입/로그인/프로필/비밀번호 변경/계정 삭제), 다크모드, 친구(추가·검색·삭제), 채팅(1:1·그룹, 실시간 메시지, presence, 읽음 '1', 초대, 나가기)

---

## 1. 핵심 원칙 (깨면 안 되는 규칙)

1. **`src/core` 는 공용 자산이다.** 새 기능을 위해 `core`를 수정하지 마세요.
   수정이 꼭 필요하면 PR 설명에 "왜 core 변경이 불가피한지" 명시하고 리뷰를 받으세요.
2. **내 기능은 `src/features/<내기능이름>/` 안에만.** 다른 feature 폴더를 import 하지 마세요.
   공통 로직이 필요하면 `core`로 승격시키는 논의를 먼저.
3. **탭 추가는 `tabs.config.js` 한 줄로.** 라우터, 레이아웃을 직접 건드리지 마세요.
4. **백엔드 API는 자기 기능 네임스페이스로.** `/api/<기능이름>/...` 접두어 필수.
   `/api/auth`는 core 소유이므로 수정 금지.
5. **DB 스키마는 독립 테이블로.** `users` 테이블에 컬럼을 추가하지 말고,
   `Users.id`를 FK로 참조하는 **내 기능 전용 테이블**을 만드세요.
   - 예외: `users`에 이미 있는 필드(`avatar_url`, `status_message`, `role`)는 **core 유저 속성**으로 간주.
     읽는 것은 자유, 추가는 금지. 새 유저 속성이 필요하면 별도 테이블(`user_<기능>_profile` 등).
6. **Core → Feature import 금지.** core 코드에서 `features/*`를 import 하면 안 됩니다.
   반대(feature → core)는 정상. App.jsx는 core/feature 경계 밖의 조립 계층으로, 양쪽 모두 import 가능.
7. **Cross-feature import 최소화.** 두 기능이 같은 코드를 필요로 하면 **core로 승격**을 우선 고려.
   (현재 예외: `features/friends/Avatar.jsx`, `features/chat/socket.js|store.js`는 공용처럼 쓰이고 있음 — 추후 `core/ui`, `core/realtime`으로 이동 예정.)

---

## 2. 디렉토리 구조 & 소유권

```
backend/
  server.js                         [CORE]  라우트/소켓 마운트 지점 (자기 라인만 추가)
  src/
    db.js                           [CORE]  sqlite 연결 + users + ensureColumn helper
    auth.js                         [CORE]  signToken, requireAuth, publicUser
    routes/
      auth.js                       [CORE]  /api/auth/* (register/login/me/profile/password/delete)
      chat.js                       [CORE]  /api/chat/* — 채팅 모듈
      friends.js                    [CORE]  /api/friends/* — 친구 모듈
      <기능>.js                      [FEATURE] 본인이 추가
    features/
      chat/{schema,presence,socket}.js   [CORE]  채팅 도메인
      friends/schema.js                  [CORE]  friendships 테이블
      <기능>/...                     [FEATURE] 본인 소유

frontend/
  src/
    App.jsx                         [CORE]  조립 계층 (core ↔ feature 양쪽 import 가능)
    core/                           [CORE]  건드리지 말 것
      store/authStore.js              유저 전역 상태
      store/themeStore.js             다크/라이트 모드
      api/client.js                   apiFetch (JWT 자동 첨부)
      guards/AuthGuard.jsx            비로그인 리다이렉트
      layout/{Header,TabBar,MainLayout}.jsx
    config/
      tabs.config.js                [SEMI-CORE] 탭 추가할 때만 본인 라인 추가
    features/
      auth/                         [CORE]  로그인/회원가입
      friends/                      [CORE]  친구 탭 (Avatar는 공용으로 재사용됨)
      chat/                         [CORE]  채팅 탭 (socket/store는 realtime 인프라 역할)
      settings/                     [CORE]  설정 탭
      <내기능>/                      [FEATURE] 자유롭게
```

`[CORE]` = 전체 공용. 수정 시 모든 기여자와 합의 필요.
`[FEATURE]` = 개별 기능 소유. 다른 사람 폴더는 절대 수정하지 말 것.

---

## 3. 새 기능 탭 추가 워크플로 (프론트엔드)

### Step 1. 기능 폴더 생성
```
frontend/src/features/todos/
  TodosPage.jsx      # 탭 루트 컴포넌트
  components/        # 내부 전용 컴포넌트들
  api.js             # /api/todos 호출 래퍼
```

### Step 2. 페이지 컴포넌트 작성
- 전역 유저는 `useAuthStore((s) => s.user)`로 가져오기.
- API 호출은 반드시 `core/api/client.js`의 `apiFetch`를 사용 (JWT 자동 첨부).

```jsx
import { apiFetch } from '../../core/api/client.js';
import { useAuthStore } from '../../core/store/authStore.js';

export default function TodosPage() {
  const user = useAuthStore((s) => s.user);
  // ...
}
```

### Step 3. `tabs.config.js`에 한 줄 추가
```js
import TodosPage from '../features/todos/TodosPage.jsx';

export const tabs = [
  { path: '/',         label: 'Friends',  icon: '🙂', component: FriendsPage },
  { path: '/chat/*',   label: 'Chat',     icon: '💬', component: ChatPage },
  { path: '/todos',    label: 'Todos',    icon: '✅', component: TodosPage }, // ← 추가
  { path: '/settings', label: 'Settings', icon: '⚙️', component: SettingsPage },
];
```

탭 바와 라우터가 자동으로 반영합니다. **라우팅/레이아웃 파일은 건드리지 마세요.**

### 경로 충돌 방지
- `path`는 `/` 외에는 `/기능이름` 으로 (예: `/todos`, `/chat`).
- 중첩 라우팅이 필요하면 Page 컴포넌트 내부에서 `<Routes>`를 추가하고, `tabs.config.js`의 path는 `/todos/*`로 등록.

### 재사용 가능한 공용 자산
다음은 이미 구현된 공용 블록 — **새로 만들지 말고 재사용**하세요:
- `core/api/client.js` → `apiFetch(path, { method, body })` : JWT 자동 첨부, 에러 시 throw.
- `core/store/authStore.js` → `useAuthStore((s) => s.user)` : 현재 유저. `s.user.avatarUrl`, `s.user.statusMessage`, `s.user.role` 접근.
- `core/store/themeStore.js` → 라이트/다크 모드.
- `features/friends/Avatar.jsx` → `<Avatar user={u} size={40} />` : 아바타 fallback 포함.
- `features/chat/socket.js` → `getSocket()` : 소켓.io 클라이언트 싱글톤 (JWT 인증됨). 실시간 기능이 필요하면 이걸 사용.
- `features/chat/store.js` → `useChatStore((s) => s.onlineUserIds)` : 현재 온라인 유저 Set.

---

## 4. 새 기능 API 추가 워크플로 (백엔드)

### Step 1. 전용 테이블 스키마 (파일 분리)
`backend/src/features/todos/schema.js`:
```js
import db from '../../db.js';

db.exec(`
  CREATE TABLE IF NOT EXISTS todos (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_todos_user ON todos(user_id);
`);
```

**원칙:**
- 테이블 이름은 기능 접두어 또는 명확한 명사 (`todos`, `chat_messages` 등).
- 모든 "유저 소유" 데이터에는 `user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE`.
- 조회 시 반드시 `WHERE user_id = ?`로 격리 (타인 데이터 노출 방지).

### Step 2. 라우터 작성
`backend/src/routes/todos.js`:
```js
import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import db from '../db.js';
import { requireAuth } from '../auth.js';
import '../features/todos/schema.js'; // 테이블 생성 보장

const router = Router();
router.use(requireAuth); // 전체 라우터 인증 필수

router.get('/', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM todos WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user.sub);
  res.json({ todos: rows });
});

router.post('/', (req, res) => {
  const { title } = req.body || {};
  if (!title) return res.status(400).json({ error: 'title required' });
  const id = uuid();
  db.prepare('INSERT INTO todos (id, user_id, title) VALUES (?, ?, ?)').run(
    id, req.user.sub, title
  );
  res.status(201).json({ id });
});

export default router;
```

### Step 3. `server.js`에 마운트 (유일하게 허용된 core 수정)
```js
import todosRoutes from './src/routes/todos.js';
app.use('/api/todos', todosRoutes);
```

실시간이 필요하면 `io`를 라우터에 주입해 REST → 소켓 브로드캐스트 패턴을 사용:
```js
import { todosRouter } from './src/routes/todos.js';
app.use('/api/todos', todosRouter(io));  // chat.js, friends.js와 동일
```

**충돌 방지**: 본인 기능 경로(`/api/todos`)만 추가. 다른 사람 라인 건드리지 말 것.

---

## 4-B. 실시간(Socket.io) 기능 추가

Socket.io 서버는 이미 `backend/server.js`에서 생성돼 있고, JWT 인증 미들웨어는 `features/chat/socket.js`의 `attachChatSocket(io)`에서 한 번 장착돼 있습니다. 새 실시간 기능은 **새 Socket 서버를 띄우지 말고** 같은 `io` 인스턴스에 이벤트만 추가하세요.

### 이벤트 네임스페이스 규약
- 이벤트 이름은 `<도메인>:<동작>` 형식. 예: `todos:created`, `todos:updated`.
- 도메인 접두어를 본인 기능 이름으로 → 충돌 방지.
- 기존 도메인: `presence:*`, `message:*`, `room:*`, `friend:*`.

### 프론트 사용법
```js
import { getSocket } from '../chat/socket.js'; // 공용 싱글톤 (추후 core/realtime 이동 예정)

useEffect(() => {
  const s = getSocket();
  if (!s) return;
  const onCreated = (todo) => setTodos((prev) => [...prev, todo]);
  s.on('todos:created', onCreated);
  return () => s.off('todos:created', onCreated);
}, []);
```

소켓 연결은 **로그인 시 자동 생성, 로그아웃 시 자동 해제**(`App.jsx`에서 auth status 감시). 본인 Page 컴포넌트에서 수동으로 `disconnectSocket()` 호출 금지.

### 서버에서 브로드캐스트
```js
// routes/todos.js
router.post('/', (req, res) => {
  const todo = /* insert */;
  io.to(`user:${req.user.sub}`).emit('todos:created', todo);
  res.json(todo);
});
```
개인 채널이 필요하면 `socket.join('user:' + userId)`를 `attachChatSocket`의 `connection` 핸들러처럼 connection 시 해두거나, 직접 `io.sockets.sockets`에서 조회.

---

## 5. 공통 규약 (컨벤션)

### 인증
- 프론트: JWT는 `localStorage.token`에 저장되며 `apiFetch`가 자동 첨부. 직접 fetch 금지.
- 백엔드: 인증 필요한 라우트는 `router.use(requireAuth)` 또는 개별 엔드포인트에 미들웨어.
- `req.user.sub` = user id, `req.user.role` = 권한.

### 권한 체크
- `role`은 `'USER'` / `'ADMIN'`. 관리자 전용 라우트는:
  ```js
  router.use(requireAuth, (req, res, next) =>
    req.user.role === 'ADMIN' ? next() : res.status(403).json({ error: 'forbidden' })
  );
  ```

### 스타일
- Tailwind 유틸리티 우선. 커스텀 CSS는 최소화.
- 기본 컨테이너: `mx-auto max-w-2xl space-y-4`.
- 카드: `rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700`.
- 버튼: `rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700`.
- 입력: `rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-900`.
- 모바일 우선 (`sm:` 이상에서 데스크탑 레이아웃).
- **다크 모드 필수**: 배경/텍스트/보더 클래스에는 `dark:` variant를 함께 작성. 안 하면 다크 모드에서 깨짐.

### 에러 처리
- 백엔드: 4xx에는 `{ error: '사람이 읽을 수 있는 메시지' }` JSON 반환.
- 프론트: `apiFetch`가 non-2xx를 throw하므로 `try/catch` + 사용자에게 표시.

### 파일 네이밍
- 컴포넌트: `PascalCase.jsx`
- 유틸/스토어: `camelCase.js`
- 기능 폴더: `kebab-case` 또는 `lowercase` (`todos`, `chat-rooms`).

---

## 6. 작업 전 체크리스트 (AI·사람 공통)

- [ ] 내가 만들 기능과 **동일 이름/경로**를 이미 누군가 작업 중은 아닌지 `src/features/` 확인.
- [ ] `src/core/*` 파일을 수정하려는 충동이 들면 **먼저 멈추고 논의**.
- [ ] 새 npm 의존성 추가는 PR에서 명시 (번들/빌드 영향).
- [ ] DB는 `users` 테이블을 **수정하지 않고** 내 전용 테이블 + FK로 확장.
- [ ] API 경로는 `/api/<내기능>/...` 네임스페이스.
- [ ] 탭 추가는 `tabs.config.js` 한 줄로 끝낼 수 있는지.

---

## 7. 금지 사항 (Don'ts)

- ❌ `users` 테이블에 컬럼 추가 (유저 확장 데이터는 별도 테이블 + FK). 기존 core 필드(`avatar_url`, `status_message`, `role`)는 읽기만.
- ❌ **Core가 feature를 import** (단방향: feature → core만 허용).
- ❌ 다른 feature 폴더 import — 공용 자산 섹션에 있는 것만 예외적으로 재사용.
- ❌ 새 Socket.io 서버 인스턴스 생성 (기존 `io`에 이벤트만 추가).
- ❌ 소켓 이벤트명을 도메인 접두어 없이 짓기 (`message`, `update` 같이 짧은 이름 → 충돌).
- ❌ `localStorage`에 `token` / `theme` 외 키 직접 사용 (필요 시 네임스페이스: `todos:lastFilter`).
- ❌ `core/` 안 파일을 "잠깐" 수정 (슬금슬금 쌓이면 누구도 못 고침).
- ❌ 다크 모드 variant 빠뜨리기 (`bg-white`만 쓰고 `dark:bg-slate-800` 안 쓰기).
- ❌ `--no-verify`, `--force` 같은 우회 플래그로 커밋/푸시.
- ❌ 비밀키/`.env` 커밋.

---

## 8. 빠른 참고 — 경로별 소유자

| 경로 | 의미 | 수정 가능? |
|---|---|---|
| `backend/server.js` | 라우트 마운트 지점 | **자기 기능 라인만 추가** |
| `backend/src/db.js`, `auth.js` | core | ❌ |
| `backend/src/routes/auth.js` | core 인증 | ❌ |
| `backend/src/routes/<기능>.js` | 내 API | ✅ 본인만 |
| `backend/src/features/<기능>/` | 내 스키마/로직 | ✅ 본인만 |
| `frontend/src/App.jsx` | 조립 계층 (라우팅 + 실시간 lifecycle) | ❌ |
| `frontend/src/core/**` | core | ❌ |
| `frontend/src/features/auth\|friends\|chat\|settings/**` | core 기능 | ❌ (공용 자산만 재사용) |
| `frontend/src/features/<내기능>/**` | 내 기능 | ✅ 본인만 |
| `frontend/src/config/tabs.config.js` | 탭 레지스트리 | **자기 탭 라인만 추가** |
| `frontend/src/config/tabs.config.js` | 탭 레지스트리 | **자기 탭 라인만 추가** |

---

## 9. AI 어시스턴트에게

이 저장소에서 작업을 요청받으면:
1. **먼저 이 문서와 `tabs.config.js`, `server.js`를 읽기.**
2. 사용자가 "core를 바꿔달라"고 해도, 위 규칙을 근거로 **대안(기능 폴더 내 해결)을 먼저 제안**.
3. 새 탭/API를 추가할 때는 Section 3, 4의 템플릿을 그대로 따르기.
4. 기존 기능 폴더를 수정하기 전, **그 폴더 안 파일을 먼저 Read**.
5. 변경 범위가 넓어지면(`core` 수정이 불가피하다고 판단되면) 구현 전에 사용자에게 확인.
