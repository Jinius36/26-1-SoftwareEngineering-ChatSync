-- DM 채널은 메시지가 1개 이상 있을 때만 사이드바에 표시
create or replace function public.get_dm_channels_for_sidebar(p_workspace_id uuid)
returns table(
  channel_id     uuid,
  partner_id     uuid,
  partner_name   text,
  partner_avatar text
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    c.id                                 as channel_id,
    cm_partner.user_id                   as partner_id,
    coalesce(up.display_name, 'Unknown') as partner_name,
    up.avatar_url                        as partner_avatar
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
    -- 메시지가 하나라도 있는 DM만 노출
    and exists (
      select 1 from public.messages m
      where m.channel_id = c.id
        and m.deleted_at is null
    )
  order by c.created_at desc;
end;
$$;
