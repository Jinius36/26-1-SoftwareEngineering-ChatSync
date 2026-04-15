import { createClient } from "@/lib/supabase/server";
import type { Channel } from "./schema";

/** 채널 단건 조회 (멤버인 경우만 반환) */
export async function getChannel(channelId: string): Promise<Channel | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("channels")
    .select("*")
    .eq("id", channelId)
    .single();

  if (error || !data) return null;
  return data as Channel;
}

/** DM 채널의 상대방 프로필 조회 */
export async function getDmPartner(channelId: string): Promise<{
  partner_id: string;
  partner_name: string;
  partner_avatar: string | null;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // channel_members에서 상대방 user_id 조회 (RLS: 내가 멤버인 채널만)
  const { data: members } = await supabase
    .from("channel_members")
    .select("user_id")
    .eq("channel_id", channelId)
    .neq("user_id", user.id);

  if (!members?.length) return null;
  const partnerId = members[0].user_id as string;

  const { data: profile } = await supabase
    .from("user_profiles")
    .select("display_name, avatar_url")
    .eq("id", partnerId)
    .single();

  return {
    partner_id: partnerId,
    partner_name: (profile?.display_name as string) || "Unknown",
    partner_avatar: (profile?.avatar_url as string | null) ?? null,
  };
}
