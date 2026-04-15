-- Realtime Postgres Changes 필터가 올바르게 동작하려면
-- REPLICA IDENTITY FULL이 필요하다.
-- DEFAULT 설정(PK만)에서는 UPDATE/DELETE 시 변경 전 값(old row)이
-- WAL에 포함되지 않아 Realtime 서버가 필터를 적용하지 못할 수 있다.
alter table public.messages  replica identity full;
alter table public.reactions replica identity full;
