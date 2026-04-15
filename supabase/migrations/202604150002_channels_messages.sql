-- ============================================================
-- STEP 2 Migration 2: channels / messages / reactions / files / mentions
-- ============================================================

-- channel type enum
create type public.channel_type as enum ('public', 'private', 'dm');

-- channels
create table public.channels (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name         text not null,
  type         public.channel_type not null default 'public',
  topic        text,
  description  text,
  is_archived  boolean not null default false,
  created_by   uuid not null references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  -- 퍼블릭/프라이빗 채널은 워크스페이스 내 이름 unique
  constraint channels_unique_name_per_workspace
    unique nulls not distinct (workspace_id, name, type)
);

-- channel_members
create table public.channel_members (
  channel_id   uuid not null references public.channels(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  joined_at    timestamptz not null default now(),
  primary key (channel_id, user_id)
);

-- messages
create table public.messages (
  id          uuid primary key default gen_random_uuid(),
  channel_id  uuid not null references public.channels(id) on delete cascade,
  user_id     uuid not null references auth.users(id),
  parent_id   uuid references public.messages(id) on delete cascade, -- 스레드
  body        jsonb not null default '{"type":"doc","content":[]}',   -- tiptap JSON
  body_text   text generated always as (body->>'text') stored,        -- 풀텍스트용
  edited_at   timestamptz,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  -- tsvector: body_text 대신 body->>'text' 직접 참조 (generated column 중첩 불가)
  ts_vector   tsvector generated always as (
    to_tsvector('simple', coalesce(body->>'text', ''))
  ) stored
);

-- reactions
create table public.reactions (
  message_id  uuid not null references public.messages(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  emoji       text not null,
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

-- files (Supabase Storage 오브젝트 메타)
create table public.files (
  id           uuid primary key default gen_random_uuid(),
  message_id   uuid references public.messages(id) on delete set null,
  uploaded_by  uuid not null references auth.users(id),
  storage_path text not null,
  filename     text not null,
  mime_type    text not null,
  size_bytes   bigint not null,
  created_at   timestamptz not null default now()
);

-- mentions (알림 팬아웃용)
create type public.mention_target as enum ('user', 'channel', 'here', 'everyone');

create table public.mentions (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid not null references public.messages(id) on delete cascade,
  target_type public.mention_target not null,
  target_id   uuid, -- user_id (target_type='user'일 때), null for channel/here/everyone
  created_at  timestamptz not null default now()
);

-- ── Full-text search 인덱스 ──────────────────────────────────
create index messages_ts_vector_idx on public.messages using gin(ts_vector);

-- ── 일반 인덱스 ─────────────────────────────────────────────
create index on public.channels(workspace_id);
create index on public.channel_members(user_id);
create index on public.messages(channel_id, created_at desc);
create index on public.messages(parent_id) where parent_id is not null;
create index on public.messages(user_id);
create index on public.mentions(target_id) where target_id is not null;
create index on public.files(message_id);

-- ── Updated_at triggers ──────────────────────────────────────
create trigger trg_channels_updated_at
  before update on public.channels
  for each row execute function public.set_updated_at();

-- ── RLS ──────────────────────────────────────────────────────
alter table public.channels        enable row level security;
alter table public.channel_members enable row level security;
alter table public.messages        enable row level security;
alter table public.reactions       enable row level security;
alter table public.files           enable row level security;
alter table public.mentions        enable row level security;

-- ── helper: 채널 멤버 여부 ───────────────────────────────────
create or replace function public.is_channel_member(p_channel_id uuid)
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.channel_members
    where channel_id = p_channel_id and user_id = auth.uid()
  );
$$;

-- ── helper: 워크스페이스 멤버 여부 ──────────────────────────
create or replace function public.is_workspace_member(p_workspace_id uuid)
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id and user_id = auth.uid()
  );
$$;

-- channels: 워크스페이스 멤버는 퍼블릭 채널 조회 가능, 프라이빗은 멤버만
create policy "channels_select" on public.channels for select using (
  public.is_workspace_member(workspace_id)
  and (
    type = 'public'
    or public.is_channel_member(id)
  )
);

create policy "channels_insert" on public.channels for insert with check (
  public.is_workspace_member(workspace_id)
  and created_by = auth.uid()
);

create policy "channels_update" on public.channels for update using (
  public.is_workspace_member(workspace_id)
  and (
    created_by = auth.uid()
    or exists (
      select 1 from public.workspace_members
      where workspace_id = channels.workspace_id
        and user_id = auth.uid()
        and role in ('owner', 'admin')
    )
  )
);

-- channel_members
create policy "ch_members_select" on public.channel_members for select using (
  public.is_channel_member(channel_id)
);

create policy "ch_members_insert" on public.channel_members for insert with check (
  user_id = auth.uid()
  or exists (
    select 1 from public.workspace_members
    where workspace_id = (select workspace_id from public.channels where id = channel_id)
      and user_id = auth.uid()
      and role in ('owner', 'admin')
  )
);

create policy "ch_members_delete" on public.channel_members for delete using (
  user_id = auth.uid()
);

-- messages: 채널 멤버만 CRUD
create policy "messages_select" on public.messages for select using (
  public.is_channel_member(channel_id)
);

create policy "messages_insert" on public.messages for insert with check (
  public.is_channel_member(channel_id)
  and user_id = auth.uid()
);

create policy "messages_update" on public.messages for update using (
  user_id = auth.uid()
);

create policy "messages_delete" on public.messages for delete using (
  user_id = auth.uid()
  or exists (
    select 1 from public.workspace_members wm
    join public.channels c on c.workspace_id = wm.workspace_id
    where c.id = messages.channel_id
      and wm.user_id = auth.uid()
      and wm.role in ('owner', 'admin')
  )
);

-- reactions
create policy "reactions_select" on public.reactions for select using (
  public.is_channel_member((select channel_id from public.messages where id = message_id))
);

create policy "reactions_insert" on public.reactions for insert with check (
  user_id = auth.uid()
  and public.is_channel_member((select channel_id from public.messages where id = message_id))
);

create policy "reactions_delete" on public.reactions for delete using (user_id = auth.uid());

-- files
create policy "files_select" on public.files for select using (
  uploaded_by = auth.uid()
  or (
    message_id is not null
    and public.is_channel_member((select channel_id from public.messages where id = message_id))
  )
);

create policy "files_insert" on public.files for insert with check (
  uploaded_by = auth.uid()
);

-- mentions
create policy "mentions_select" on public.mentions for select using (
  public.is_channel_member((select channel_id from public.messages where id = message_id))
);

create policy "mentions_insert" on public.mentions for insert with check (
  exists (
    select 1 from public.messages
    where id = message_id and user_id = auth.uid()
  )
);
