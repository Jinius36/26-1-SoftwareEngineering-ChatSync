# Slack Clone

Next.js 16 (App Router) + Supabase (Postgres / Auth / Realtime / Storage) 로 구현한 Slack 핵심 기능 클론.

## 기능

- 워크스페이스 생성·전환·삭제, 토큰 기반 초대 링크
- 퍼블릭/프라이빗 채널, DM (1:1)
- 실시간 메시지 (Supabase Realtime Broadcast)
- 리치 텍스트 에디터 (tiptap) — 굵게·기울임·코드블록·@멘션
- 스레드 답글, 이모지 리액션
- 파일 첨부·드래그앤드롭, 이미지 인라인 미리보기
- 풀텍스트 메시지 검색
- 실시간 unread 배지

## 시작하기

### 사전 요구사항

- Node.js 20+
- pnpm
- Docker Desktop (로컬 Supabase용)
- Supabase CLI

### 설치

```bash
git clone <repo-url>
cd slack-clone
pnpm install
```

### 로컬 Supabase 시작

```bash
npx supabase start
```

출력된 값으로 `.env.local` 작성:

```bash
cp .env.example .env.local
```

`.env.local` 필수 항목:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key — eyJ... 형식>
```

> **주의**: `npx supabase status -o env` 출력의 `ANON_KEY` 값을 사용하세요.  
> `sb_publishable_...` 형식은 PostgreSQL RLS `auth.uid()` 와 호환되지 않습니다.

### DB 마이그레이션 적용

```bash
npx supabase db reset
```

### 개발 서버 실행

```bash
pnpm dev
```

`http://localhost:3000` 접속 후 이메일 매직링크로 가입·로그인.

---

## 주요 명령어

```bash
pnpm dev                    # 개발 서버
pnpm build                  # 프로덕션 빌드
pnpm lint                   # ESLint
pnpm type-check             # TypeScript 타입 검사

npx supabase start          # 로컬 Supabase 시작
npx supabase stop           # 로컬 Supabase 중지
npx supabase db reset       # 마이그레이션 전체 재적용 + seed
npx supabase status         # 실행 상태 + API 키 확인
```

---

## 프로젝트 구조

```
slack-clone/
├── app/                        # Next.js App Router
│   ├── (auth)/                 # 로그인
│   ├── (workspace)/[wsSlug]/   # 워크스페이스 레이아웃
│   │   ├── c/[channelId]/      # 채널 뷰
│   │   ├── dm/[dmId]/          # DM 뷰
│   │   └── search/             # 검색
│   └── invite/[token]/         # 초대 수락
├── features/                   # 도메인 모듈
│   ├── auth/
│   ├── workspace/
│   ├── channels/
│   ├── messages/
│   ├── realtime/
│   ├── files/
│   ├── search/
│   └── notifications/
├── supabase/
│   ├── migrations/             # SQL 마이그레이션 (16개)
│   └── seed.sql
└── docs/
    ├── ARCHITECTURE.md
    ├── DOMAINS.md
    ├── STATUS.md
    └── CONTRIBUTING.md
```

## 문서

- [아키텍처 상세](docs/ARCHITECTURE.md)
- [도메인 계약 명세](docs/DOMAINS.md)
- [진행 상황](docs/STATUS.md)
- [기여 가이드](docs/CONTRIBUTING.md)
