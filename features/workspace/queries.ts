import { createClient } from "@/lib/supabase/server";
import type { Workspace, ChannelSummary, WorkspaceWithRole, DmChannelSummary } from "./schema";

/** 초대 토큰으로 워크스페이스 정보 조회 (비로그인도 가능) */
export async function getWorkspaceByInviteToken(token: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .rpc("get_workspace_by_invite_token", { p_token: token })
    .single();

  if (error || !data) return null;
  return data as { workspace_id: string; workspace_name: string; workspace_slug: string; valid: boolean };
}

/** 현재 유저의 워크스페이스 내 역할 조회 */
export async function getMyRoleInWorkspace(
  workspaceId: string,
  userId: string
): Promise<"owner" | "admin" | "member" | "guest" | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .single();

  if (error || !data) return null;
  return data.role as "owner" | "admin" | "member" | "guest";
}

/** 현재 유저가 속한 워크스페이스 목록 (last_visited_at DESC 정렬, role 포함)
 *  workspace_members.user_id에 FK가 두 개(auth.users, user_profiles) 있어
 *  PostgREST embed가 중복 행을 반환하는 문제를 피하기 위해 2단계 쿼리 사용.
 */
export async function getMyWorkspaces(): Promise<WorkspaceWithRole[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  // 1단계: 멤버십 정보 조회 (last_visited_at DESC NULLS LAST)
  const { data: memberRows } = await supabase
    .from("workspace_members")
    .select("workspace_id, role, last_visited_at")
    .eq("user_id", user.id)
    .order("last_visited_at", { ascending: false, nullsFirst: false });

  if (!memberRows?.length) return [];
  const workspaceIds = memberRows.map((r) => r.workspace_id);

  // 2단계: 워크스페이스 정보 조회
  const { data: workspaces } = await supabase
    .from("workspaces")
    .select("id, name, slug, icon_url")
    .in("id", workspaceIds);

  if (!workspaces) return [];

  // step 1 순서 유지하며 병합
  return memberRows
    .map((row) => {
      const ws = workspaces.find((w) => w.id === row.workspace_id);
      if (!ws) return null;
      return {
        id: ws.id,
        name: ws.name,
        slug: ws.slug,
        icon_url: ws.icon_url ?? null,
        role: row.role as WorkspaceWithRole["role"],
        last_visited_at: row.last_visited_at ?? null,
      };
    })
    .filter((x): x is WorkspaceWithRole => x !== null);
}

/** slug로 단일 워크스페이스 조회 */
export async function getWorkspaceBySlug(slug: string): Promise<Workspace | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspaces")
    .select("*")
    .eq("slug", slug)
    .single();

  if (error || !data) return null;
  return data as Workspace;
}

/** 워크스페이스의 채널 목록 (사이드바용)
 *  - 퍼블릭 채널: 워크스페이스 멤버라면 모두 표시 (RLS channels_select 정책)
 *  - 프라이빗·DM: channel_members에 속한 것만 표시 (2단계 쿼리로 double FK 중복 회피)
 */
export async function getChannelsForSidebar(workspaceId: string): Promise<ChannelSummary[]> {
  const supabase = await createClient();

  // 퍼블릭 채널: 워크스페이스 내 전체 (RLS가 워크스페이스 멤버 여부를 확인)
  const { data: publicChannels } = await supabase
    .from("channels")
    .select("id, name, type, is_archived")
    .eq("workspace_id", workspaceId)
    .eq("type", "public")
    .eq("is_archived", false)
    .order("name", { ascending: true });

  // 프라이빗·DM: 내가 가입한 채널만
  const { data: memberRows } = await supabase
    .from("channel_members")
    .select("channel_id");

  const memberIds = [...new Set(memberRows?.map((r) => r.channel_id) ?? [])];

  let nonPublicChannels: ChannelSummary[] = [];
  if (memberIds.length > 0) {
    const { data } = await supabase
      .from("channels")
      .select("id, name, type, is_archived")
      .eq("workspace_id", workspaceId)
      .neq("type", "public")
      .eq("is_archived", false)
      .in("id", memberIds)
      .order("name", { ascending: true });
    nonPublicChannels = (data ?? []) as ChannelSummary[];
  }

  return [...(publicChannels ?? []) as ChannelSummary[], ...nonPublicChannels];
}

/** 사이드바용 DM 채널 목록 (파트너 프로필 포함) */
export async function getDmChannelsForSidebar(workspaceId: string): Promise<DmChannelSummary[]> {
  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("get_dm_channels_for_sidebar", {
    p_workspace_id: workspaceId,
  });
  if (error || !data) return [];
  return data as DmChannelSummary[];
}

/** 워크스페이스 채널별 읽지 않은 메시지 수 → Record<channelId, count> */
export async function getUnreadCounts(workspaceId: string): Promise<Record<string, number>> {
  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("get_unread_counts", {
    p_workspace_id: workspaceId,
  });
  if (error || !data) return {};
  const result: Record<string, number> = {};
  for (const row of data as { channel_id: string; unread_count: number }[]) {
    result[row.channel_id] = row.unread_count;
  }
  return result;
}

/** DM 피커용 워크스페이스 멤버 목록 (자신 제외) */
export async function getWorkspaceMembersForDmPicker(workspaceId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  // 1단계: 멤버 user_id 목록 (자신 제외)
  const { data: members } = await supabase
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", workspaceId)
    .neq("user_id", user.id);

  if (!members?.length) return [];
  const userIds = members.map((m) => m.user_id);

  // 2단계: 프로필 조회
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
