# 프로젝트 진행 상황

> 마지막 업데이트: 2026-04-15  
> 현재 단계: **STEP 8 완료** — 파일 업로드·미리보기까지 구현 완료

---

## 완료된 작업

### ✅ STEP 1 — 프로젝트 부트스트랩
- Next.js 16.2 (App Router, TypeScript, Tailwind CSS 4)
- React 19, zod 4, @supabase/supabase-js, @supabase/ssr
- pnpm 워크스페이스 설정 (`packages/ui`, `packages/db`, `packages/events`)
- `features/`, `packages/`, `docs/` 디렉토리 구조 생성
- `CLAUDE.md`, `docs/CONTRIBUTING.md`, `docs/DOMAINS.md` 작성
- `.github/CODEOWNERS`, `.github/pull_request_template.md` 작성
- `.env.example` 작성
- **테스트 통과**: `pnpm type-check` ✅ `pnpm lint` ✅ `localhost:3000 HTTP 200` ✅

### ✅ STEP 2 — 데이터베이스 마이그레이션 V1 + RLS
적용된 마이그레이션 파일:
- `202604150001_auth_workspace.sql` — `user_profiles`, `workspaces`, `workspace_members`, RLS, 트리거
- `202604150002_channels_messages.sql` — `channels`, `channel_members`, `messages`, `reactions`, `files`, `mentions`
- `202604150003_fix_rls_recursion.sql` — `check_workspace_member`, `check_workspace_admin` security definer 함수로 RLS 재귀 해소
- `202604150004_debug_helper.sql` — 디버그용 헬퍼
- `202604150005_workspace_create_rpc.sql` — `create_workspace_with_defaults` RPC (워크스페이스·general채널·owner 원자적 생성)
- `202604150006_realtime_and_fk.sql` — Realtime publication 등록, `messages`/`channel_members`/`workspace_members` → `user_profiles` FK 추가
- `202604150007_workspace_invites.sql` — `workspace_invites` 테이블, `get_workspace_by_invite_token` / `join_workspace_via_invite` RPC
- `202604150008_fix_profile_on_workspace_create.sql` — RPC 내 `user_profiles` upsert (FK 위반 방지)
- `202604150009_realtime_replica_identity.sql` — `messages`, `reactions` REPLICA IDENTITY FULL 설정
- `202604150010_workspace_crud.sql` — `workspace_members.last_visited_at` 컬럼, `record_workspace_visit` / `delete_workspace` RPC
- `202604150011_channels_realtime.sql` — 채널 Realtime publication 등록
- `202604150012_auto_join_public_channel.sql` — 워크스페이스 가입 시 public 채널 자동 참여
- `202604150013_dm_and_unread_rpcs.sql` — DM 채널 생성 RPC, unread count RPC
- `202604150014_search_rpc.sql` — `search_messages` RPC (tsvector 풀텍스트)
- `202604150015_dm_sidebar_on_first_message.sql` — DM 사이드바 표시 트리거
- `202604150016_files_bucket.sql` — Supabase Storage `attachments` 버킷 + RLS 정책
- `packages/db/types.ts` — `npx supabase gen types` 자동 생성 완료
- **테스트 통과**: `supabase db reset` ✅ 테이블 10개 확인 ✅

---

### ✅ STEP 3 — 인증 (Supabase Auth)
담당 도메인: `features/auth/`
- [x] `features/auth/schema.ts` — UserProfile, LoginSchema, UpdateProfileSchema (zod v4)
- [x] `features/auth/queries.ts` — getSession, getProfile, getMyProfile
- [x] `features/auth/actions.ts` — loginWithMagicLink (`next` 파라미터 지원), loginWithGoogle, logout, updateProfile
- [x] `features/auth/components/LoginForm.tsx` — 이메일 매직링크 UI, `next` searchParam 전달
- [x] `app/(auth)/login/page.tsx` — 로그인 페이지 (Slack 퍼플 테마)
- [x] `app/auth/callback/route.ts` — Supabase Auth PKCE 콜백 (`next` 파라미터 리다이렉트)
- [x] `middleware.ts` — 비로그인 → `/login?next={pathname}` 307 리다이렉트, `/invite/*` 허용
- [x] `lib/supabase/server.ts`, `client.ts`, `middleware.ts` — 클라이언트 헬퍼
- **테스트 통과**: 비로그인 → 307 `/login` ✅ `/invite/*` 비로그인 접근 → `/login?next=/invite/...` ✅

