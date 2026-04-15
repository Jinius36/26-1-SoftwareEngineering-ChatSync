-- 임시 디버그 함수: auth.uid() 값 확인용
-- 진단 후 제거 가능
create or replace function public.get_auth_uid()
returns uuid language sql stable as $$
  select auth.uid();
$$;
