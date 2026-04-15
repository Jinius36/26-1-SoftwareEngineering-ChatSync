-- Migration 014: 메시지 풀텍스트 검색 RPC
-- ts_vector 컬럼은 migration 002에서 이미 생성됨 (generated always as stored)

create or replace function public.search_messages(
  p_workspace_id uuid,
  p_query        text,
  p_limit        int default 30
)
returns table(
  message_id   uuid,
  channel_id   uuid,
  channel_name text,
  channel_type text,
  user_id      uuid,
  user_name    text,
  body_text    text,
  created_at   timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 빈 쿼리 방어
  if p_query is null or trim(p_query) = '' then
    return;
  end if;

  return query
  select
    m.id                                        as message_id,
    m.channel_id,
    c.name                                      as channel_name,
    c.type::text                                as channel_type,
    m.user_id,
    coalesce(up.display_name, 'Unknown')        as user_name,
    coalesce(m.body->>'text', '')               as body_text,
    m.created_at
  from public.messages m
  join public.channels c on c.id = m.channel_id
  left join public.user_profiles up on up.id = m.user_id
  -- 접근 권한 확인: 현재 사용자가 해당 채널 멤버여야 함
  join public.channel_members cm
    on cm.channel_id = m.channel_id and cm.user_id = auth.uid()
  where c.workspace_id = p_workspace_id
    and not c.is_archived
    and m.deleted_at is null
    and m.parent_id  is null
    and m.ts_vector @@ websearch_to_tsquery('simple', p_query)
  order by
    ts_rank(m.ts_vector, websearch_to_tsquery('simple', p_query)) desc,
    m.created_at desc
  limit p_limit;
end;
$$;
