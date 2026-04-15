# 기여 가이드

## 브랜치 전략
- `main` — 항상 동작하는 상태
- `feat/<domain>/<description>` — 도메인별 기능 브랜치
- `fix/<domain>/<description>` — 버그 수정

## PR 규칙
1. PR 템플릿 `.github/pull_request_template.md` 작성 필수
2. 영향받는 도메인의 `docs/DOMAINS.md` 계약이 변경되었다면 함께 업데이트
3. 새 마이그레이션이 있으면 `supabase db reset` 통과 확인
4. `pnpm lint && pnpm type-check` 통과 필수

## 마이그레이션 규칙
- 파일명: `YYYYMMDDHHMM_<domain>_<desc>.sql`
- 예: `202404150900_channels_add_topic.sql`
- 한 PR에 한 도메인의 마이그레이션만 포함 권장
