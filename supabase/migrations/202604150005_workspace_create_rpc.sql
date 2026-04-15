-- ============================================================
-- 워크스페이스 생성 RPC
--
-- 이유: PostgREST의 INSERT→SELECT RLS 동작
--   insert().select()는 INSERT 후 SELECT 정책을 적용하는데
--   아직 workspace_members에 없으면 행이 보이지 않아
--   "new row violates row-level security policy" 에러 발생.
--
-- 해결: security definer 함수로 모든 단계를 원자적으로 처리.
--   workspace 생성 → member 등록 → #general 채널 생성 → 채널 멤버 등록
-- ============================================================

create or replace function public.create_workspace_with_defaults(
  p_name      text,
  p_slug      text,
  p_user_id   uuid
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_workspace_id  uuid;
  v_channel_id    uuid;
begin
  -- 슬러그 중복 확인
  if exists (select 1 from public.workspaces where slug = p_slug) then
    raise exception 'slug_already_exists';
  end if;

  -- 1. 워크스페이스 생성
  insert into public.workspaces (name, slug, created_by)
  values (p_name, p_slug, p_user_id)
  returning id into v_workspace_id;

  -- 2. 생성자를 owner로 등록
  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, p_user_id, 'owner');

  -- 3. 기본 채널 #general 생성
  insert into public.channels (workspace_id, name, type, created_by)
  values (v_workspace_id, 'general', 'public', p_user_id)
  returning id into v_channel_id;

  -- 4. 생성자를 채널 멤버로 등록
  insert into public.channel_members (channel_id, user_id)
  values (v_channel_id, p_user_id);

  return json_build_object(
    'workspace_id',   v_workspace_id,
    'workspace_slug', p_slug,
    'channel_id',     v_channel_id
  );
end;
$$;

-- 인증된 사용자만 호출 가능
revoke all on function public.create_workspace_with_defaults(text, text, uuid) from public;
grant execute on function public.create_workspace_with_defaults(text, text, uuid) to authenticated;
