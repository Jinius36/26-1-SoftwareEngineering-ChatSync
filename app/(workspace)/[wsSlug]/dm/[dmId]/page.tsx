import { notFound, redirect } from "next/navigation";
import { getChannel } from "@/features/channels/queries";
import { getDmPartner } from "@/features/channels/queries";
import { getMessages } from "@/features/messages/queries";
import { getSession } from "@/features/auth/queries";
import { getMyRoleInWorkspace } from "@/features/workspace/queries";
import { ChannelView } from "@/features/messages/components/ChannelView";
import { ChannelReadTracker } from "@/features/messages/components/ChannelReadTracker";

interface Props {
  params: Promise<{ wsSlug: string; dmId: string }>;
}

export default async function DmPage({ params }: Props) {
  const { wsSlug, dmId } = await params;

  const [user, channel, initialMessages] = await Promise.all([
    getSession(),
    getChannel(dmId),
    getMessages(dmId),
  ]);

  if (!user) redirect("/login");
  if (!channel || channel.type !== "dm") notFound();

  const [role, partner] = await Promise.all([
    getMyRoleInWorkspace(channel.workspace_id, user.id),
    getDmPartner(dmId),
  ]);

  return (
    <>
      <ChannelReadTracker channelId={dmId} />
      <ChannelView
        channel={channel}
        initialMessages={initialMessages}
        currentUserId={user.id}
        workspaceSlug={wsSlug}
        role={role}
        isDm
        displayName={partner?.partner_name ?? "DM"}
      />
    </>
  );
}
