# 아키텍처 상세

## 기술 스택

| 레이어 | 기술 | 역할 |
|--------|------|------|
| 프론트엔드 | Next.js 16 App Router | SSR + RSC + Server Actions |
| 스타일 | Tailwind CSS 4 + shadcn/ui | 디자인 시스템 |
| 백엔드 | Supabase (Postgres 15) | DB, RLS, Auth, Storage |
| 실시간 | Supabase Realtime Broadcast | WebSocket 직접 전달 (주 경로) |
| 실시간 폴백 | Supabase Realtime Postgres Changes | WAL 기반 (보조) |
| 파일 | Supabase Storage (S3 호환) | 첨부파일 (`attachments` 버킷) |
| 인증 | Supabase Auth | 매직링크, OAuth |
| 타입 | TypeScript 5 + zod 4 | 런타임 검증 |

---

## 데이터 흐름

### 메시지 전송 흐름
```
클라이언트 RichEditor (tiptap JSON)
  → sendMessage() Server Action
    → Supabase DB INSERT (RLS 적용)
      → [파일이 있으면] uploadFilesToStorage() → Storage 직접 업로드
        → insertFileRecords() Server Action → files 테이블 INSERT
      → SELECT (user_profiles, reactions, files 포함)
        → addMessage() 로컬 즉시 표시
        → broadcastNewMessage() → channel:{id} Broadcast 발신
          → 다른 구독자의 useChannelStream "new_message" 수신
            → addMessage() upsert-with-merge 반영

※ Postgres Changes (폴백): broadcast 누락 시 INSERT 이벤트로 보조 수신
※ addMessage는 upsert-with-merge: 나중에 도착해도 files/reactions 보존
```

### 파일 업로드 흐름
```
RichEditor 파일 첨부 (버튼 또는 드래그앤드롭)
  → pendingFiles 로컬 상태에 추가 (FilePill 미리보기)
  → 전송 버튼
    → sendMessage() → messageId 획득
    → uploadFilesToStorage(files, channelId)
        → Supabase Storage: attachments/{channelId}/{uuid}.ext 업로드
    → insertFileRecords(messageId, uploaded) Server Action
        → files 테이블 INSERT (storage_path, filename, mime_type, size_bytes)
    → SELECT 메시지 + files JOIN
    → addMessage(msgWithFiles) + broadcastNewMessage(msgWithFiles)
```

### 리액션 토글 흐름
```
ReactionBar 이모지 클릭
  → patchMessage() 로컬 낙관적 업데이트
  → broadcastReactionToggle(messageId, emoji, userId) 발신
    → 다른 구독자의 useChannelStream "reaction_toggle" 수신
      → patchMessage() + buildReactionUpdater() 동일 업데이트 적용
  → toggleReaction() Server Action (DB INSERT/DELETE)
```

### 스레드 답글 흐름
```
ThreadPanel RichEditor
  → sendThreadReply() Server Action (parent_id 포함 INSERT)
    → 클라이언트에서 새 답글 SELECT (files 포함)
      → addReply() 로컬 즉시 표시
      → thread:{parentId} Broadcast "new_reply" 발신
        → 같은 스레드를 열고 있는 다른 구독자 즉시 수신

스레드 내 리액션도 thread:{parentId} Broadcast "reaction_toggle" 경유
```

### 워크스페이스 초대 흐름
```
[Sidebar] "멤버 초대" 클릭 (owner/admin)
  → createInvite(workspaceId) Server Action
    → workspace_invites INSERT → token 반환
      → InviteModal: http://localhost:3000/invite/<token> 표시

[초대받은 사용자]
  → /invite/[token] 접근
    → 비로그인 → /login?next=/invite/<token> 리다이렉트
    → 로그인 완료 → /invite/<token> 복귀
      → joinViaInvite(token) Server Action
        → join_workspace_via_invite RPC (security definer)
          → workspace_members INSERT
          → channel_members INSERT (#general)
          → use_count++
        → /{wsSlug} 리다이렉트
```

### 워크스페이스 자동 이동 흐름
```
로그인 후 / 접속
  → getMyWorkspaces() (last_visited_at DESC NULLS LAST)
    → 워크스페이스 있음 → /{slug} 리다이렉트
    → 없음 → /onboarding

워크스페이스 진입 시
  → WorkspaceVisitTracker useEffect
    → recordVisit(workspaceId) Server Action
      → record_workspace_visit RPC → last_visited_at = now()
```

---

## DB 스키마

### 테이블 관계
```
auth.users (Supabase 관리)
  ├── user_profiles (1:1)
  ├── workspaces.created_by
  ├── workspace_members (N:M)   ← last_visited_at 컬럼 포함
  │   └── workspaces
  ├── workspace_invites          ← 토큰 기반 초대 (7일 만료)
  │   └── workspaces
  ├── channel_members (N:M)
  │   └── channels → workspaces
  └── messages
      ├── reactions
      ├── files                  ← Supabase Storage 메타데이터
      └── mentions
```

### 핵심 컬럼 설계

**messages**
```sql
body        jsonb       -- tiptap JSON { type: "doc", content: [...] }
body_text   text        -- generated: body->>'text' (검색·표시용)
ts_vector   tsvector    -- generated: to_tsvector('simple', body->>'text')
parent_id   uuid        -- NULL = 일반 메시지, NOT NULL = 스레드 답글
deleted_at  timestamptz -- NULL = 정상, NOT NULL = 소프트 삭제
```

