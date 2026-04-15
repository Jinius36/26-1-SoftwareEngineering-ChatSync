import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/queries";
import { getWorkspaceByInviteToken } from "@/features/workspace/queries";
import { InviteAcceptButton } from "./InviteAcceptButton";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  const user = await getSession();
  if (!user) {
    redirect(`/login?next=/invite/${token}`);
  }

  const invite = await getWorkspaceByInviteToken(token);

  if (!invite) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#4A154B] p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-sm text-center">
          <div className="text-4xl mb-3">❌</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">유효하지 않은 초대</h1>
          <p className="text-sm text-gray-500">초대 링크가 존재하지 않습니다.</p>
        </div>
      </main>
    );
  }

  if (!invite.valid) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#4A154B] p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-sm text-center">
          <div className="text-4xl mb-3">⏰</div>
          <h1 className="text-xl font-bold text-gray-900 mb-2">초대 만료</h1>
          <p className="text-sm text-gray-500">
            이 초대 링크는 만료되었거나 사용 횟수를 초과했습니다.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#4A154B] p-4">
      <div className="bg-white rounded-xl shadow-lg p-8 w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="text-5xl mb-4">💬</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-1">
            {invite.workspace_name}
          </h1>
          <p className="text-sm text-gray-500">워크스페이스에 초대받았습니다</p>
        </div>
        <InviteAcceptButton
          token={token}
          workspaceName={invite.workspace_name}
        />
      </div>
    </main>
  );
}
