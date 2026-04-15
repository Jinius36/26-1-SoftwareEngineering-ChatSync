"use client";

import { createClient } from "@/lib/supabase/client";
import type { FileInsertData } from "./schema";

const BUCKET = "attachments";

/**
 * 파일 배열을 Supabase Storage 에 업로드하고 insert 에 필요한 메타데이터를 반환.
 * 성공한 파일만 반환하고, 실패한 파일은 콘솔 경고.
 */
export async function uploadFilesToStorage(
  files: File[],
  channelId: string
): Promise<FileInsertData[]> {
  const supabase = createClient();
  const results: FileInsertData[] = [];

  for (const file of files) {
    const ext = file.name.includes(".") ? file.name.split(".").pop() : "";
    const uuid = crypto.randomUUID();
    const path = `${channelId}/${uuid}${ext ? `.${ext}` : ""}`;

    const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
      cacheControl: "3600",
      upsert: false,
    });

    if (error) {
      console.error(`[files] upload failed: ${file.name}`, error);
      continue;
    }

    results.push({
      storage_path: path,
      filename: file.name,
      mime_type: file.type || "application/octet-stream",
      size_bytes: file.size,
    });
  }

  return results;
}

/**
 * Supabase Storage public URL 반환 (public 버킷 전제).
 */
export function getPublicUrl(storagePath: string): string {
  const supabase = createClient();
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

/** 파일 크기를 사람이 읽기 좋은 문자열로 변환 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