**files**
```sql
message_id   uuid   -- → messages.id (on delete set null)
uploaded_by  uuid   -- → auth.users.id
storage_path text   -- attachments/{channelId}/{uuid}.ext
filename     text   -- 원본 파일명
mime_type    text   -- image/png, application/pdf 등
size_bytes   bigint
```

**workspace_members**
```sql
role            workspace_role  -- owner / admin / member / guest
joined_at       timestamptz
last_visited_at timestamptz     -- 마지막 접속 시각 (자동 이동 정렬 기준)
```

**workspace_invites**
```sql
token       text        -- 64자 hex (gen_random_bytes(32))
expires_at  timestamptz -- 기본 7일
max_uses    int         -- NULL = 무제한
use_count   int         -- 수락 횟수 카운터
```

**workspace_role enum**
```
owner   -- 모든 권한 + 삭제
admin   -- 멤버 관리, 채널 관리, 초대
member  -- 기본 멤버
guest   -- 지정 채널만
```

**channel_type enum**
```
public  -- 워크스페이스 전체 검색 가능, 자유 가입
private -- 초대제, 내용 비공개
dm      -- 1:1 또는 그룹 DM
```

---

## RLS 설계 원칙

1. **워크스페이스 경계**: 모든 데이터는 `workspace_members` 조인으로 격리
2. **채널 경계**: `channel_members` 조인으로 프라이빗 채널 격리
3. **헬퍼 함수**: `check_workspace_member()`, `check_workspace_admin()` — `security definer`로 RLS 재귀 해소
4. **security definer RPC**: 원자적 다중 테이블 조작이 필요한 경우 (초대 수락, 워크스페이스 생성/삭제, 방문 기록) RLS를 우회해 실행

```sql
-- 채널 SELECT 정책 예시
create policy "channels_select" on public.channels for select using (
  public.check_workspace_member(workspace_id)
  and (type = 'public' or public.is_channel_member(id))
);
```

---

## 실시간 아키텍처

### Broadcast (주 경로)
```
features/realtime/useChannelStream.ts
  └── supabase.channel("channel:{channelId}", { broadcast: { self: false } })
        .on("broadcast", { event: "new_message" }, handler)   -- addMessage() upsert-with-merge
        .on("broadcast", { event: "reaction_toggle" }, handler)
        .subscribe()

features/realtime/WorkspaceEventsContext.tsx
  └── supabase.channel("workspace:{workspaceId}", { broadcast: { self: true } })
        .on("broadcast", { event: "new_channel" }, handler)
        .on("broadcast", { event: "new_dm" }, handler)
        .on("broadcast", { event: "new_message" }, handler)   -- unread 배지
        .subscribe()

features/messages/components/ThreadPanel.tsx
  └── supabase.channel("thread:{parentId}", { broadcast: { self: false } })
        .on("broadcast", { event: "new_reply" }, handler)
        .on("broadcast", { event: "reaction_toggle" }, handler)
        .subscribe()
```

**동작 원리**: 송신자가 DB INSERT 후 직접 `channel.send(broadcast)` → 수신자 WebSocket으로 즉시 전달. WAL·RLS 필터 의존 없음 → 로컬 dev 환경에서 가장 안정적.

### Postgres Changes (폴백)
```
supabase.channel("channel:{channelId}")
  .on("postgres_changes",
      { event: "INSERT", schema: "public", table: "messages" },
      async (payload) => {
        if (payload.new.channel_id !== channelId) return;
        if (payload.new.parent_id) return;  // 스레드 답글 제외
        addMessage(baseMsg);                // 즉시 stub 표시
        // SELECT 후 addMessage() upsert-with-merge로 보완
      })
```

- `REPLICA IDENTITY FULL` 설정 (migration 009)으로 old row 포함한 WAL 전달
- 채널 필터는 클라이언트에서 수동 체크 (서버 사이드 필터 불안정)

### upsert-with-merge 패턴
```typescript
// addMessage / addReply 공통 로직
const merged = {
  ...existing,
  ...incoming,
  user_profiles: incoming.user_profiles ?? existing.user_profiles,
  reactions: incoming.reactions?.length > 0 ? incoming.reactions : existing.reactions,
  files: incoming.files?.length > 0 ? incoming.files : existing.files,
};
```

Postgres Changes(파일 없는 stub) → Broadcast(파일 포함) 경주 상황에서 파일 데이터가 유실되지 않도록 보호.

---

## 타입 흐름

```
supabase gen types → packages/db/types.ts (자동, 편집 금지)
                              ↓
features/*/schema.ts (zod 스키마 정의)
  z.infer<typeof MessageSchema>
  WorkspaceWithRole (plain TypeScript type — DB 조인 결과)
                              ↓
features/*/queries.ts    features/*/actions.ts
    (Server읽기)              (Server쓰기)
                              ↓
                    app/ 라우트 & 컴포넌트
```

---

## 도메인 모듈 공개 계약

각 도메인의 외부 노출 API는 `docs/DOMAINS.md` 참고.  
도메인 간 직접 import 금지 — 공용 타입은 `packages/events/` 경유.

```
✅ features/messages/actions.ts → packages/db/types.ts  (허용)
✅ features/messages/actions.ts → packages/events/      (허용)
❌ features/messages/actions.ts → features/channels/    (금지 — 도메인 간 직접 참조)
```

---

## 로컬 개발 포트

| 서비스 | URL |
|--------|-----|
| Next.js | http://localhost:3000 |
| Supabase API | http://127.0.0.1:54321 |
| Supabase Studio | http://127.0.0.1:54323 |
| Supabase Mailpit | http://127.0.0.1:54324 |
| Postgres | postgresql://postgres:postgres@127.0.0.1:54322/postgres |
