-- channels 테이블 Realtime 활성화
-- UPDATE 이벤트에서 filter가 동작하려면 REPLICA IDENTITY FULL 필요
alter publication supabase_realtime add table public.channels;
alter table public.channels replica identity full;

-- 채널명 한글 허용: 기존 unique constraint는 그대로 유지
-- (이름 유효성은 애플리케이션 레이어에서 검증)
