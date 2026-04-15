"use server";

import { createClient } from "@/lib/supabase/server";
import type { FileInsertData } from "./schema";

/**
 * 메시지에 연결된 파일 레코드를 DB에 삽입.
 * 파일 자체는 클라이언트에서 Supabase Storage 에 직접 업로드한 뒤
 * 여기서 메타데이터만 저장한다.
 */
export async function insertFileRecords(
  messageId: string,
  files: FileInsertData[]
): Promise<{ error?: string }> {
  if (files.length === 0) return {};

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const rows = files.map((f) => ({
    message_id: messageId,
    uploaded_by: user.id,
    storage_path: f.storage_path,
    filename: f.filename,
    mime_type: f.mime_type,
    size_bytes: f.size_bytes,
  }));

  const { error } = await supabase.from("files").insert(rows);
  if (error) return { error: error.message };
  return {};
}
