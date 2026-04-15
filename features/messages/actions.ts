"use server";

import { createClient } from "@/lib/supabase/server";

type TiptapBody = Record<string, unknown>;

/** 새 메시지 전송 (top-level) */
export async function sendMessage(channelId: string, body: TiptapBody) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { data, error } = await supabase
    .from("messages")
    .insert({
      channel_id: channelId,
      user_id: user.id,
      body: body as never,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  return { success: true, messageId: data.id };
}

/** 스레드 답글 전송 */
export async function sendThreadReply(
  channelId: string,
  parentId: string,
  body: TiptapBody
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { data, error } = await supabase
    .from("messages")
    .insert({
      channel_id: channelId,
      parent_id: parentId,
      user_id: user.id,
      body: body as never,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };
  return { success: true, messageId: data.id };
}

/** 메시지 편집 */
export async function editMessage(messageId: string, body: TiptapBody) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { error } = await supabase
    .from("messages")
    .update({ body: body as never, edited_at: new Date().toISOString() })
    .eq("id", messageId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };
  return { success: true };
}

/** 메시지 소프트 삭제 */
export async function deleteMessage(messageId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { error } = await supabase
    .from("messages")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", messageId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };
  return { success: true };
}

/** 이모지 리액션 토글 (있으면 제거, 없으면 추가) */
export async function toggleReaction(messageId: string, emoji: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  // 이미 리액션이 있는지 확인
  const { data: existing } = await supabase
    .from("reactions")
    .select("*")
    .eq("message_id", messageId)
    .eq("user_id", user.id)
    .eq("emoji", emoji)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("reactions")
      .delete()
      .eq("message_id", messageId)
      .eq("user_id", user.id)
      .eq("emoji", emoji);
  } else {
    await supabase
      .from("reactions")
      .insert({ message_id: messageId, user_id: user.id, emoji });
  }

  return { success: true };
}
