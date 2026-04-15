@AGENTS.md

# Slack Clone — 에이전트·기여자 온보딩 가이드

> **새 에이전트라면 이 순서로 읽으세요:**
> 1. 이 파일 (`CLAUDE.md`) — 규칙·명령어
> 2. `docs/STATUS.md` — 현재 진행 상황 & 남은 작업
> 3. `docs/ARCHITECTURE.md` — 전체 구조 상세
> 4. 작업할 `features/<domain>/README.md` — 도메인 계약

---

## 프로젝트 개요

**Slack 클론** — Next.js 16 (App Router) + Supabase (Postgres / Auth / Realtime / Storage).  
워크스페이스·채널·DM·실시간 메시지·파일 업로드·검색 핵심 기능 구현 완료.  
도메인 모듈 경계를 엄격히 유지해 병렬 기여 충돌을 최소화합니다.

- 명세 원천: `slack_workspace_architecture_spec.html` (프로젝트 루트 상위 디렉토리)
- 현재 완료 단계: **STEP 8/8** (전 범위 완료) → `docs/STATUS.md` 참고

---

## 빠른 시작

```bash
# 1. 의존성 설치
pnpm install

# 2. 로컬 Supabase 시작 (Docker Desktop 필요)
npx supabase start

# 3. 환경 변수 설정 (supabase start 출력값으로 채우기)
cp .env.example .env.local

# 4. 개발 서버
pnpm dev   # → http://localhost:3000
```

---

## 디렉토리 구조

```
slack-clone/
├── app/                          # Next.js App Router 라우트
│   ├── (auth)/                   # 로그인/가입 (STEP 3)
│   ├── (workspace)/[wsSlug]/     # 워크스페이스 레이아웃 (STEP 4)
│   │   ├── c/[channelId]/        # 채널 뷰 (STEP 5)
│   │   ├── dm/[dmId]/            # DM 뷰 (STEP 7)
│   │   └── search/               # 검색 (STEP 7)
│   └── api/
│       ├── agents/               # 에이전트 webhook (STEP 9)
│       └── mcp/                  # MCP 서버 (STEP 9)
├── features/                     # ★ 도메인 모듈 (CODEOWNERS 단위)
│   ├── auth/                     # 세션, 프로필
│   ├── workspace/                # 워크스페이스 CRUD, 초대
│   ├── channels/                 # 채널/멤버십/권한
│   ├── messages/                 # 메시지/스레드/리액션/멘션
│   ├── realtime/                 # Supabase Realtime 구독 훅
│   ├── files/                    # 업로드, 미리보기
│   ├── search/                   # tsvector 풀텍스트 검색
│   ├── notifications/            # 알림/DND/키워드
│   └── agents/                   # 봇 런타임, MCP 도구
├── packages/
│   ├── ui/                       # 공용 컴포넌트 (shadcn/ui)
│   ├── db/                       # Supabase 자동생성 타입 (편집 금지)
│   └── events/                   # 이벤트 페이로드 타입 계약
├── supabase/
│   ├── migrations/               # SQL 마이그레이션 (순차 적용)
│   └── seed.sql
└── docs/
    ├── STATUS.md                 # ★ 진행 상황 & 남은 작업
    ├── ARCHITECTURE.md           # 전체 아키텍처 상세
    ├── DOMAINS.md                # 도메인별 공개 계약 (테이블/액션/이벤트)
    └── CONTRIBUTING.md           # 기여 가이드
```

---

## 각 `features/*` 모듈 내부 파일 규칙

```
features/<domain>/
  schema.ts     # zod 스키마 — DB·API·UI 타입의 단일 소스
  queries.ts    # 서버 읽기 (RSC, Server Actions 내부)
  actions.ts    # 서버 쓰기 (Server Actions, RLS 적용)
  events.ts     # Realtime 이벤트 타입 + 구독 헬퍼
  components/   # 도메인 전용 UI 컴포넌트
  README.md     # 오너, 공개 계약, 확장 포인트
```

---

## 핵심 규칙 (위반 시 PR 리젝)

1. **타입 단일 소스**: 모든 타입은 `features/*/schema.ts`의 zod 스키마에서 `z.infer<>` 로 추출. 별도 interface 선언 금지.
2. **DB 접근 위치**: `Server Components` 또는 `Server Actions` 에서만. 클라이언트에서 직접 Supabase 쿼리 금지 (Realtime 구독 훅 제외).
3. **`packages/db/types.ts` 편집 금지**: `npx supabase gen types typescript --local 2>/dev/null > packages/db/types.ts` 로만 재생성.
4. **마이그레이션 파일명**: `YYYYMMDDHHMM_<domain>_<desc>.sql` — 도메인 접두로 충돌 감지.
5. **한 PR = 한 도메인**: `features/*` 폴더 하나만 건드리는 것이 원칙. 공용 변경은 `packages/*` PR로 분리.
6. **커밋 전 필수**: `pnpm lint && pnpm type-check` 통과.

---

## 주요 명령어

```bash
pnpm dev                                              # 개발 서버 (localhost:3000)
pnpm build                                            # 프로덕션 빌드
pnpm lint                                             # ESLint
pnpm type-check                                       # tsc --noEmit

npx supabase start                                    # 로컬 Supabase 시작
npx supabase stop                                     # 로컬 Supabase 중지
npx supabase status                                   # 실행 상태 + API 키 확인
npx supabase db reset                                 # 마이그레이션 전체 재적용 + seed
npx supabase gen types typescript --local 2>/dev/null > packages/db/types.ts
```

---

## AI 에이전트 작업 지침

- 작업 전 `docs/STATUS.md` 읽고 현재 완료 단계 파악
- 담당 도메인의 `features/<domain>/README.md` 읽고 공개 계약 확인
- 새 마이그레이션 추가 시 → `docs/DOMAINS.md` 테이블 목록 동시 업데이트
- 작업 완료 시 → `docs/STATUS.md`의 체크박스 업데이트
- `packages/db/types.ts`는 마이그레이션 후 자동 재생성 명령으로만 갱신
