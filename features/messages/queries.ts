import { createClient } from "@/lib/supabase/server";
import type { MessageWithProfile } from "./schema";

/** 채널의 최근 메시지 목록 (최상위 메시지만, 오래된 것부터) */
export async function getMessages(
  channelId: string,
  limit = 50
): Promise<MessageWithProfile[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("*, user_profiles(display_name, avatar_url), reactions(emoji, user_id), files(id, storage_path, filename, mime_type, size_bytes, created_at)")
    .eq("channel_id", channelId)
    .is("deleted_at", null)
    .is("parent_id", null)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error || !data) return [];
  return data as unknown as MessageWithProfile[];
}

/** 스레드 답글 목록 (parent_id 기반) */
export async function getThreadMessages(
  parentId: string
): Promise<MessageWithProfile[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("*, user_profiles(display_name, avatar_url), reactions(emoji, user_id), files(id, storage_path, filename, mime_type, size_bytes, created_at)")
    .eq("parent_id", parentId)
    .is("deleted_at", null)
    .order("created_at", { ascending: true });

  if (error || !data) return [];
  return data as unknown as MessageWithProfile[];
}
