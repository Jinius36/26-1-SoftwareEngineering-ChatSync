import { redirect } from "next/navigation";
import { getSession } from "@/features/auth/queries";
import { CreateWorkspaceForm } from "@/features/workspace/components/CreateWorkspaceForm";

export default async function OnboardingPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#4A154B] p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-5xl mb-4">💬</div>
          <h1 className="text-3xl font-bold text-white mb-1">워크스페이스 만들기</h1>
          <p className="text-purple-200 text-sm">팀과 함께할 공간을 만들어보세요</p>
        </div>
        <div className="bg-white rounded-xl shadow-lg p-8">
          <CreateWorkspaceForm />
        </div>
      </div>
    </main>
  );
}