### ✅ STEP 4 — 워크스페이스 생성 & 사이드바
담당 도메인: `features/workspace/`
- [x] `features/workspace/schema.ts` — Workspace, CreateWorkspaceSchema, ChannelSummary, WorkspaceInvite, WorkspaceWithRole
- [x] `features/workspace/queries.ts` — getMyWorkspaces, getWorkspaceBySlug, getChannelsForSidebar, getWorkspaceByInviteToken, getMyRoleInWorkspace
- [x] `features/workspace/actions.ts` — createWorkspace, createInvite, joinViaInvite, recordVisit, deleteWorkspace
- [x] `features/workspace/components/Sidebar.tsx` — 채널 목록, DM 목록, unread 배지, 검색 버튼
- [x] `features/workspace/components/WorkspaceSwitcher.tsx` — 드롭다운 워크스페이스 전환, owner 삭제 버튼
- [x] `features/workspace/components/WorkspaceVisitTracker.tsx` — 마운트 시 last_visited_at 갱신
- [x] `features/workspace/components/InviteModal.tsx` — 초대 링크 생성·복사 모달
- [x] `features/workspace/components/DeleteWorkspaceModal.tsx` — 이름 타이핑 확인 후 하드 삭제
- [x] `app/(workspace)/[wsSlug]/layout.tsx` — Sidebar + WorkspaceVisitTracker, 병렬 데이터 조회
- [x] `app/(workspace)/[wsSlug]/page.tsx` — 첫 채널로 자동 리다이렉트
- [x] `app/page.tsx` — last_visited_at 기준 최근 워크스페이스로 자동 이동
- [x] `app/onboarding/page.tsx` — 기존 워크스페이스 여부 무관하게 신규 생성 허용
- [x] `app/invite/[token]/page.tsx` — 초대 토큰 검증, 비로그인 시 next 파라미터 리다이렉트
- **테스트 통과**: 워크스페이스 생성 ✅ 드롭다운 전환 ✅ 초대 링크 수락 ✅ 삭제 이름 확인 모달 ✅

### ✅ STEP 5 — 채널 & 실시간 메시지
담당 도메인: `features/channels/`, `features/messages/`, `features/realtime/`
- [x] `features/channels/schema.ts`, `queries.ts`, `actions.ts`
- [x] `features/messages/schema.ts`, `queries.ts`, `actions.ts`
- [x] `features/realtime/useChannelStream.ts` — **Broadcast 주 경로** + Postgres Changes 폴백 (upsert-with-merge로 파일·리액션 보존)
- [x] `features/realtime/WorkspaceEventsContext.tsx` — 워크스페이스 레벨 Broadcast Context (채널 생성·DM·unread 전파)
- [x] `app/(workspace)/[wsSlug]/c/[channelId]/page.tsx` — SSR 초기 메시지 + 채널 헤더
- **실시간 구현 방식**: Supabase Realtime Broadcast (WebSocket) 주 경로. Postgres Changes는 폴백.
- **테스트 통과**: 두 탭 실시간 메시지 동기화 ✅

### ✅ STEP 6 — 리치 메시지 (마크다운·멘션·스레드·리액션)
담당 도메인: `features/messages/`
- [x] `RichEditor.tsx` — tiptap StarterKit + Placeholder + @mention + 파일 첨부
- [x] `MentionList.tsx` — @mention 드롭다운
- [x] `MessageRenderer.tsx` — tiptap JSON → React 재귀 렌더러
- [x] `ReactionBar.tsx` — 이모지 8종 picker + 낙관적 토글
- [x] `MessageItem.tsx` — 호버 액션 (react/reply/edit/delete), 인라인 편집기
- [x] `ThreadPanel.tsx` — 스레드 패널, `thread:{id}` Broadcast 구독, 리액션 broadcast
- [x] `ChannelView.tsx` — 메시지+스레드+리액션+파일 업로드 통합
- **테스트 통과**: 굵게 렌더 ✅ 멘션 자동완성 ✅ 리액션 실시간 동기화 ✅ 스레드 답글 실시간 ✅

### ✅ STEP 7 — DM + 알림 + 검색
담당 도메인: `features/search/`, `features/notifications/`
- [x] `app/(workspace)/[wsSlug]/dm/[dmId]/page.tsx` — DM 뷰 (ChannelView 재사용)
- [x] `app/(workspace)/[wsSlug]/search/page.tsx` — 풀텍스트 검색 페이지
- [x] `features/search/queries.ts` — `search_messages` RPC 호출
- [x] Sidebar — unread 배지 실시간 업데이트 (`new_message` Broadcast 기반)
- [x] `channel_members.last_read_at` 갱신 (채널 진입 시)
- [x] DM 사이드바 목록 (`get_dm_channels_for_sidebar` RPC)
- **테스트 통과**: DM 전송·수신 ✅ 검색 결과 반환 ✅ unread 배지 실시간 ✅

