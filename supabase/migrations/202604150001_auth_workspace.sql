-- ============================================================
-- STEP 2 Migration 1: auth / workspace / user_profiles
-- ============================================================

-- user_profiles: auth.users 와 1:1 연결
create table public.user_profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url  text,
  timezone    text not null default 'Asia/Seoul',
  status_text text,
  status_emoji text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- workspaces
create table public.workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  icon_url    text,
  description text,
  created_by  uuid not null references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint workspaces_slug_format check (slug ~ '^[a-z0-9][a-z0-9\-]{1,48}[a-z0-9]$')
);

-- workspace_members
create type public.workspace_role as enum ('owner', 'admin', 'member', 'guest');

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         public.workspace_role not null default 'member',
  joined_at    timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

-- ── Indexes ──────────────────────────────────────────────────
create index on public.workspace_members(user_id);

-- ── Updated_at trigger ───────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

create trigger trg_workspaces_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

-- ── RLS ──────────────────────────────────────────────────────
alter table public.user_profiles     enable row level security;
alter table public.workspaces        enable row level security;
alter table public.workspace_members enable row level security;

-- user_profiles: 자신의 프로필은 본인만 수정, 같은 워크스페이스 멤버는 읽기 가능
create policy "profiles_select_same_workspace" on public.user_profiles
  for select using (
    id = auth.uid()
    or exists (
      select 1 from public.workspace_members wm1
      join public.workspace_members wm2 on wm1.workspace_id = wm2.workspace_id
      where wm1.user_id = auth.uid() and wm2.user_id = user_profiles.id
    )
  );

create policy "profiles_insert_own" on public.user_profiles
  for insert with check (id = auth.uid());

create policy "profiles_update_own" on public.user_profiles
  for update using (id = auth.uid());

-- workspaces: 멤버만 조회 가능
create policy "workspaces_select_member" on public.workspaces
  for select using (
    exists (
      select 1 from public.workspace_members
      where workspace_id = workspaces.id and user_id = auth.uid()
    )
  );

create policy "workspaces_insert_auth" on public.workspaces
  for insert with check (auth.uid() is not null and created_by = auth.uid());

create policy "workspaces_update_owner" on public.workspaces
  for update using (
    exists (
      select 1 from public.workspace_members
      where workspace_id = workspaces.id
        and user_id = auth.uid()
        and role in ('owner', 'admin')
    )
  );

-- workspace_members: 멤버 목록은 같은 워크스페이스 멤버가 조회
create policy "ws_members_select" on public.workspace_members
  for select using (
    exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = workspace_members.workspace_id
        and wm.user_id = auth.uid()
    )
  );

create policy "ws_members_insert_owner" on public.workspace_members
  for insert with check (
    -- 자기 자신을 owner로 추가(워크스페이스 생성 시) 또는 owner/admin이 초대
    user_id = auth.uid()
    or exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = workspace_members.workspace_id
        and wm.user_id = auth.uid()
        and wm.role in ('owner', 'admin')
    )
  );

create policy "ws_members_delete_owner" on public.workspace_members
  for delete using (
    exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = workspace_members.workspace_id
        and wm.user_id = auth.uid()
        and wm.role in ('owner', 'admin')
    )
    or user_id = auth.uid() -- 본인 탈퇴
  );

-- ── Auth hook: 회원가입 시 user_profiles 자동 생성 ────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
