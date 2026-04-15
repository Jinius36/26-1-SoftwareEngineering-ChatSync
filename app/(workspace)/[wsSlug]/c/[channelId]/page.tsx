import { notFound, redirect } from "next/navigation";
import { getChannel } from "@/features/channels/queries";
import { getMessages } from "@/features/messages/queries";
import { getSession } from "@/features/auth/queries";
import { getMyRoleInWorkspace } from "@/features/workspace/queries";
import { joinPublicChannel } from "@/features/channels/actions";
import { ChannelView } from "@/features/messages/components/ChannelView";
import { ChannelReadTracker } from "@/features/messages/components/ChannelReadTracker";

interface Props {
  params: Promise<{ wsSlug: string; channelId: string }>;
}

export default async function ChannelPage({ params }: Props) {
  const { wsSlug, channelId } = await params;

  const [user, channel, initialMessages] = await Promise.all([
    getSession(),
    getChannel(channelId),
    getMessages(channelId),
  ]);

  if (!user) redirect("/login");
  if (!channel) notFound();

  // 퍼블릭 채널이면 방문 즉시 channel_members 자동 등록 (이미 멤버면 무시)
  if (channel.type === "public") {
    await joinPublicChannel(channel.id);
  }

  const role = await getMyRoleInWorkspace(channel.workspace_id, user.id);

  return (
    <>
      <ChannelReadTracker channelId={channelId} />
      <ChannelView
        channel={channel}
        initialMessages={initialMessages}
        currentUserId={user.id}
        workspaceSlug={wsSlug}
        role={role}
      />
    </>
  );
}
