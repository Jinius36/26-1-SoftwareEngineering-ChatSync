-- ============================================================
-- STEP 8: Supabase Storage 버킷 + 정책 설정
--
-- attachments 버킷: 인증된 사용자가 업로드, public URL로 이미지 표시
-- ============================================================

-- 버킷 생성 (이미 존재하면 무시)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'attachments',
  'attachments',
  true,                     -- public: 이미지 직접 URL로 표시 가능
  52428800,                 -- 50 MiB
  null                      -- 모든 MIME 허용 (앱 레이어에서 필터)
)
on conflict (id) do nothing;

-- ── Storage RLS 정책 ──────────────────────────────────────────
-- 업로드: 인증된 사용자만
create policy "authenticated_upload_attachments"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'attachments');

-- 조회: public 버킷이지만 명시적 허용 (anon 포함)
create policy "public_read_attachments"
  on storage.objects for select
  to public
  using (bucket_id = 'attachments');

-- 삭제: 업로더 본인만 (owner_id 는 text 컬럼 → auth.uid() 를 text 로 캐스트)
create policy "owner_delete_attachments"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'attachments' and owner_id = auth.uid()::text);
