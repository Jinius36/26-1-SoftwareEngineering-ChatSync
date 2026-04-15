-- ============================================================
-- Fix: workspace_members RLS 무한 재귀 해결
--
-- 원인: ws_members_select 정책이 workspace_members 자신을 직접 서브쿼리로 참조
--       → RLS 평가 시 무한 재귀 발생
-- 해결: security definer 함수를 통해 RLS 우회하여 직접 조회
-- ============================================================

-- 1. workspace_members 내부에서 재귀 없이 멤버 여부 확인하는 함수
--    security definer = 함수 실행 시 RLS 무시하고 직접 접근
create or replace function public.check_workspace_member(p_workspace_id uuid, p_user_id uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id and user_id = p_user_id
  );
$$;

-- 2. admin/owner 여부 확인 함수
create or replace function public.check_workspace_admin(p_workspace_id uuid, p_user_id uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id
      and user_id = p_user_id
      and role in ('owner', 'admin')
  );
$$;

-- 3. 기존 재귀 정책 제거 후 재생성
drop policy if exists "ws_members_select"       on public.workspace_members;
drop policy if exists "ws_members_insert_owner" on public.workspace_members;
drop policy if exists "ws_members_delete_owner" on public.workspace_members;
drop policy if exists "workspaces_select_member" on public.workspaces;
drop policy if exists "workspaces_update_owner"  on public.workspaces;

-- workspace_members 정책: security definer 함수 사용
create policy "ws_members_select" on public.workspace_members
  for select using (
    public.check_workspace_member(workspace_id, auth.uid())
  );

create policy "ws_members_insert_owner" on public.workspace_members
  for insert with check (
    user_id = auth.uid()  -- 자기 자신 추가(워크스페이스 생성)
    or public.check_workspace_admin(workspace_id, auth.uid())
  );

create policy "ws_members_delete_owner" on public.workspace_members
  for delete using (
    user_id = auth.uid()  -- 본인 탈퇴
    or public.check_workspace_admin(workspace_id, auth.uid())
  );

-- workspaces 정책: 동일 함수 사용 (직접 서브쿼리 제거)
create policy "workspaces_select_member" on public.workspaces
  for select using (
    public.check_workspace_member(id, auth.uid())
  );

create policy "workspaces_update_owner" on public.workspaces
  for update using (
    public.check_workspace_admin(id, auth.uid())
  );
