import { LoginForm } from "@/features/auth/components/LoginForm";

export const metadata = { title: "로그인 — Slack Clone" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; next?: string }>;
}) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#4A154B] p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-5xl mb-4">💬</div>
          <h1 className="text-3xl font-bold text-white mb-1">Slack Clone</h1>
          <p className="text-purple-200 text-sm">팀과 함께하는 공간</p>
        </div>
        <div className="bg-white rounded-xl shadow-lg p-8">
          <LoginForm searchParams={searchParams} />
        </div>
      </div>
    </main>
  );
}
