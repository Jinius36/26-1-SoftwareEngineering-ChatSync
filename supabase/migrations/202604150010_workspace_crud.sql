-- ============================================================
-- 워크스페이스 CRUD: last_visited_at + 삭제 RPC
-- ============================================================

-- workspace_members에 last_visited_at 컬럼 추가
alter table public.workspace_members
  add column if not exists last_visited_at timestamptz;

-- RPC: 워크스페이스 방문 시각 기록 (인증된 유저만, security definer로 RLS 우회)
create or replace function public.record_workspace_visit(p_workspace_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.workspace_members
  set last_visited_at = now()
  where workspace_id = p_workspace_id and user_id = auth.uid();
end;
$$;

-- RPC: 워크스페이스 삭제 (owner만 가능, cascade로 모든 관련 데이터 삭제)
create or replace function public.delete_workspace(p_workspace_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id
      and user_id = auth.uid()
      and role = 'owner'
  ) then
    return jsonb_build_object('error', '워크스페이스 소유자만 삭제할 수 있습니다');
  end if;

  delete from public.workspaces where id = p_workspace_id;
  return jsonb_build_object('success', true);
end;
$$;
