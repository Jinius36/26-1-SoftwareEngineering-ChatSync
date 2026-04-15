"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CreateChannelSchema, UpdateChannelSchema } from "./schema";

export async function createChannel(workspaceId: string, formData: FormData) {
  const parsed = CreateChannelSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type") ?? "public",
    description: formData.get("description") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { data: channel, error } = await supabase
    .from("channels")
    .insert({
      workspace_id: workspaceId,
      name: parsed.data.name,
      type: parsed.data.type,
      description: parsed.data.description ?? null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    if (error.message.includes("unique") || error.code === "23505") {
      return { error: "이미 사용 중인 채널명입니다" };
    }
    return { error: error.message };
  }

  // 채널 생성자를 멤버로 등록
  await supabase
    .from("channel_members")
    .insert({ channel_id: channel.id, user_id: user.id });

  revalidatePath("/");
  return { channelId: channel.id };
}

export async function updateChannel(
  channelId: string,
  workspaceSlug: string,
  data: { name?: string; topic?: string | null; description?: string | null }
) {
  const parsed = UpdateChannelSchema.safeParse(data);
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { error } = await supabase
    .from("channels")
    .update(parsed.data)
    .eq("id", channelId);

  if (error) {
    if (error.message.includes("unique") || error.code === "23505") {
      return { error: "이미 사용 중인 채널명입니다" };
    }
    return { error: error.message };
  }

  revalidatePath(`/${workspaceSlug}`);
  return { success: true };
}

/** 퍼블릭 채널 최초 방문 시 channel_members 자동 등록 (security definer RPC로 RLS 우회) */
export async function joinPublicChannel(channelId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  // auto_join_public_channel은 migration 012에서 추가됨 — db reset 후 types 재생성 필요
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase as any).rpc("auto_join_public_channel", { p_channel_id: channelId });
}

/** DM 채널 생성 또는 기존 채널 반환 */
export async function createOrGetDmChannel(
  workspaceId: string,
  targetUserId: string
): Promise<{ channelId?: string; error?: string }> {
  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("create_or_get_dm_channel", {
    p_workspace_id: workspaceId,
    p_target_user_id: targetUserId,
  });
  if (error) return { error: error.message };
  const result = data as { channelId?: string; error?: string };
  if (result?.error) return { error: result.error };
  return { channelId: result?.channelId };
}

/** 채널 읽음 표시 (last_read_at = now()) */
export async function markChannelRead(channelId: string) {
  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase as any).rpc("mark_channel_read", { p_channel_id: channelId });
}

export async function archiveChannel(channelId: string, workspaceSlug: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { error } = await supabase
    .from("channels")
    .update({ is_archived: true })
    .eq("id", channelId);

  if (error) return { error: error.message };

  revalidatePath(`/${workspaceSlug}`);
  return { success: true };
}
