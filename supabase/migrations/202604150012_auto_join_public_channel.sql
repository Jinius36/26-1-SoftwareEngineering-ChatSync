-- auto_join_public_channel: security definer로 실행되어 RLS를 우회
-- 퍼블릭 채널에 워크스페이스 멤버가 처음 방문할 때 channel_members 자동 등록
-- 이미 멤버이면 ON CONFLICT DO NOTHING으로 무시
create or replace function public.auto_join_public_channel(p_channel_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- user_profiles 없는 경우를 대비한 안전망 (FK 제약 위반 방지)
  insert into public.user_profiles (id, display_name)
  select auth.uid(),
         coalesce(raw_user_meta_data->>'full_name', split_part(email, '@', 1))
  from auth.users
  where id = auth.uid()
  on conflict (id) do nothing;

  -- 퍼블릭 채널 + 워크스페이스 멤버인 경우에만 channel_members 등록
  insert into public.channel_members (channel_id, user_id)
  select p_channel_id, auth.uid()
  where exists (
    select 1
    from public.channels c
    join public.workspace_members wm on wm.workspace_id = c.workspace_id
    where c.id = p_channel_id
      and c.type = 'public'
      and wm.user_id = auth.uid()
  )
  on conflict (channel_id, user_id) do nothing;
end;
$$;
