import { redirect } from "next/navigation";
import { getWorkspaceBySlug, getChannelsForSidebar } from "@/features/workspace/queries";

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ wsSlug: string }>;
}) {
  const { wsSlug } = await params;
  const workspace = await getWorkspaceBySlug(wsSlug);
  if (!workspace) redirect("/onboarding");

  const channels = await getChannelsForSidebar(workspace.id);
  const first = channels[0];
  if (first) redirect(`/${wsSlug}/c/${first.id}`);

  return (
    <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
      채널이 없습니다. 사이드바에서 채널을 생성하세요.
    </div>
  );
}
