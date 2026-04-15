"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CreateWorkspaceSchema } from "./schema";

/** 초대 링크 생성 (admin/owner만) */
export async function createInvite(workspaceId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { data, error } = await supabase
    .from("workspace_invites")
    .insert({ workspace_id: workspaceId, created_by: user.id })
    .select("token")
    .single();

  if (error) return { error: error.message };
  return { token: data.token };
}

/** 초대 수락 → workspace_members + general 채널 자동 가입 */
export async function joinViaInvite(token: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  const { data, error } = await supabase.rpc("join_workspace_via_invite", { p_token: token });

  if (error) return { error: error.message };

  const result = data as { error?: string; success?: boolean; workspace_slug?: string };
  if (result.error) return { error: result.error };

  redirect(`/${result.workspace_slug}`);
}

/** 워크스페이스 방문 시각 기록 */
export async function recordVisit(workspaceId: string) {
  const supabase = await createClient();
  await supabase.rpc("record_workspace_visit", { p_workspace_id: workspaceId });
}

/** 워크스페이스 삭제 (owner만 가능) */
export async function deleteWorkspace(workspaceId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_workspace", {
    p_workspace_id: workspaceId,
  });
  if (error) return { error: error.message };
  const result = data as { error?: string; success?: boolean };
  if (result?.error) return { error: result.error };
  return { success: true };
}

/** Sidebar 채널 목록 새로고침 — 클라이언트에서 호출하여 로컬 state 직접 갱신 */
export async function fetchSidebarChannels(workspaceId: string) {
  const supabase = await createClient();

  const { data: publicChannels } = await supabase
    .from("channels")
    .select("id, name, type, is_archived")
    .eq("workspace_id", workspaceId)
    .eq("type", "public")
    .eq("is_archived", false)
    .order("name", { ascending: true });

  const { data: memberRows } = await supabase
    .from("channel_members")
    .select("channel_id");

  const memberIds = [...new Set(memberRows?.map((r) => r.channel_id) ?? [])];
  let nonPublicChannels: { id: string; name: string; type: string; is_archived: boolean }[] = [];
  if (memberIds.length > 0) {
    const { data } = await supabase
      .from("channels")
      .select("id, name, type, is_archived")
      .eq("workspace_id", workspaceId)
      .neq("type", "public")
      .eq("is_archived", false)
      .in("id", memberIds)
      .order("name", { ascending: true });
    nonPublicChannels = (data ?? []) as typeof nonPublicChannels;
  }

  return [
    ...((publicChannels ?? []) as typeof nonPublicChannels),
    ...nonPublicChannels,
  ] as { id: string; name: string; type: string; is_archived: boolean }[];
}

/** Sidebar DM 목록 새로고침 — 클라이언트에서 호출하여 로컬 state 직접 갱신 */
export async function fetchSidebarDmChannels(workspaceId: string) {
  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("get_dm_channels_for_sidebar", {
    p_workspace_id: workspaceId,
  });
  if (error || !data) return [];
  return data as { channel_id: string; partner_id: string; partner_name: string; partner_avatar: string | null }[];
}

/** DM 피커용 워크스페이스 멤버 목록 서버 액션 (클라이언트 컴포넌트에서 호출) */
export async function fetchMembersForDmPicker(workspaceId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: members } = await supabase
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", workspaceId)
    .neq("user_id", user.id);

  if (!members?.length) return [];
  const userIds = members.map((m) => m.user_id);

  const { data: profiles } = await supabase
    .from("user_profiles")
    .select("id, display_name, avatar_url")
    .in("id", userIds);

  return (profiles ?? []).map((p) => ({
    id: p.id as string,
    display_name: (p.display_name as string) || "Unknown",
    avatar_url: (p.avatar_url as string | null) ?? null,
  }));
}

export async function createWorkspace(formData: FormData) {
  const parsed = CreateWorkspaceSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "로그인이 필요합니다" };

  // 슬러그 중복 확인 (RLS 없이 체크하기 위해 RPC 사용)
  const { data: result, error: rpcError } = await supabase.rpc(
    "create_workspace_with_defaults",
    {
      p_name: parsed.data.name,
      p_slug: parsed.data.slug,
      p_user_id: user.id,
    }
  );

  if (rpcError) {
    if (rpcError.message.includes("slug_already_exists")) {
      return { error: "이미 사용 중인 슬러그입니다" };
    }
    return { error: rpcError.message };
  }

  const { channel_id, workspace_slug } = result as {
    channel_id: string;
    workspace_slug: string;
  };

  redirect(`/${workspace_slug}/c/${channel_id}`);
}
