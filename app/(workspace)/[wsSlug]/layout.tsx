import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/queries";
import {
  getWorkspaceBySlug,
  getChannelsForSidebar,
  getMyRoleInWorkspace,
  getMyWorkspaces,
  getDmChannelsForSidebar,
  getUnreadCounts,
} from "@/features/workspace/queries";
import { Sidebar } from "@/features/workspace/components/Sidebar";
import { WorkspaceVisitTracker } from "@/features/workspace/components/WorkspaceVisitTracker";
import { WorkspaceEventsProvider } from "@/features/realtime/WorkspaceEventsContext";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ wsSlug: string }>;
}) {
  const { wsSlug } = await params;

  const user = await getSession();
  if (!user) redirect("/login");

  const workspace = await getWorkspaceBySlug(wsSlug);
  // 존재하지 않거나 접근 권한 없음 → 루트로 이동 (404 대신)
  if (!workspace) redirect("/");

  const [channels, role, workspaces, dmChannels, unreadCounts] = await Promise.all([
    getChannelsForSidebar(workspace.id),
    getMyRoleInWorkspace(workspace.id, user.id),
    getMyWorkspaces(),
    getDmChannelsForSidebar(workspace.id),
    getUnreadCounts(workspace.id),
  ]);

  return (
    <WorkspaceEventsProvider workspaceId={workspace.id}>
      <div className="flex h-screen overflow-hidden bg-[#1a1d21]">
        <Sidebar
          workspace={workspace}
          workspaces={workspaces}
          channels={channels}
          dmChannels={dmChannels}
          unreadCounts={unreadCounts}
          userId={user.id}
          role={role}
        />
        <main className="flex-1 flex flex-col overflow-hidden bg-white">
          <WorkspaceVisitTracker workspaceId={workspace.id} />
          {children}
        </main>
      </div>
    </WorkspaceEventsProvider>
  );
}
