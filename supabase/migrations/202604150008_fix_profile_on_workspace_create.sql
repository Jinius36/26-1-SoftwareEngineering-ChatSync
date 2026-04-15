-- create_workspace_with_defaults 수정:
-- db reset 후 기존 auth 유저의 user_profiles 행이 없을 수 있으므로
-- workspace 생성 전에 user_profiles를 upsert한다.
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

  -- 0. user_profiles 자동 생성 (없는 경우에만 — auth.users 이메일에서 display_name 추출)
  insert into public.user_profiles (id, display_name)
  select p_user_id, coalesce(
    raw_user_meta_data->>'full_name',
    split_part(email, '@', 1)
  )
  from auth.users
  where id = p_user_id
  on conflict (id) do nothing;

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

-- join_workspace_via_invite도 동일하게 수정
create or replace function public.join_workspace_via_invite(p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_workspace_id   uuid;
  v_workspace_slug text;
  v_valid          boolean;
  v_already_member boolean;
begin
  select workspace_id, workspace_slug, valid
  into v_workspace_id, v_workspace_slug, v_valid
  from public.get_workspace_by_invite_token(p_token);

  if not found then
    return jsonb_build_object('error', '유효하지 않은 초대 링크입니다');
  end if;
  if not v_valid then
    return jsonb_build_object('error', '만료되었거나 사용 횟수가 초과된 초대 링크입니다');
  end if;

  -- user_profiles 자동 생성 (없는 경우에만)
  insert into public.user_profiles (id, display_name)
  select auth.uid(), coalesce(
    raw_user_meta_data->>'full_name',
    split_part(email, '@', 1)
  )
  from auth.users
  where id = auth.uid()
  on conflict (id) do nothing;

  select exists(
    select 1 from public.workspace_members
    where workspace_id = v_workspace_id and user_id = auth.uid()
  ) into v_already_member;

  if v_already_member then
    return jsonb_build_object('success', true, 'already_member', true, 'workspace_slug', v_workspace_slug);
  end if;

  -- 워크스페이스 멤버 추가
  insert into public.workspace_members(workspace_id, user_id, role)
  values (v_workspace_id, auth.uid(), 'member')
  on conflict do nothing;

  -- general 채널 멤버 추가 (있는 경우)
  insert into public.channel_members(channel_id, user_id)
  select c.id, auth.uid()
  from public.channels c
  where c.workspace_id = v_workspace_id and c.name = 'general'
  on conflict do nothing;

  -- use_count 증가
  update public.workspace_invites
  set use_count = use_count + 1
  where token = p_token;

  return jsonb_build_object('success', true, 'workspace_slug', v_workspace_slug);
end;
$$;
