-- ============================================================
-- Realtime 활성화 + PostgREST 조인용 FK 추가
--
-- 문제 1: messages, reactions 테이블이 supabase_realtime
--         publication에 없어서 Realtime 구독이 이벤트를 못 받음.
--
-- 문제 2: messages.user_id → auth.users(id) FK는 있지만
--         → public.user_profiles(id) FK가 없어서
--         PostgREST가 messages ↔ user_profiles 조인을 찾지 못함.
--         Realtime 콜백의 SELECT * ... user_profiles(...) 가 실패해
--         새 메시지가 화면에 반영되지 않는다.
-- ============================================================

-- 1. Realtime 구독 대상 테이블 등록
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.reactions;

-- 2. messages → user_profiles 직접 FK (PostgREST 조인 경로 확보)
--    user_profiles.id = auth.users.id 이므로 값은 항상 일치한다.
alter table public.messages
  add constraint messages_user_profiles_fkey
  foreign key (user_id) references public.user_profiles(id) on delete set null;

-- 3. channel_members → user_profiles FK (채널 멤버 목록 조인용)
alter table public.channel_members
  add constraint channel_members_user_profiles_fkey
  foreign key (user_id) references public.user_profiles(id) on delete cascade;

-- 4. workspace_members → user_profiles FK
alter table public.workspace_members
  add constraint workspace_members_user_profiles_fkey
  foreign key (user_id) references public.user_profiles(id) on delete cascade;
