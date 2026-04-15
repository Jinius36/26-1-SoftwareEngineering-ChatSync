-- Migration 013: DM 채널 RPCs + 읽음 상태 RPCs

-- RPC: DM 채널 생성 또는 기존 채널 반환
-- 두 user_id를 정렬하여 결정론적 채널명 생성 → unique constraint 활용
create or replace function public.create_or_get_dm_channel(
  p_workspace_id uuid,
  p_target_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_channel_id uuid;
  v_dm_name    text;
begin
  -- 자기 자신에게 DM 불가
  if auth.uid() = p_target_user_id then
    return jsonb_build_object('error', '자기 자신과 DM을 시작할 수 없습니다');
  end if;

  -- 현재 사용자가 워크스페이스 멤버인지 확인
  if not exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id and user_id = auth.uid()
  ) then
    return jsonb_build_object('error', '워크스페이스 멤버가 아닙니다');
  end if;

  -- 대상 사용자가 워크스페이스 멤버인지 확인
  if not exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id and user_id = p_target_user_id
  ) then
    return jsonb_build_object('error', '대상 사용자가 워크스페이스 멤버가 아닙니다');
  end if;

  -- DM 채널명: 두 user_id를 사전순 정렬하여 결정론적으로 생성
  v_dm_name := least(auth.uid()::text, p_target_user_id::text)
             || ':'
             || greatest(auth.uid()::text, p_target_user_id::text);

  -- 기존 DM 채널 조회
  select id into v_channel_id
  from public.channels
  where workspace_id = p_workspace_id
    and type = 'dm'
    and name = v_dm_name;

  if v_channel_id is not null then
    -- 현재 사용자가 channel_members에 없으면 추가 (재가입 케이스)
    insert into public.channel_members (channel_id, user_id)
    values (v_channel_id, auth.uid())
    on conflict (channel_id, user_id) do nothing;
    return jsonb_build_object('channelId', v_channel_id);
  end if;

  -- user_profiles FK 위반 방지: 두 사용자의 프로필 행이 없으면 생성
  insert into public.user_profiles (id, display_name)
  select u.id, coalesce(u.raw_user_meta_data->>'full_name', split_part(u.email, '@', 1))
  from auth.users u
  where u.id in (auth.uid(), p_target_user_id)
  on conflict (id) do nothing;

  -- 새 DM 채널 생성
  insert into public.channels (workspace_id, name, type, created_by)
  values (p_workspace_id, v_dm_name, 'dm', auth.uid())
  returning id into v_channel_id;

  -- 두 사용자 모두 channel_members에 추가
  insert into public.channel_members (channel_id, user_id)
  values
    (v_channel_id, auth.uid()),
    (v_channel_id, p_target_user_id)
  on conflict (channel_id, user_id) do nothing;

  return jsonb_build_object('channelId', v_channel_id);
end;
$$;

-- RPC: 사이드바용 DM 채널 목록 (파트너 프로필 포함)
create or replace function public.get_dm_channels_for_sidebar(p_workspace_id uuid)
returns table(
  channel_id      uuid,
  partner_id      uuid,
  partner_name    text,
  partner_avatar  text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    c.id                                    as channel_id,
    cm_partner.user_id                      as partner_id,
    coalesce(up.display_name, 'Unknown')    as partner_name,
    up.avatar_url                           as partner_avatar
  from public.channels c
  join public.channel_members cm_me
    on cm_me.channel_id = c.id and cm_me.user_id = auth.uid()
  join public.channel_members cm_partner
    on cm_partner.channel_id = c.id and cm_partner.user_id != auth.uid()
  left join public.user_profiles up
    on up.id = cm_partner.user_id
  where c.workspace_id = p_workspace_id
    and c.type = 'dm'
    and not c.is_archived
  order by c.created_at desc;
end;
$$;

-- RPC: 워크스페이스 내 채널별 읽지 않은 메시지 수
-- (parent_id IS NULL → 스레드 답글 제외, 본인 메시지 제외)
create or replace function public.get_unread_counts(p_workspace_id uuid)
returns table(channel_id uuid, unread_count bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    cm.channel_id,
    count(m.id) as unread_count
  from public.channel_members cm
  join public.channels c on c.id = cm.channel_id
  left join public.messages m
    on  m.channel_id  = cm.channel_id
    and m.created_at  > cm.last_read_at
    and m.user_id    != auth.uid()
    and m.deleted_at  is null
    and m.parent_id   is null
  where cm.user_id = auth.uid()
    and c.workspace_id = p_workspace_id
    and not c.is_archived
  group by cm.channel_id;
end;
$$;

-- RPC: 채널 읽음 표시 (last_read_at = now())
create or replace function public.mark_channel_read(p_channel_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.channel_members
  set last_read_at = now()
  where channel_id = p_channel_id
    and user_id    = auth.uid();
end;
$$;
