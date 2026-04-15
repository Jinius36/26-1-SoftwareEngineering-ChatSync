-- workspace_invites 테이블
create table public.workspace_invites (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  token        text not null unique default encode(gen_random_bytes(32), 'hex'),
  created_by   uuid not null references auth.users(id),
  expires_at   timestamptz not null default now() + interval '7 days',
  max_uses     int,
  use_count    int not null default 0,
  created_at   timestamptz not null default now()
);

-- RLS: 토큰 조회는 누구나 가능 (초대 링크 접근), 생성/삭제는 admin/owner만
alter table public.workspace_invites enable row level security;

create policy "anyone can read invites by token"
  on public.workspace_invites for select
  using (true);

create policy "workspace admins can manage invites"
  on public.workspace_invites for all
  using (check_workspace_admin(workspace_id, auth.uid()));

-- RPC 1: 토큰으로 워크스페이스 정보 조회 (비로그인도 가능, security definer)
create or replace function public.get_workspace_by_invite_token(p_token text)
returns table(workspace_id uuid, workspace_name text, workspace_slug text, valid boolean)
language plpgsql security definer set search_path = public as $$
begin
  return query
  select
    w.id,
    w.name,
    w.slug,
    (wi.expires_at > now() and (wi.max_uses is null or wi.use_count < wi.max_uses)) as valid
  from public.workspace_invites wi
  join public.workspaces w on w.id = wi.workspace_id
  where wi.token = p_token;
end;
$$;

-- RPC 2: 초대 수락 → workspace_members + general 채널 insert (인증된 사용자만)
create or replace function public.join_workspace_via_invite(p_token text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_workspace_id uuid;
  v_workspace_slug text;
  v_valid boolean;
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