### ✅ STEP 8 — 파일 업로드 & 미리보기
담당 도메인: `features/files/`
- [x] `202604150016_files_bucket.sql` — `attachments` 버킷 생성, Storage RLS 정책
- [x] `features/files/schema.ts` — FileRecord, FileInsertData (zod)
- [x] `features/files/client.ts` — `uploadFilesToStorage`, `getPublicUrl`, `formatFileSize`
- [x] `features/files/actions.ts` — `insertFileRecords` Server Action
- [x] `features/messages/components/FileAttachments.tsx` — 이미지 인라인 미리보기, 파일 다운로드 링크
- [x] `RichEditor.tsx` — 파일 첨부 버튼 + 드래그앤드롭 + FilePill 미리보기
- [x] `ChannelView.tsx` — 파일 업로드 → DB 레코드 저장 → 실시간 표시 흐름
- **테스트 통과**: 이미지 드래그앤드롭 → 채널 인라인 표시 ✅ 송수신자 즉시 표시 ✅

---

## 환경 정보

| 항목 | 값 |
|------|----|
| Node.js | v24.14.1 |
| pnpm | v10.33.0 |
| Next.js | 16.2.3 |
| React | 19.2.4 |
| Supabase CLI | v2.91.1 |
| 로컬 Supabase URL | `http://127.0.0.1:54321` |
| Supabase Studio | `http://127.0.0.1:54323` |
| DB | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |

---

## 아키텍처 의사결정 기록 (ADR)

| 결정 | 이유 |
|------|------|
| Next.js App Router (no Turbopack) | 안정성 우선, 에이전트 생성 코드 호환성 |
| Supabase Realtime **Broadcast** 주 경로 | Postgres Changes는 로컬 dev에서 RLS + WAL 필터 불안정. Broadcast는 WAL 무관 WebSocket 직접 전달로 신뢰성 높음 |
| Postgres Changes 폴백 유지 | 서버 사이드 insert나 broadcast 누락 시 보조 경로로 동작 |
| `addMessage` upsert-with-merge | Postgres Changes(파일 없는 stub)와 Broadcast(파일 포함) 경주에서 나중에 도착하는 쪽이 기존 데이터를 덮어쓰지 않도록 merge |
| `REPLICA IDENTITY FULL` (migration 009) | Postgres Changes UPDATE/DELETE 시 old row 포함, Realtime 필터 정확도 향상 |
| `messages.body` jsonb (tiptap) | 리치 텍스트 확장성, 마크다운 파싱 불필요 |
| `ts_vector` generated column | 애플리케이션 레이어 없이 DB가 인덱스 자동 유지 |
| zod v4 | 번들 사이즈 감소, parse 성능 향상 |
| 도메인 모듈 경계 | 에이전트 병렬 작업 시 충돌 최소화 |
| ANON_KEY = JWT (eyJ...) 형식 | `sb_publishable_...` 형식은 PostgreSQL RLS `auth.uid()` 미동작. `npx supabase status -o env`의 `ANON_KEY` 값 사용 |
| workspace_members RLS 재귀 수정 (migration 003) | 정책 내 서브쿼리 대신 `security definer` 함수(`check_workspace_member`, `check_workspace_admin`) 사용 |
| `getChannelsForSidebar` 2단계 쿼리 | migration 006에서 `channel_members.user_id`에 FK 2개 추가 후 PostgREST embed가 중복 행 반환. channel_members → channel_ids → channels 순으로 분리 |
| `getMyWorkspaces` 2단계 쿼리 | 동일 이유. workspace_members → workspace_ids → workspaces 순으로 분리 |
| 토큰 기반 초대 링크 | 이메일 발송 인프라 불필요, 로컬 dev에서 즉시 동작, 7일 만료 |
| `security definer` RPC (초대·삭제·방문기록) | RLS를 우회해 원자적 다중 테이블 조작 필요 |
| `workspace_members.last_visited_at` | 로그인 후 최근 접속 워크스페이스 자동 이동에 활용 |
| 워크스페이스 삭제 하드 삭제 + CASCADE | `workspaces` 삭제 → channels/messages/reactions 전체 cascade. 즉각적이고 단순함 |
| Supabase Storage `attachments` 버킷 (public) | 이미지 공개 URL로 직접 표시. 미리보기 생성 없이 단순한 구현 |
| 클라이언트 직접 Storage 업로드 | Server Action 경유 시 메모리 부담. 클라이언트 → Storage 직접 업로드 후 메타데이터만 Server Action으로 저장 |
